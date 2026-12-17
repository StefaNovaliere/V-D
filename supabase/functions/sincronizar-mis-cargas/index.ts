// supabase/functions/sincronizar-mis-cargas/index.ts
//
// Trae de Mis Cargas los movimientos de los camiones y los guarda en Camiones
// con origen 'mis_cargas'. Si Mis Cargas manda el detalle (cada flete y cada
// descuento, ver docs/mis-cargas/CONTRATO.md), entra movimiento por
// movimiento; si manda solo el saldo del dueño, entra un número por camión y
// por mes. Cada fila tiene una ref_externa única, así que sincronizar de
// nuevo actualiza en vez de duplicar, y lo que deja de venir se borra.
//
// La llama la app con la sesión del usuario. El token de Mis Cargas no pasa
// nunca por el navegador: se lee acá de mis_cargas_conexion con la service
// role.
//
// Deploy (con verificación de JWT, que es lo normal):
//   supabase functions deploy sincronizar-mis-cargas
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya vienen.

import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
// https://<proyecto>.supabase.co/functions/v1/<función>, sin nada más.
const URL_MIS_CARGAS = /^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/[A-Za-z0-9_-]+$/;
const MAX_MESES = 24;

// Meses como 'aaaa-mm', con aritmética entera: nada de Date en hora local.
const sumarMeses = (mes: string, n: number) => {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};
const ultimoDia = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(d).padStart(2, "0")}`;
};
const normalizarPatente = (p: string) => p.toUpperCase().replace(/[^A-Z0-9]/g, "");

type Patente = { patente: string; saldo_dueno: number; viajes?: number; viajes_sin_saldo?: number };
type Detalle = {
  id: string | number; fecha?: string; patente?: string; tipo: "ingreso" | "gasto";
  concepto?: string; monto: number; detalle?: string;
  // false: un gasto del camión que Mis Cargas no descuenta del saldo del dueño.
  afecta_saldo?: boolean;
};
type Dador = { dador: string; monto: number; viajes?: number };
type RespuestaMisCargas = {
  meses: { mes: string; patentes?: Patente[]; movimientos?: Detalle[] }[];
  por_cobrar?: Dador[];
};
type Categoria = { id: string; tipo: string; nombre: string; clave: string | null };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Una fecha con buena forma y que además existe ("2027-02-31" no).
const fechaValida = (f: string | undefined) => {
  if (!f || !FECHA.test(f)) return false;
  const d = new Date(`${f}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};
// Para comparar nombres: sin acentos, sin mayúsculas, sin espacios ni signos.
const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
// Conceptos de Mis Cargas que ya tienen una categoría propia en esta app.
const CLAVES: Record<string, string> = {
  flete: "flete", fletes: "flete",
  comisionchofer: "comision_chofer", comisiondelchofer: "comision_chofer", chofer: "comision_chofer",
  comisiontransporte: "comision_transporte", comisiondeltransporte: "comision_transporte",
  combustible: "combustible", gasoil: "combustible", nafta: "combustible",
  peaje: "peajes", peajes: "peajes",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 1. Quién llama y de qué hogar es
  // Se comprueba el token con la clave de servicio: no depende de la clave
  // anónima, que en los proyectos con claves nuevas puede no servir.
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return responder({ error: "La sesión venció. Volvé a entrar." }, 401);
  const { data: { user }, error: errorSesion } = await admin.auth.getUser(jwt);
  if (!user) {
    const motivo = errorSesion?.message ?? "";
    console.error("sesión rechazada:", errorSesion?.status, motivo);
    // Un token vencido o inválido es la sesión; cualquier otra cosa, que Supabase no respondió.
    if (!errorSesion || errorSesion.status === 401 || errorSesion.status === 403 || /expired|invalid|jwt/i.test(motivo)) {
      return responder({ error: "La sesión venció. Volvé a entrar." }, 401);
    }
    return responder({ error: `No se pudo comprobar la sesión (${motivo}). Probá de nuevo en un rato.` }, 503);
  }

  const { data: miembro } = await admin
    .from("household_members").select("household_id").eq("user_id", user.id).maybeSingle();
  if (!miembro) return responder({ error: "Tu usuario no pertenece a ningún hogar." }, 403);
  const hogar = miembro.household_id as string;

  // 2. Rango pedido
  let desde: string, hasta: string;
  try {
    ({ desde, hasta } = await req.json());
  } catch {
    return responder({ error: "Falta el rango de meses." }, 400);
  }
  if (!MES.test(desde ?? "") || !MES.test(hasta ?? "") || desde > hasta) {
    return responder({ error: "Rango de meses inválido (aaaa-mm)." }, 400);
  }
  if (sumarMeses(desde, MAX_MESES) <= hasta) {
    return responder({ error: `Se pueden pedir hasta ${MAX_MESES} meses por vez.` }, 400);
  }

  const registrar = (ok: boolean, detalle: string) =>
    admin.from("mis_cargas_sync").insert({ household_id: hogar, desde, hasta, ok, detalle });

  // 3. Conexión guardada
  const { data: conexion } = await admin
    .from("mis_cargas_conexion").select("url, token").eq("household_id", hogar).maybeSingle();
  if (!conexion) return responder({ error: "Falta conectar Mis Cargas en Ajustes." }, 400);
  // Solo se llama a una Edge Function de Supabase (la de Mis Cargas): una
  // dirección cualquiera haría que este servidor le pida cosas a otro sitio
  // en nombre de quien la cargó. La misma regla está en la base
  // (12_seguridad.sql); esta cubre una dirección guardada antes de esa regla.
  if (!URL_MIS_CARGAS.test(conexion.url)) {
    await registrar(false, "Dirección de Mis Cargas no permitida");
    return responder({ error: "La dirección de Mis Cargas no es válida. Volvé a cargarla en Ajustes." }, 400);
  }

  // 4. Consultar Mis Cargas
  let datos: RespuestaMisCargas;
  try {
    const destino = new URL(conexion.url);
    destino.searchParams.set("desde", desde);
    destino.searchParams.set("hasta", hasta);
    const r = await fetch(destino, {
      headers: { Authorization: `Bearer ${conexion.token}` },
      signal: AbortSignal.timeout(20000),
      // Una redirección podría mandar el token a otro sitio.
      redirect: "error",
    });
    if (r.status === 401 || r.status === 403) {
      await registrar(false, "Mis Cargas rechazó el token");
      return responder({ error: "Mis Cargas rechazó el token. Generá uno nuevo y cargalo en Ajustes." }, 502);
    }
    if (!r.ok) throw new Error(`Mis Cargas respondió ${r.status}`);
    datos = await r.json();
    if (!Array.isArray(datos?.meses)) throw new Error("Respuesta de Mis Cargas con formato inesperado");
  } catch (e) {
    const detalle = e instanceof Error ? e.message : String(e);
    await registrar(false, detalle);
    return responder({ error: `No se pudo consultar Mis Cargas: ${detalle}` }, 502);
  }

  // 5. Categorías de Camiones del hogar
  const { data: cats, error: errorCats } = await admin
    .from("categorias").select("id, tipo, nombre, clave")
    .eq("household_id", hogar).eq("area", "camiones");
  const categorias = (cats ?? []) as Categoria[];
  const catIngreso = categorias.find((c) => c.tipo === "ingreso" && c.clave === "mis_cargas")?.id;
  const catGasto = categorias.find((c) => c.tipo === "gasto" && c.clave === "mis_cargas")?.id;
  if (errorCats || !catIngreso || !catGasto) {
    await registrar(false, "Faltan las categorías de Mis Cargas");
    return responder({ error: "Faltan las categorías de Mis Cargas. Corré 03_datos_iniciales.sql." }, 500);
  }

  // La categoría de un movimiento del detalle: la que ya exista con ese
  // nombre y, si Mis Cargas usa un concepto que acá no está, se crea con el
  // mismo nombre para que lo vean tal cual lo cargaron allá.
  async function categoriaDe(tipo: "ingreso" | "gasto", concepto: string | undefined) {
    const nombre = (concepto ?? "").trim().slice(0, 40);
    if (!nombre) return tipo === "ingreso" ? catIngreso! : catGasto!;
    const n = normalizar(nombre);
    const clave = CLAVES[n];
    const existente = categorias.find((c) => c.tipo === tipo && (
      (clave && c.clave === clave) || normalizar(c.nombre) === n
    ));
    if (existente) return existente.id;
    const { data: creada, error } = await admin
      .from("categorias").insert({ household_id: hogar, area: "camiones", tipo, nombre, orden: 50 })
      .select("id, tipo, nombre, clave").single();
    if (error || !creada) return tipo === "ingreso" ? catIngreso! : catGasto!;
    categorias.push(creada as Categoria);
    return creada.id as string;
  }

  // 6. Armar los movimientos. Cada mes viene de una de dos formas:
  //    · con `movimientos`: el detalle, flete por flete y gasto por gasto;
  //    · solo con `patentes`: un número por camión (versión vieja del endpoint).
  const filas: Record<string, unknown>[] = [];
  const refs = new Set<string>();
  let ajustes = 0;
  let mesesConDetalle = 0;
  const base = { household_id: hogar, area: "camiones", origen: "mis_cargas", creado_por: null };

  for (const { mes, patentes, movimientos } of datos.meses) {
    if (!MES.test(mes) || mes < desde || mes > hasta) continue;

    if (Array.isArray(movimientos)) {
      mesesConDetalle++;
      const netoPorPatente = new Map<string, number>(); // en centavos
      for (const m of movimientos) {
        const valor = Math.round(Number(m?.monto) * 100);
        if (m?.id === undefined || m?.id === null || !Number.isFinite(valor) || valor === 0) continue;
        if (m.tipo !== "ingreso" && m.tipo !== "gasto") continue;
        // Un monto negativo es lo contrario de lo que dice el tipo.
        const tipo = valor > 0 ? m.tipo : (m.tipo === "ingreso" ? "gasto" : "ingreso");
        const ref = `mis_cargas:mov:${String(m.id).slice(0, 120)}`;
        if (refs.has(ref)) continue;
        refs.add(ref);
        const patente = m.patente ? String(m.patente).toUpperCase().trim() : null;
        const clavePatente = patente ? normalizarPatente(patente) : "";
        if (m.afecta_saldo !== false) netoPorPatente.set(clavePatente, (netoPorPatente.get(clavePatente) ?? 0) + (tipo === "ingreso" ? 1 : -1) * Math.abs(valor));
        filas.push({
          ...base,
          tipo,
          categoria_id: await categoriaDe(tipo, m.concepto),
          monto: Math.abs(valor) / 100,
          // El día del viaje, siempre dentro del mes al que Mis Cargas lo imputa.
          fecha: fechaValida(m.fecha) && m.fecha!.startsWith(mes) ? m.fecha : ultimoDia(mes),
          nota: m.detalle ? String(m.detalle).trim().slice(0, 200) : null,
          patente,
          ref_externa: ref,
        });
      }
      // Si el detalle no suma lo mismo que el saldo que Mis Cargas le muestra
      // al dueño, la diferencia queda a la vista en una fila aparte.
      // El mismo camión puede venir dos veces con la patente escrita distinto.
      const saldoPorPatente = new Map<string, { patente: string; centavos: number }>();
      for (const p of patentes ?? []) {
        if (!p?.patente) continue;
        const clavePatente = normalizarPatente(p.patente);
        const previo = saldoPorPatente.get(clavePatente);
        saldoPorPatente.set(clavePatente, {
          patente: previo?.patente ?? p.patente.toUpperCase().trim(),
          centavos: (previo?.centavos ?? 0) + Math.round(Number(p.saldo_dueno) * 100),
        });
      }
      for (const [clavePatente, p] of saldoPorPatente) {
        const diferencia = p.centavos - (netoPorPatente.get(clavePatente) ?? 0);
        if (!Number.isFinite(diferencia) || Math.abs(diferencia) < 100) continue;
        const ref = `mis_cargas:ajuste:${mes}:${clavePatente}`;
        refs.add(ref);
        ajustes++;
        filas.push({
          ...base,
          tipo: diferencia > 0 ? "ingreso" : "gasto",
          categoria_id: diferencia > 0 ? catIngreso : catGasto,
          monto: Math.abs(diferencia) / 100,
          fecha: ultimoDia(mes),
          nota: "Diferencia entre el detalle y el saldo de Mis Cargas",
          patente: p.patente,
          ref_externa: ref,
        });
      }
      continue;
    }

    const juntas = new Map<string, Patente>();
    for (const p of patentes ?? []) {
      if (!p?.patente) continue;
      const clavePatente = normalizarPatente(p.patente);
      const previo = juntas.get(clavePatente);
      juntas.set(clavePatente, previo
        ? { ...previo, saldo_dueno: Number(previo.saldo_dueno) + Number(p.saldo_dueno), viajes: (Number(previo.viajes) || 0) + (Number(p.viajes) || 0) }
        : p);
    }
    for (const p of juntas.values()) {
      const saldo = Math.round(Number(p.saldo_dueno) * 100) / 100;
      if (!p.patente || !Number.isFinite(saldo) || saldo === 0) continue;
      const ref = `mis_cargas:${mes}:${normalizarPatente(p.patente)}`;
      refs.add(ref);
      const viajes = Number(p.viajes) || 0;
      filas.push({
        ...base,
        tipo: saldo > 0 ? "ingreso" : "gasto",
        categoria_id: saldo > 0 ? catIngreso : catGasto,
        monto: Math.abs(saldo),
        // Cierre del mes: es lo que dejó el camión en todo el mes.
        fecha: ultimoDia(mes),
        nota: `${viajes} ${viajes === 1 ? "viaje" : "viajes"}`,
        patente: p.patente.toUpperCase().trim(),
        ref_externa: ref,
      });
    }
  }

  for (let i = 0; i < filas.length; i += 500) {
    const { error } = await admin.from("movimientos")
      .upsert(filas.slice(i, i + 500), { onConflict: "household_id,ref_externa" });
    if (error) {
      await registrar(false, error.message);
      return responder({ error: `No se pudo guardar: ${error.message}` }, 500);
    }
  }

  // 7. Lo que ya no viene tiene que desaparecer: un viaje borrado en Mis
  //    Cargas, o el número único del mes cuando empieza a llegar el detalle.
  const sobran: string[] = [];
  for (let desdeFila = 0; ; desdeFila += 1000) {
    const { data: previos } = await admin
      .from("movimientos").select("id, ref_externa")
      .eq("household_id", hogar).eq("origen", "mis_cargas")
      .gte("fecha", `${desde}-01`).lte("fecha", ultimoDia(hasta))
      .order("id").range(desdeFila, desdeFila + 999);
    for (const m of previos ?? []) if (!refs.has(m.ref_externa)) sobran.push(m.id);
    if (!previos || previos.length < 1000) break;
  }
  for (let i = 0; i < sobran.length; i += 200) {
    await admin.from("movimientos").delete().in("id", sobran.slice(i, i + 200));
  }

  // 8. Lo que deben los dadores (si esta versión de Mis Cargas lo manda).
  //    Es una foto del momento: se reemplaza entera en cada sincronización.
  let dadores = 0;
  if (Array.isArray(datos.por_cobrar)) {
    // "Cargill" y "CARGILL " son el mismo dador: se suman.
    const porDador = new Map<string, Dador>();
    for (const d of datos.por_cobrar) {
      if (!d?.dador || !(Number(d.monto) > 0)) continue;
      const claveDador = String(d.dador).trim().toLowerCase();
      const previo = porDador.get(claveDador);
      porDador.set(claveDador, previo
        ? { ...previo, monto: Number(previo.monto) + Number(d.monto), viajes: (Number(previo.viajes) || 0) + (Number(d.viajes) || 0) }
        : d);
    }
    const filasDeuda = [...porDador.values()]
      .map((d) => ({
        household_id: hogar,
        area: "camiones",
        quien: String(d.dador).trim(),
        detalle: d.viajes ? `${d.viajes} ${d.viajes === 1 ? "viaje" : "viajes"} sin liquidar` : null,
        monto: Math.round(Number(d.monto) * 100) / 100,
        origen: "mis_cargas",
        ref_externa: `mis_cargas:dador:${String(d.dador).trim().toLowerCase()}`,
      }));
    if (filasDeuda.length) {
      const { error } = await admin.from("por_cobrar").upsert(filasDeuda, { onConflict: "household_id,ref_externa" });
      if (error) console.error("por_cobrar", error.message);
    }
    const vigentes = new Set(filasDeuda.map((f) => f.ref_externa));
    const { data: previas } = await admin
      .from("por_cobrar").select("id, ref_externa").eq("household_id", hogar).eq("origen", "mis_cargas");
    const viejas = (previas ?? []).filter((p) => !vigentes.has(p.ref_externa)).map((p) => p.id);
    if (viejas.length) await admin.from("por_cobrar").delete().in("id", viejas);
    dadores = filasDeuda.length;
  }

  const meses = datos.meses.filter((m) => MES.test(m.mes) && m.mes >= desde && m.mes <= hasta).length;
  const detalle = `${filas.length} ${filas.length === 1 ? "movimiento" : "movimientos"} en ${meses} ${meses === 1 ? "mes" : "meses"}`
    + (mesesConDetalle < meses ? ` (${meses - mesesConDetalle} sin detalle)` : "")
    + (ajustes ? ` · ${ajustes} ${ajustes === 1 ? "diferencia" : "diferencias"} con el saldo de Mis Cargas` : "");
  await registrar(true, detalle);
  return responder({ ok: true, actualizados: filas.length, borrados: sobran.length, dadores, detalle });
});

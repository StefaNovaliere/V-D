import { create } from 'zustand'
import { db } from '../lib/db/index.js'
import { completarIpc, controlMonotributo, rangoMonotributo, siguienteVencimiento } from '../lib/calculos.js'
import { prepararArchivo, TAMANO_MAXIMO } from '../lib/archivos.js'
import { traerIpc } from '../lib/inflacion.js'
import { hoy, mesActual, mesDe, primerDia, sumarMeses, ultimoDia } from '../lib/fechas.js'
import { esTarjeta, planDeCuotas, repartir, repartoValido, resumenDe, vencimientoDeResumen } from '../lib/cuentas.js'
import { FUNCIONES } from '../lib/funciones.js'
import { pedirSuscripcion, suscripcionActual } from '../lib/avisos.js'
import { aplicarRubro, usaCamiones } from '../lib/areas.js'

const redondear = (n) => Math.round(Number(n) * 100) / 100
const nuevoUuid = () => crypto.randomUUID()

// Cada cuánto, como mínimo, se vuelve a consultar Mis Cargas solo al abrir la app.
const SYNC_AUTOMATICA_MS = 3 * 60 * 60 * 1000

let avisoTimer = null

/** Cómo estaba un cheque antes de cambiarle el estado, para volver atrás si algo falla. */
const estadoDeCheque = (q) => ({ estado: q.estado, fecha_estado: q.fecha_estado ?? null, cuenta_id: q.cuenta_id ?? null })

// Quién eligió ser en este celular, por cuenta.
const clavePerfil = (usuarioId) => `cuentas-familia-perfil-${usuarioId ?? 'nadie'}`
function leerPerfilElegido(usuarioId) {
  try { return localStorage.getItem(clavePerfil(usuarioId)) } catch { return null }
}
function guardarPerfilElegido(usuarioId, id) {
  try {
    if (id) localStorage.setItem(clavePerfil(usuarioId), id)
    else localStorage.removeItem(clavePerfil(usuarioId))
  } catch { /* sin almacenamiento, pregunta cada vez */ }
}

// Entró desde el link de un mail y todavía no eligió la contraseña.
const claveFaltaContrasena = (usuarioId) => `cuentas-familia-falta-contrasena-${usuarioId ?? 'nadie'}`
function leerFaltaContrasena(usuarioId) {
  try { return localStorage.getItem(claveFaltaContrasena(usuarioId)) } catch { return null }
}
function guardarFaltaContrasena(usuarioId, tipo) {
  try {
    if (tipo) localStorage.setItem(claveFaltaContrasena(usuarioId), tipo)
    else localStorage.removeItem(claveFaltaContrasena(usuarioId))
  } catch { /* sin almacenamiento: solo vale mientras no recargue */ }
}

// El mes que estaban mirando, para que recargar la página no los devuelva al actual.
const CLAVE_MES = 'cuentas-familia-mes'
function mesGuardado() {
  try {
    const mes = sessionStorage.getItem(CLAVE_MES)
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(mes ?? '') ? mes : null
  } catch {
    return null
  }
}

export const useStore = create((set, get) => ({
  // 'cargando' | 'sin_sesion' | 'sin_hogar' | 'listo' | 'error'
  estado: 'cargando',
  error: null,
  demo: db.demo,
  usuario: null,
  hogar: null,
  miembros: [],
  categorias: [],
  conceptos: [],
  personas: [],
  gastosFijos: [],
  configuracion: null,
  misCargas: null,
  sincronizando: false,
  monotributo: null,
  // Plata por cobrar que todavía no entró.
  porCobrar: [],
  // Cantidad de comprobantes por movimiento, para el clip en las listas.
  comprobantes: {},
  // IPC completado hasta el mes actual (null si no se pudo conseguir).
  inflacion: null,
  // Efectivo, bancos y tarjetas, con su saldo: { [id]: { saldo, cheques_pendientes } }.
  // Cuando una sola cuenta la usan varias personas: sus nombres y cuál eligió este celular.
  perfiles: [],
  perfilActivoId: null,
  cuentas: [],
  saldos: {},
  // Total de cada resumen de cada tarjeta: [{ cuenta_id, resumen, total, cantidad }].
  resumenes: [],
  cheques: [],

  mes: mesGuardado() ?? mesActual(),
  // Movimientos del mes elegido y del anterior (para la comparación).
  movimientos: [],
  // Compras con tarjeta y cheques hechos en el mes que cuentan en uno posterior.
  pendientes: [],
  cargandoMovimientos: false,

  aviso: null,

  // Link de los mails de Supabase (invitación u "olvidé la contraseña").
  tipoEnlace: null,
  errorEnlace: null,
  contrasenaElegida: false,

  // -------------------------------------------------------------------------
  // Arranque y sesión
  // -------------------------------------------------------------------------
  async iniciar() {
    try {
      const sesion = await db.sesion()
      const enlace = db.enlace ?? { tipo: null, error: null }
      if (!sesion) {
        set({ estado: 'sin_sesion', usuario: null, errorEnlace: enlace.error })
        return
      }
      set({ usuario: sesion.usuario })
      // Vino del link de la invitación o de "olvidé la contraseña": la sesión
      // ya está abierta, pero primero tiene que elegir su contraseña. Se
      // recuerda en el dispositivo por si recarga antes de elegirla (el link
      // ya no está en la dirección).
      if (enlace.tipo) guardarFaltaContrasena(sesion.usuario.id, enlace.tipo)
      const falta = leerFaltaContrasena(sesion.usuario.id)
      if (falta && !get().contrasenaElegida) {
        set({ estado: 'elegir_contrasena', tipoEnlace: falta })
        return
      }
      await get().cargarTodo()
    } catch (e) {
      set({ estado: 'error', error: e.message })
    }
  },

  /** Guarda la contraseña que eligió desde el link del mail y abre la app. */
  async elegirContrasena(contrasena) {
    await db.cambiarContrasena(contrasena)
    guardarFaltaContrasena(get().usuario?.id, null)
    set({ estado: 'cargando', contrasenaElegida: true, tipoEnlace: null })
    await get().iniciar()
  },

  /** "¿Te olvidaste la contraseña?": manda el mail para elegir una nueva. */
  async recuperarContrasena(email) {
    await db.recuperar(email)
  },

  async entrar(email, contrasena) {
    await db.entrar(email, contrasena)
    set({ estado: 'cargando', errorEnlace: null })
    await get().iniciar()
  },

  /**
   * Si la sesión se cierra o vence (por ejemplo, desde otra pestaña), volver
   * a la pantalla de entrada. Devuelve la función para dejar de escuchar.
   */
  escucharSesion() {
    return db.alCambiarSesion((sesion) => {
      if (!sesion && get().usuario) set({ estado: 'sin_sesion', usuario: null })
    })
  },

  /** Solo en la demostración: vuelve a los datos de ejemplo o a cero. */
  reiniciarDemo(opciones) {
    db.reiniciar(opciones)
    location.assign('/')
  },

  async salir() {
    // Al cerrar sesión se olvida quién era: el próximo que entre con esta
    // cuenta elige de nuevo.
    guardarPerfilElegido(get().usuario?.id, null)
    guardarFaltaContrasena(get().usuario?.id, null)
    await db.salir()
    aplicarRubro(null)
    set({
      estado: 'sin_sesion', usuario: null, hogar: null, miembros: [], movimientos: [], porCobrar: [], comprobantes: {},
      cuentas: [], saldos: {}, resumenes: [], cheques: [], perfiles: [], perfilActivoId: null,
      categorias: [], conceptos: [], personas: [], gastosFijos: [], configuracion: null,
      misCargas: null, monotributo: null,
    })
  },

  async cargarTodo() {
    const miembros = await db.listar('household_members')
    const yo = miembros.find((m) => m.user_id === get().usuario?.id)
    if (!yo) {
      set({ estado: 'sin_hogar' })
      return
    }
    // Antes de leer: cargar los gastos fijos automáticos que ya vencieron,
    // por si el cron diario todavía no corrió. Es idempotente.
    try {
      await db.rpc('cargar_fijos_vencidos')
    } catch {
      // Si falla, el cron lo hace a la mañana; la app abre igual.
    }
    const [hogares, categorias, conceptos, personas, gastosFijos, configuraciones, porCobrar, cuentas, cheques] = await Promise.all([
      db.listar('households'),
      db.listar('categorias', { orden: 'orden' }),
      db.listar('conceptos_deducibles', { orden: 'orden' }),
      db.listar('personas', { orden: 'nombre' }),
      db.listar('gastos_fijos', { orden: 'proximo_vencimiento' }),
      db.listar('configuracion'),
      FUNCIONES.porCobrar ? db.listar('por_cobrar', { eq: { cobrado_el: null }, orden: 'created_at' }) : [],
      db.listar('cuentas', { orden: 'orden' }),
      db.listar('cheques', { orden: 'fecha_pago' }),
    ])
    // El efectivo existe siempre: es con lo que se pagan los gastos de todos
    // los días, y tiene que estar para elegirlo y para filtrar aunque nadie lo
    // haya cargado. Arranca en cero; después ponen cuánto tienen.
    if (!cuentas.some((c) => c.tipo === 'efectivo' && c.moneda === 'ARS')) {
      try {
        cuentas.unshift(await db.insertar('cuentas', {
          tipo: 'efectivo', nombre: 'Efectivo', moneda: 'ARS', saldo_inicial: 0, fecha_inicial: hoy(), orden: 0, activa: true,
        }))
      } catch {
        // Otro celular (u otra pestaña) la creó en el mismo momento: se usa esa.
        try {
          const creada = (await db.listar('cuentas', { orden: 'orden' })).find((c) => c.tipo === 'efectivo' && c.moneda === 'ARS')
          if (creada) cuentas.unshift(creada)
        } catch {
          // Va a estar la próxima vez que abran la app.
        }
      }
    }
    // El nombre del negocio y si hay camiones son de cada hogar: se ajustan
    // antes de mostrar nada, para que ninguna pantalla aparezca con los de otro.
    aplicarRubro(configuraciones[0] ?? null)
    set({
      cuentas,
      cheques,
      miembros,
      hogar: hogares[0] ?? null,
      categorias,
      conceptos,
      personas,
      gastosFijos,
      configuracion: configuraciones[0] ?? null,
      porCobrar,
    })
    // Los nombres de quienes comparten cuenta. Si todavía no se corrió
    // 09_perfiles.sql la tabla no existe: la app sigue como siempre.
    let perfiles = []
    try {
      perfiles = await db.listar('perfiles', { orden: 'orden' })
    } catch {
      perfiles = []
    }
    const mios = perfiles.filter((p) => p.user_id === get().usuario?.id)
    const elegido = leerPerfilElegido(get().usuario?.id)
    const activo = mios.length === 1 ? mios[0].id : mios.some((p) => p.id === elegido) ? elegido : null
    set({ perfiles, perfilActivoId: activo })
    await Promise.all([get().cargarMovimientos(), get().cargarSaldos()])
    set({ estado: mios.length > 1 && !activo ? 'elegir_perfil' : 'listo' })
    if (FUNCIONES.monotributo) get().cargarMonotributo()
    if (FUNCIONES.inflacion) get().cargarIpc()
    // Mis Cargas es solo de los camiones: un hogar sin camiones no la consulta.
    if (usaCamiones()) get().cargarEstadoMisCargas().then(() => get().sincronizarSiHaceFalta())
  },

  // -------------------------------------------------------------------------
  // Movimientos
  // -------------------------------------------------------------------------
  async cargarMovimientos() {
    const { mes } = get()
    set({ cargandoMovimientos: true })
    try {
      const movimientos = await db.listar('movimientos', {
        gte: { fecha: primerDia(sumarMeses(mes, -1)) },
        lte: { fecha: ultimoDia(mes) },
        orden: 'fecha',
        asc: false,
      })
      const pendientes = await db.listar('movimientos', {
        gte: { fecha_compra: primerDia(mes), fecha: primerDia(sumarMeses(mes, 1)) },
        lte: { fecha_compra: ultimoDia(mes) },
        orden: 'fecha',
      })
      // Si mientras tanto cambiaron de mes, esta respuesta ya no sirve.
      if (get().mes === mes) set({ movimientos, pendientes })
      if (FUNCIONES.comprobantes) get().cargarConteoComprobantes(movimientos.map((m) => m.id))
    } finally {
      set({ cargandoMovimientos: false })
    }
  },

  setMes(mes) {
    if (mes === get().mes) return
    set({ mes })
    try { sessionStorage.setItem(CLAVE_MES, mes) } catch { /* sin almacenamiento, no se recuerda */ }
    get().cargarMovimientos().catch((e) => get().avisar(e.message, 'error'))
  },

  /** Para pantallas que necesitan otro rango (año, 12 meses, persona). */
  async consultarMovimientos(filtros) {
    return db.listar('movimientos', { orden: 'fecha', asc: false, ...filtros })
  },

  /**
   * Guarda un gasto o un ingreso. Uno nuevo puede terminar en varias filas:
   * una por cuota si fue con tarjeta y una por área si se repartió. Devuelve
   * la primera fila y, en `filas`, todas las que se cargaron.
   *
   * datos: tipo, area, categoria_id, monto (en pesos), fecha, nota y además
   *   cuenta_id            con qué se pagó o dónde entró
   *   moneda, monto_original, cotizacion   si fue en dólares
   *   cuotas, cuotas_pagadas, primer_resumen   si fue con tarjeta
   *   cheque: { numero, fecha_pago, contraparte, banco }
   *   reparto: [{ area, categoria_id, pct }]   si se reparte entre áreas
   *   pago_id              si es una parte de un gasto pagado en partes
   *   sinRecargar          para guardarEnPartes: recarga una sola vez al final
   */
  async guardarMovimiento(datos, id = null) {
    const cuenta = get().cuentas.find((c) => c.id === datos.cuenta_id) ?? null
    const tarjeta = esTarjeta(cuenta) ? cuenta : null
    const enDolares = datos.moneda === 'USD'
    const comun = {
      tipo: datos.tipo,
      nota: datos.nota?.trim() || null,
      persona_id: datos.persona_id ?? null,
      concepto_deducible_id: datos.tipo === 'gasto' ? datos.concepto_deducible_id ?? null : null,
      moneda: enDolares ? 'USD' : 'ARS',
      cotizacion: enDolares ? datos.cotizacion : null,
    }
    const patente = datos.patente?.trim() || null

    if (id) {
      const previo = datos.existente
      const fila = {
        ...comun,
        area: datos.area,
        categoria_id: datos.categoria_id,
        monto: datos.monto,
        monto_original: enDolares ? datos.monto_original : null,
        patente: datos.area === 'camiones' ? patente : null,
        fecha: datos.fecha,
      }
      if (previo?.resumen) {
        // Ya estaba en una tarjeta: se puede pasar a otro resumen, no a otro medio.
        const propia = get().cuentas.find((c) => c.id === previo.cuenta_id)
        fila.resumen = datos.primer_resumen ?? previo.resumen
        fila.fecha = fila.resumen === previo.resumen ? previo.fecha : vencimientoDeResumen(fila.resumen, propia)
      } else if (previo?.cheque_id) {
        // La fecha y la cuenta las maneja el cheque.
        fila.fecha = previo.fecha
      } else if (tarjeta) {
        fila.cuenta_id = tarjeta.id
        fila.fecha_compra = datos.fecha
        fila.resumen = datos.primer_resumen ?? resumenDe(datos.fecha, tarjeta)
        fila.fecha = vencimientoDeResumen(fila.resumen, tarjeta)
      } else {
        fila.cuenta_id = cuenta?.id ?? null
      }
      const guardado = await db.actualizar('movimientos', id, fila)
      if (previo?.cheque_id) await get().ajustarMontoCheque(previo.cheque_id)
      await get().despuesDeCambiarMovimientos(guardado.fecha)
      return { ...guardado, filas: [guardado] }
    }

    // --- Uno nuevo ---
    const partes = repartoValido(datos.reparto)
      ? datos.reparto
      : [{ area: datos.area, categoria_id: datos.categoria_id, pct: 100 }]
    const montos = repartir(datos.monto, partes)
    const originales = enDolares ? repartir(datos.monto_original, partes) : null
    const grupo = partes.length > 1 ? nuevoUuid() : null
    const cuotas = tarjeta && datos.tipo === 'gasto' ? Math.max(1, Number(datos.cuotas) || 1) : 1
    const pagadas = cuotas > 1 ? Math.max(0, Number(datos.cuotas_pagadas) || 0) : 0
    const primerResumen = tarjeta ? datos.primer_resumen ?? resumenDe(datos.fecha, tarjeta) : null
    const compra = cuotas > 1 ? nuevoUuid() : null

    // "Repetir todos los meses": queda como gasto fijo, con su vencimiento
    // el mes que viene, para pagarlo con un toque desde Vencimientos.
    let fijo = null
    if (datos.repetir && datos.tipo === 'gasto' && cuotas === 1 && !datos.cheque) {
      const cat = get().categorias.find((c) => c.id === partes[0].categoria_id)
      fijo = await db.insertar('gastos_fijos', {
        area: partes[0].area,
        categoria_id: partes[0].categoria_id,
        concepto: comun.nota || cat?.nombre || 'Gasto fijo',
        persona_id: comun.persona_id,
        patente,
        monto: datos.monto,
        frecuencia: 'mensual',
        proximo_vencimiento: siguienteVencimiento(datos.fecha, 'mensual'),
        automatico: Boolean(datos.automatico),
        cuenta_id: cuenta?.id ?? null,
        reparto: partes.length > 1 ? partes.map((p) => ({ area: p.area, categoria_id: p.categoria_id, pct: Number(p.pct) })) : null,
      })
      set({ gastosFijos: ordenarFijos([...get().gastosFijos, fijo]) })
    }

    // Con cheque: primero el cheque. El gasto (o el ingreso) cuenta para el
    // mes en que se debita o se cobra.
    let cheque = null
    if (datos.cheque) {
      cheque = await db.insertar('cheques', {
        tipo: datos.tipo === 'gasto' ? 'emitido' : 'recibido',
        cuenta_id: datos.tipo === 'gasto' ? cuenta?.id ?? null : null,
        banco: datos.cheque.banco?.trim() || null,
        numero: datos.cheque.numero?.trim() || null,
        monto: datos.monto,
        fecha_emision: datos.fecha,
        fecha_pago: datos.cheque.fecha_pago,
        contraparte: datos.cheque.contraparte?.trim() || null,
        nota: comun.nota,
      })
    }

    const filas = []
    partes.forEach((p, i) => {
      if (!(montos[i] > 0)) return
      const base = {
        ...comun,
        area: p.area,
        categoria_id: p.categoria_id,
        patente: p.area === 'camiones' ? patente : null,
        cuenta_id: cheque && datos.tipo === 'ingreso' ? null : cuenta?.id ?? null,
        grupo_id: grupo,
        cheque_id: cheque?.id ?? null,
        // Solo si va en partes: así un gasto común no depende de 15_pago_en_partes.sql.
        ...(datos.pago_id ? { pago_id: datos.pago_id } : {}),
        ...(fijo ? { gasto_fijo_id: fijo.id, origen: 'fijo', periodo: datos.fecha } : {}),
      }
      if (tarjeta) {
        const plan = datos.tipo === 'gasto'
          ? planDeCuotas({ monto: montos[i], cuotas, pagadas, primerResumen, tarjeta })
          : [{ numero: 1, total: 1, monto: montos[i], resumen: primerResumen, fecha: vencimientoDeResumen(primerResumen, tarjeta) }]
        for (const c of plan) {
          filas.push({
            ...base,
            monto: c.monto,
            monto_original: enDolares ? Math.max(0.01, redondear(c.monto / datos.cotizacion)) : null,
            fecha: c.fecha,
            fecha_compra: datos.fecha,
            resumen: c.resumen,
            compra_id: compra,
            cuota_numero: cuotas > 1 ? c.numero : null,
            cuotas_total: cuotas > 1 ? c.total : null,
          })
        }
      } else {
        filas.push({
          ...base,
          monto: montos[i],
          monto_original: originales ? originales[i] : null,
          fecha: cheque ? cheque.fecha_pago : datos.fecha,
          fecha_compra: cheque ? datos.fecha : null,
        })
      }
    })

    let guardadas
    try {
      guardadas = await db.insertarVarios('movimientos', filas.map(get().conPerfil))
    } catch (e) {
      // Que no quede un cheque ni un gasto fijo sin su movimiento.
      if (cheque) await db.borrar('cheques', cheque.id).catch(() => {})
      if (fijo) {
        await db.borrar('gastos_fijos', fijo.id).catch(() => {})
        set({ gastosFijos: get().gastosFijos.filter((g) => g.id !== fijo.id) })
      }
      throw e
    }
    if (cheque) set({ cheques: ordenarCheques([...get().cheques, cheque]) })
    if (enDolares && datos.cotizacion && datos.cotizacion !== Number(get().configuracion?.cotizacion_usd)) {
      // La última cotización usada queda de sugerencia para la próxima carga.
      get().guardarConfiguracion({ cotizacion_usd: datos.cotizacion }).catch(() => {})
    }
    // Con tarjeta o cheque el movimiento cae en otro mes: la pantalla no
    // salta a ese mes, se avisa dónde quedó.
    if (!datos.sinRecargar) await get().despuesDeCambiarMovimientos(tarjeta || cheque ? null : guardadas[0].fecha)
    return { ...guardadas[0], filas: guardadas }
  },

  /**
   * Un gasto pagado con varios medios: guarda una parte por medio, cada una
   * como un gasto común (con su cuenta, su cheque o sus cuotas), y todas con
   * el mismo pago_id. Si una falla, se borran las que ya se habían guardado.
   *
   * datos: lo mismo que guardarMovimiento, sin el medio de pago.
   * partes: [{ monto, cuenta_id, cuotas, cheque }]
   */
  async guardarEnPartes(datos, partes) {
    const pagoId = nuevoUuid()
    const guardadas = []
    try {
      for (const p of partes) {
        guardadas.push(await get().guardarMovimiento({
          ...datos,
          monto: p.monto,
          cuenta_id: p.cuenta_id ?? null,
          cuotas: p.cuotas ?? 1,
          cuotas_pagadas: 0,
          primer_resumen: null,
          cheque: p.cheque ?? null,
          repetir: false,
          pago_id: pagoId,
          sinRecargar: true,
        }))
      }
    } catch (e) {
      await get().borrarFilasDelPago(pagoId).catch(() => {})
      await get().despuesDeCambiarMovimientos()
      throw e
    }
    await get().despuesDeCambiarMovimientos(datos.fecha)
    return { ...guardadas[0], partes: guardadas, filas: guardadas.flatMap((g) => g.filas) }
  },

  /** Todas las filas de un gasto pagado en partes (de cualquier mes). */
  async consultarPago(pagoId) {
    return db.listar('movimientos', { eq: { pago_id: pagoId }, orden: 'fecha' })
  },

  /** Borra un gasto pagado en partes entero: sus cheques y todas sus filas. */
  async borrarFilasDelPago(pagoId) {
    const filas = await db.listar('movimientos', { eq: { pago_id: pagoId } })
    const deCheques = [...new Set(filas.map((f) => f.cheque_id).filter(Boolean))]
    // Borrar un cheque borra lo que pagó (ON DELETE CASCADE).
    for (const id of deCheques) await db.borrar('cheques', id)
    if (deCheques.length) set({ cheques: get().cheques.filter((q) => !deCheques.includes(q.id)) })
    await db.borrarDonde('movimientos', { pago_id: pagoId })
  },

  /**
   * Borra un movimiento. Con `todo`, borra la compra entera (todas las
   * cuotas) o todas las partes de un gasto repartido; con todo = 'pago', el
   * gasto pagado en partes entero. Si era de un cheque, se borra el cheque
   * con todo lo suyo.
   */
  async borrarMovimiento(mov, { todo = false } = {}) {
    // Los archivos de Storage no se borran solos con la fila: primero ellos.
    if (!db.demo && FUNCIONES.comprobantes) {
      const comps = await db.listar('comprobantes', { eq: { movimiento_id: mov.id } })
      await db.borrarArchivos(comps.map((c) => c.ruta)).catch(() => {})
    }
    if (todo === 'pago' && mov.pago_id) {
      await get().borrarFilasDelPago(mov.pago_id)
    } else if (mov.cheque_id) {
      await db.borrar('cheques', mov.cheque_id)
      set({ cheques: get().cheques.filter((q) => q.id !== mov.cheque_id) })
    } else if (todo && mov.compra_id) {
      await db.borrarDonde('movimientos', { compra_id: mov.compra_id })
    } else if (todo && mov.grupo_id) {
      await db.borrarDonde('movimientos', { grupo_id: mov.grupo_id })
    } else {
      await db.borrar('movimientos', mov.id)
    }
    await get().despuesDeCambiarMovimientos()
  },

  async despuesDeCambiarMovimientos(fecha) {
    // Si el movimiento cae en otro mes, se pasa a ese mes para que se vea.
    if (fecha && mesDe(fecha) !== get().mes && mesDe(fecha) !== sumarMeses(get().mes, -1)) {
      set({ mes: mesDe(fecha) })
    }
    await Promise.all([get().cargarMovimientos(), get().cargarSaldos()])
    if (FUNCIONES.monotributo) get().cargarMonotributo()
  },

  // -------------------------------------------------------------------------
  // Gastos fijos y vencimientos
  // -------------------------------------------------------------------------
  async guardarGastoFijo(datos, id = null) {
    const fila = {
      area: datos.area,
      categoria_id: datos.categoria_id,
      concepto: datos.concepto.trim(),
      detalle: datos.detalle?.trim() || null,
      patente: datos.patente?.trim() || null,
      monto: datos.monto,
      frecuencia: datos.frecuencia,
      proximo_vencimiento: datos.proximo_vencimiento,
      es_impositivo: Boolean(datos.es_impositivo),
      automatico: Boolean(datos.automatico),
      activo: datos.activo ?? true,
      cuenta_id: datos.cuenta_id ?? null,
      reparto: repartoValido(datos.reparto)
        ? datos.reparto.map((p) => ({ area: p.area, categoria_id: p.categoria_id, pct: Number(p.pct) }))
        : null,
    }
    if (!id && datos.persona_id) fila.persona_id = datos.persona_id
    const previo = id ? get().gastosFijos.find((g) => g.id === id) : null
    if (fila.automatico && !(Number(fila.monto) > 0)) {
      throw new Error('Para que se cargue solo hace falta el monto.')
    }
    // El día del mes que eligieron: se recuerda para que un vencimiento del
    // 31 vuelva al 31 después de un mes corto.
    fila.dia_del_mes = previo?.dia_del_mes && previo.proximo_vencimiento === fila.proximo_vencimiento
      ? previo.dia_del_mes
      : Number(fila.proximo_vencimiento.slice(8, 10))
    // Uno que se carga solo no anota lo de atrás: si la fecha ya pasó (porque
    // es nuevo, estuvo pausado o recién ahora se vuelve automático), arranca
    // en el próximo vencimiento. Lo anterior, si se pagó, se carga a mano.
    const arranca = !previo || !previo.activo || !previo.automatico
    if (fila.automatico && fila.activo && arranca) {
      let vueltas = 0
      while (fila.proximo_vencimiento < hoy() && vueltas < 400) {
        fila.proximo_vencimiento = siguienteVencimiento(fila.proximo_vencimiento, fila.frecuencia, fila.dia_del_mes)
        vueltas += 1
      }
    }
    const guardado = id
      ? await db.actualizar('gastos_fijos', id, fila)
      : await db.insertar('gastos_fijos', fila)
    set({ gastosFijos: ordenarFijos([...get().gastosFijos.filter((g) => g.id !== guardado.id), guardado]) })
    // Si vence hoy y se carga solo, que se cargue ya y no al volver a abrir la app.
    if (guardado.automatico && guardado.activo && guardado.proximo_vencimiento <= hoy()) {
      try {
        await db.rpc('cargar_fijos_vencidos')
        set({ gastosFijos: ordenarFijos(await db.listar('gastos_fijos', { orden: 'proximo_vencimiento' })) })
        await get().despuesDeCambiarMovimientos()
      } catch {
        // Si falla, lo carga la tarea de la mañana.
      }
    }
    return get().gastosFijos.find((g) => g.id === guardado.id) ?? guardado
  },

  async borrarGastoFijo(id) {
    await db.borrar('gastos_fijos', id)
    set({ gastosFijos: get().gastosFijos.filter((g) => g.id !== id) })
  },

  /**
   * Pagar un vencimiento: carga el gasto y corre la fecha al próximo
   * período. El próximo se cuenta desde el vencimiento, no desde el día en
   * que se pagó, para que pagar unos días tarde no corra el calendario.
   */
  async pagarGastoFijo(fijo, { fecha, monto, nota, cuenta_id }) {
    const cuenta = get().cuentas.find((c) => c.id === (cuenta_id === undefined ? fijo.cuenta_id : cuenta_id)) ?? null
    const tarjeta = esTarjeta(cuenta) ? cuenta : null
    const resumen = tarjeta ? resumenDe(fecha, tarjeta) : null
    const partes = repartoValido(fijo.reparto)
      ? fijo.reparto
      : [{ area: fijo.area, categoria_id: fijo.categoria_id, pct: 100 }]
    const montos = repartir(monto, partes)
    const grupo = partes.length > 1 ? nuevoUuid() : null
    // Repartido, el sueldo de alguien queda en la parte de su área.
    const areaPersona = get().personas.find((x) => x.id === fijo.persona_id)?.area ?? fijo.area
    const filas = []
    partes.forEach((p, i) => {
      if (!(montos[i] > 0)) return
      const cat = get().categorias.find((c) => c.id === p.categoria_id)
      filas.push({
        tipo: 'gasto',
        area: p.area,
        categoria_id: p.categoria_id,
        monto: montos[i],
        fecha: tarjeta ? vencimientoDeResumen(resumen, tarjeta) : fecha,
        fecha_compra: tarjeta ? fecha : null,
        resumen,
        cuenta_id: cuenta?.id ?? null,
        nota: nota?.trim() || fijo.concepto,
        origen: 'fijo',
        gasto_fijo_id: fijo.id,
        persona_id: partes.length > 1 && p.area !== areaPersona ? null : fijo.persona_id,
        patente: p.area === 'camiones' ? fijo.patente : null,
        concepto_deducible_id: cat?.concepto_deducible_id ?? null,
        grupo_id: grupo,
        // El vencimiento que cubre: la base no deja pagarlo dos veces.
        periodo: fijo.proximo_vencimiento,
      })
    })
    const cargadas = await db.insertarVarios('movimientos', filas.map(get().conPerfil))
    let actualizado
    try {
      actualizado = await db.actualizar('gastos_fijos', fijo.id, {
        proximo_vencimiento: siguienteVencimiento(fijo.proximo_vencimiento, fijo.frecuencia, fijo.dia_del_mes),
      })
    } catch (e) {
      // Sin correr el vencimiento, el pago quedaría cargado y el fijo seguiría
      // "por pagar": se deshace el pago para que se pueda volver a intentar.
      await Promise.all(cargadas.map((m) => db.borrar('movimientos', m.id).catch(() => {})))
      throw e
    }
    set({ gastosFijos: ordenarFijos(get().gastosFijos.map((g) => (g.id === fijo.id ? actualizado : g))) })
    // Sin cambiar de mes: quien paga un vencimiento sigue mirando el mes en que estaba.
    await get().despuesDeCambiarMovimientos()
  },

  // -------------------------------------------------------------------------
  // Sueldos
  // -------------------------------------------------------------------------
  /**
   * Guarda la persona y mantiene su sueldo como gasto fijo mensual, que es
   * lo que la hace aparecer en "Próximos vencimientos".
   */
  async guardarPersona(datos, id = null) {
    const fila = {
      area: datos.area,
      nombre: datos.nombre.trim(),
      rol: datos.rol.trim(),
      sueldo_mensual: datos.sueldo_mensual,
      fecha_alta: datos.fecha_alta || null,
      activa: datos.activa ?? true,
    }
    if (datos.sueldo_automatico && !(Number(fila.sueldo_mensual) > 0)) {
      throw new Error('Para que el sueldo se cargue solo hace falta el monto.')
    }
    const persona = id ? await db.actualizar('personas', id, fila) : await db.insertar('personas', fila)
    const cat = get().categorias.find((c) => c.area === persona.area && c.tipo === 'gasto' && c.clave === 'sueldo')
    // El sueldo de la persona es uno solo, esté en el área que esté.
    const fijo = get().gastosFijos.find((g) => g.persona_id === persona.id)
    if (fijo) {
      await get().guardarGastoFijo({
        ...fijo,
        area: persona.area,
        categoria_id: cat?.id ?? fijo.categoria_id,
        concepto: `Sueldo ${persona.rol.toLowerCase()}`,
        detalle: persona.nombre,
        monto: persona.sueldo_mensual,
        proximo_vencimiento: datos.proximo_pago || fijo.proximo_vencimiento,
        automatico: datos.sueldo_automatico ?? fijo.automatico,
        activo: persona.activa,
      }, fijo.id)
    } else if (cat && datos.proximo_pago) {
      // Por el mismo camino que cualquier gasto fijo: así uno que se carga
      // solo no anota de golpe los meses de atrás.
      await get().guardarGastoFijo({
        area: persona.area,
        categoria_id: cat.id,
        concepto: `Sueldo ${persona.rol.toLowerCase()}`,
        detalle: persona.nombre,
        persona_id: persona.id,
        monto: persona.sueldo_mensual,
        frecuencia: 'mensual',
        proximo_vencimiento: datos.proximo_pago,
        automatico: Boolean(datos.sueldo_automatico),
        activo: persona.activa,
      })
    }
    set({ personas: [...get().personas.filter((p) => p.id !== persona.id), persona].sort((a, b) => a.nombre.localeCompare(b.nombre)) })
    return persona
  },

  async borrarPersona(id) {
    await db.borrar('personas', id)
    set({
      personas: get().personas.filter((p) => p.id !== id),
      gastosFijos: get().gastosFijos.filter((g) => g.persona_id !== id),
    })
    await get().cargarMovimientos()
  },

  // -------------------------------------------------------------------------
  // Configuración, conceptos deducibles y monotributo
  // -------------------------------------------------------------------------
  async guardarConfiguracion(cambios) {
    const { configuracion } = get()
    const guardada = await db.actualizar('configuracion', configuracion.household_id, cambios, 'household_id')
    set({ configuracion: guardada })
    if (FUNCIONES.monotributo) get().cargarMonotributo()
  },

  async guardarConcepto(datos, id = null) {
    const fila = { nombre: datos.nombre.trim(), activo: datos.activo ?? true, orden: datos.orden ?? 99 }
    const guardado = id
      ? await db.actualizar('conceptos_deducibles', id, fila)
      : await db.insertar('conceptos_deducibles', fila)
    set({ conceptos: [...get().conceptos.filter((c) => c.id !== guardado.id), guardado].sort((a, b) => a.orden - b.orden) })
  },

  async guardarCategoria(id, cambios) {
    const guardada = await db.actualizar('categorias', id, cambios)
    set({ categorias: get().categorias.map((c) => (c.id === id ? guardada : c)) })
    return guardada
  },

  async crearCategoria({ area, tipo, nombre }) {
    const delGrupo = get().categorias.filter((c) => c.area === area && c.tipo === tipo)
    // Si existía pero estaba escondida, se vuelve a mostrar.
    const escondida = delGrupo.find((c) => !c.activa && c.nombre.toLowerCase() === nombre.trim().toLowerCase())
    if (escondida) return get().guardarCategoria(escondida.id, { activa: true })
    // Antes de "Otros", que queda siempre al final.
    const orden = Math.max(0, ...delGrupo.filter((c) => c.orden < 90).map((c) => c.orden)) + 1
    const creada = await db.insertar('categorias', { area, tipo, nombre: nombre.trim(), orden })
    set({ categorias: [...get().categorias, creada].sort((a, b) => a.orden - b.orden) })
    return creada
  },

  /**
   * Borra una categoría. Si ya tiene movimientos no se puede borrar sin
   * perderlos, así que se esconde: deja de ofrecerse pero lo cargado queda.
   * Devuelve 'borrada' o 'escondida'.
   */
  async borrarCategoria(id) {
    // Si un gasto fijo la usa en su reparto, borrarla lo dejaría sin poder pagarse.
    if (get().gastosFijos.some((g) => Array.isArray(g.reparto) && g.reparto.some((p) => p.categoria_id === id))) {
      await get().guardarCategoria(id, { activa: false })
      return 'escondida'
    }
    try {
      await db.borrar('categorias', id)
      set({ categorias: get().categorias.filter((c) => c.id !== id) })
      return 'borrada'
    } catch (e) {
      if (!e.enUso) throw e
      await get().guardarCategoria(id, { activa: false })
      return 'escondida'
    }
  },

  // -------------------------------------------------------------------------
  // Varias personas con una sola cuenta
  // -------------------------------------------------------------------------
  /** Le pone a un movimiento nuevo el nombre de quien lo está cargando, si eligió uno. */
  conPerfil(fila) {
    const id = get().perfilActivoId
    return id ? { ...fila, perfil_id: id } : fila
  },

  elegirPerfil(id) {
    guardarPerfilElegido(get().usuario?.id, id)
    set({ perfilActivoId: id, estado: 'listo' })
  },

  /** Vuelve a la pantalla de "¿Quién sos?" sin cerrar la sesión. */
  cambiarDePersona() {
    guardarPerfilElegido(get().usuario?.id, null)
    set({ perfilActivoId: null, estado: 'elegir_perfil' })
  },

  async agregarPerfil(nombre) {
    const mios = get().perfiles.filter((p) => p.user_id === get().usuario?.id)
    const creado = await db.insertar('perfiles', { nombre: nombre.trim(), orden: mios.length })
    const perfiles = [...get().perfiles, creado]
    // El primero que se agrega es quien lo está cargando.
    if (!mios.length) guardarPerfilElegido(get().usuario?.id, creado.id)
    set({ perfiles, perfilActivoId: mios.length ? get().perfilActivoId : creado.id })
    return creado
  },

  async borrarPerfil(id) {
    // Sin el nombre, lo que cargó pasaría a figurar a nombre de la cuenta.
    const suyos = await db.listar('movimientos', { eq: { perfil_id: id } })
    if (suyos.length) {
      const nombre = get().perfiles.find((p) => p.id === id)?.nombre ?? 'Esta persona'
      throw new Error(`${nombre} tiene movimientos cargados. Si quitan el nombre, dejan de saber quién los cargó: por eso no se puede quitar.`)
    }
    await db.borrar('perfiles', id)
    const perfiles = get().perfiles.filter((p) => p.id !== id)
    const mios = perfiles.filter((p) => p.user_id === get().usuario?.id)
    const activo = get().perfilActivoId === id ? (mios.length === 1 ? mios[0].id : null) : get().perfilActivoId
    guardarPerfilElegido(get().usuario?.id, activo)
    set({ perfiles, perfilActivoId: activo, estado: mios.length > 1 && !activo ? 'elegir_perfil' : get().estado })
    await get().cargarMovimientos()
  },

  // -------------------------------------------------------------------------
  // Cuentas, tarjetas y pases entre cuentas
  // -------------------------------------------------------------------------
  async cargarSaldos() {
    try {
      const [filas, resumenes] = await Promise.all([
        db.rpc('saldos_cuentas'),
        db.rpc('resumenes_tarjetas', { p_desde: sumarMeses(mesActual(), -12) }),
      ])
      set({
        saldos: Object.fromEntries((filas ?? []).map((f) => [
          f.cuenta_id, { saldo: Number(f.saldo), cheques_pendientes: Number(f.cheques_pendientes) },
        ])),
        resumenes: (resumenes ?? []).map((r) => ({ ...r, total: Number(r.total) })),
      })
    } catch (e) {
      get().avisar(`No se pudieron calcular los saldos: ${e.message}`, 'error')
    }
  },

  async guardarCuenta(datos, id = null) {
    const esTarjetaNueva = datos.tipo === 'tarjeta'
    const fila = {
      tipo: datos.tipo,
      nombre: datos.nombre.trim(),
      banco: datos.banco?.trim() || null,
      clase: datos.tipo === 'banco' ? datos.clase || 'caja_ahorro' : null,
      moneda: esTarjetaNueva ? 'ARS' : datos.moneda || 'ARS',
      saldo_inicial: datos.saldo_inicial ?? 0,
      fecha_inicial: datos.fecha_inicial || hoy(),
      descubierto: datos.tipo === 'banco' ? datos.descubierto ?? null : null,
      limite: esTarjetaNueva ? datos.limite ?? null : null,
      dia_cierre: esTarjetaNueva ? datos.dia_cierre || null : null,
      dia_vencimiento: esTarjetaNueva ? datos.dia_vencimiento || null : null,
      cuenta_pago_id: esTarjetaNueva ? datos.cuenta_pago_id || null : null,
      activa: datos.activa ?? true,
    }
    if (!id) fila.orden = get().cuentas.length
    const guardada = id ? await db.actualizar('cuentas', id, fila) : await db.insertar('cuentas', fila)
    set({ cuentas: [...get().cuentas.filter((c) => c.id !== guardada.id), guardada].sort((a, b) => a.orden - b.orden) })
    if (guardada.moneda === 'USD' && !get().configuracion?.usa_dolares) {
      await get().guardarConfiguracion({ usa_dolares: true }).catch(() => {})
    }
    await get().cargarSaldos()
    return guardada
  },

  async borrarCuenta(id) {
    // Un cheque dado y sin debitar quedaría sin cuenta de dónde salir.
    const pendientes = get().cheques.filter((q) => q.cuenta_id === id && q.estado === 'pendiente' && q.tipo === 'emitido')
    if (pendientes.length) {
      throw new Error(`Esta cuenta tiene ${pendientes.length === 1 ? 'un cheque' : `${pendientes.length} cheques`} sin debitar. Primero marcalo como debitado o anulalo en Cheques.`)
    }
    // Borrarla se llevaría sus pases y pagos de tarjeta, y con eso cambiaría
    // el saldo de las otras cuentas: el banco "recuperaría" lo que ya pagó.
    const pases = await get().consultarTransferencias(id)
    if (pases.length) {
      throw new Error('Esta cuenta tiene pases o pagos de tarjeta anotados. Si la borran, cambia el saldo de las otras cuentas. Para dejar de verla, apagá "En uso" y guardá.')
    }
    await db.borrar('cuentas', id)
    set({ cuentas: get().cuentas.filter((c) => c.id !== id) })
    await Promise.all([get().cargarMovimientos(), get().cargarSaldos(), get().cargarCheques()])
  },

  /**
   * "En el banco dice otra cosa": se corre el saldo inicial por la diferencia,
   * sin inventar un gasto. Para una tarjeta el saldo es la deuda.
   */
  async corregirSaldo(cuenta, saldoReal) {
    const actual = get().saldos[cuenta.id]?.saldo ?? 0
    const diferencia = redondear(saldoReal - actual)
    if (!diferencia) return
    const guardada = await db.actualizar('cuentas', cuenta.id, {
      saldo_inicial: redondear(Number(cuenta.saldo_inicial) + diferencia),
    })
    set({ cuentas: get().cuentas.map((c) => (c.id === guardada.id ? guardada : c)) })
    await get().cargarSaldos()
  },

  /** Pases que tocan una cuenta (para su detalle). */
  async consultarTransferencias(cuentaId) {
    const [salen, entran] = await Promise.all([
      db.listar('transferencias', { eq: { origen_id: cuentaId }, orden: 'fecha', asc: false }),
      db.listar('transferencias', { eq: { destino_id: cuentaId }, orden: 'fecha', asc: false }),
    ])
    return [...salen, ...entran].sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
  },

  async guardarTransferencia(datos) {
    if (datos.tipo === 'pago_tarjeta' && datos.fecha > hoy()) {
      throw new Error('Esa fecha todavía no llegó. Anotá el pago el día que lo hagan.')
    }
    const fila = {
      tipo: datos.tipo ?? 'transferencia',
      fecha: datos.fecha,
      origen_id: datos.origen_id,
      destino_id: datos.destino_id,
      monto: datos.monto,
      monto_destino: datos.monto_destino ?? datos.monto,
      resumen: datos.resumen ?? null,
      nota: datos.nota?.trim() || null,
    }
    const guardada = await db.insertar('transferencias', fila)
    await get().cargarSaldos()
    return guardada
  },

  async borrarTransferencia(id) {
    await db.borrar('transferencias', id)
    await get().cargarSaldos()
  },

  /**
   * Dónde quedó la plata de los camiones. No es un gasto ni un ingreso (eso
   * ya lo trae Mis Cargas): solo mueve el saldo de una cuenta.
   *   sentido: 'entro' (les pagaron un flete) o 'salio' (pagaron algo del camión)
   *   medio:   'cuenta' (transferencia, depósito o efectivo) o 'cheque'
   *   cuenta_id: la cuenta donde entró o de la que salió (en un cheque propio,
   *              la cuenta del cheque; en uno que les dieron, ninguna todavía)
   *   cheque: { numero, banco, fecha_pago, contraparte } si es con cheque
   */
  async anotarPlataCamiones({ sentido, medio, cuenta_id, monto, fecha, nota, cheque, mes }) {
    if (!(monto > 0)) throw new Error('Escribí el monto.')
    const mes_camiones = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes ?? '') ? mes : String(fecha).slice(0, 7)
    if (medio === 'cheque') {
      if (!cheque?.fecha_pago) throw new Error(sentido === 'entro' ? 'Poné la fecha de cobro del cheque.' : 'Poné para qué fecha es el cheque.')
      if (sentido === 'salio' && !cuenta_id) throw new Error('Elegí de qué cuenta es el cheque.')
      const guardado = await db.insertar('cheques', {
        tipo: sentido === 'entro' ? 'recibido' : 'emitido',
        de_camiones: true,
        mes_camiones,
        cuenta_id: sentido === 'entro' ? null : cuenta_id,
        banco: cheque.banco?.trim() || null,
        numero: cheque.numero?.trim() || null,
        monto,
        fecha_emision: fecha,
        fecha_pago: cheque.fecha_pago,
        contraparte: cheque.contraparte?.trim() || null,
        nota: nota?.trim() || null,
      })
      set({ cheques: ordenarCheques([...get().cheques, guardado]) })
      await get().cargarSaldos()
      return guardado
    }
    if (!cuenta_id) throw new Error(sentido === 'entro' ? 'Elegí a qué cuenta entró.' : 'Elegí de qué cuenta salió.')
    if (fecha > hoy()) throw new Error('Esa fecha todavía no llegó. Anotalo el día que se mueva la plata.')
    const guardada = await db.insertar('transferencias', {
      tipo: sentido === 'entro' ? 'cobro_camiones' : 'pago_camiones',
      fecha,
      origen_id: sentido === 'entro' ? null : cuenta_id,
      destino_id: sentido === 'entro' ? cuenta_id : null,
      monto,
      monto_destino: monto,
      mes_camiones,
      nota: nota?.trim() || null,
    })
    await get().cargarSaldos()
    return guardada
  },

  /** Corregir lo anotado de la plata de los camiones (una transferencia o efectivo). */
  async editarPlataCamiones(pase, { cuenta_id, monto, fecha, nota, mes }) {
    if (!(monto > 0)) throw new Error('Escribí el monto.')
    if (!cuenta_id) throw new Error(pase.tipo === 'cobro_camiones' ? 'Elegí a qué cuenta entró.' : 'Elegí de qué cuenta salió.')
    if (fecha > hoy()) throw new Error('Esa fecha todavía no llegó. Anotalo el día que se mueva la plata.')
    const entra = pase.tipo === 'cobro_camiones'
    const guardada = await db.actualizar('transferencias', pase.id, {
      fecha,
      origen_id: entra ? null : cuenta_id,
      destino_id: entra ? cuenta_id : null,
      monto,
      monto_destino: monto,
      mes_camiones: /^\d{4}-(0[1-9]|1[0-2])$/.test(mes ?? '') ? mes : String(fecha).slice(0, 7),
      nota: nota?.trim() || null,
    })
    await get().cargarSaldos()
    return guardada
  },

  /** Lo anotado de la plata de los camiones, y lo que dejaron según Mis Cargas. */
  async consultarPlataCamiones() {
    const [entran, salen, movs] = await Promise.all([
      db.listar('transferencias', { eq: { tipo: 'cobro_camiones' }, orden: 'fecha', asc: false }),
      db.listar('transferencias', { eq: { tipo: 'pago_camiones' }, orden: 'fecha', asc: false }),
      db.listar('movimientos', { eq: { area: 'camiones', origen: 'mis_cargas' }, orden: 'fecha', asc: false }),
    ])
    return { pases: [...entran, ...salen].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)), movs }
  },

  /**
   * Pagar el resumen de una tarjeta. El pago no es un gasto (los gastos ya
   * se cargaron compra por compra): es plata que pasa de una cuenta a la
   * tarjeta. Si pagan menos que el total, el resto queda como deuda para el
   * resumen siguiente. Los intereses, impuestos y cargos que trajo el
   * resumen sí son un gasto nuevo, y se cargan acá.
   */
  async pagarTarjeta(tarjeta, { resumen, fecha, monto, origen_id, cargos }) {
    let cargosCargados = null
    if (cargos?.monto > 0) {
      cargosCargados = await db.insertar('movimientos', get().conPerfil({
        tipo: 'gasto',
        area: cargos.area,
        categoria_id: cargos.categoria_id,
        monto: cargos.monto,
        fecha: vencimientoDeResumen(resumen, tarjeta),
        fecha_compra: fecha,
        nota: `Intereses y cargos · ${tarjeta.nombre}`,
        cuenta_id: tarjeta.id,
        resumen,
      }))
    }
    if (monto > 0) {
      try {
        await db.insertar('transferencias', {
          tipo: 'pago_tarjeta', fecha, origen_id, destino_id: tarjeta.id, monto, monto_destino: monto, resumen,
        })
      } catch (e) {
        // Que no queden los intereses cargados sin el pago: se vuelve a intentar todo junto.
        if (cargosCargados) await db.borrar('movimientos', cargosCargados.id).catch(() => {})
        throw e
      }
    }
    await Promise.all([get().cargarMovimientos(), get().cargarSaldos()])
  },

  // -------------------------------------------------------------------------
  // Cheques
  // -------------------------------------------------------------------------
  async cargarCheques() {
    set({ cheques: await db.listar('cheques', { orden: 'fecha_pago' }) })
  },

  /** El monto del cheque es la suma de sus movimientos (por si se corrigió uno). */
  async ajustarMontoCheque(chequeId) {
    const movs = await db.listar('movimientos', { eq: { cheque_id: chequeId } })
    const total = redondear(movs.reduce((t, m) => t + Number(m.monto), 0))
    if (!(total > 0)) return
    const guardado = await db.actualizar('cheques', chequeId, { monto: total })
    set({ cheques: get().cheques.map((q) => (q.id === chequeId ? guardado : q)) })
  },

  async guardarCheque(cheque, cambios) {
    const fila = {
      numero: cambios.numero?.trim() || null,
      banco: cambios.banco?.trim() || null,
      contraparte: cambios.contraparte?.trim() || null,
      fecha_pago: cambios.fecha_pago,
    }
    // Uno de los camiones no tiene gasto ni ingreso atado: el monto y el mes se cambian acá.
    if (cheque.de_camiones) {
      if (cambios.monto !== undefined) {
        if (!(cambios.monto > 0)) throw new Error('Escribí el monto.')
        fila.monto = cambios.monto
      }
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(cambios.mes_camiones ?? '')) fila.mes_camiones = cambios.mes_camiones
    }
    const guardado = await db.actualizar('cheques', cheque.id, fila)
    // Mientras no se cobró, el gasto o el ingreso sigue a la fecha del cheque.
    if (guardado.estado === 'pendiente' && guardado.fecha_pago !== cheque.fecha_pago) {
      await db.actualizarDonde('movimientos', { cheque_id: cheque.id }, { fecha: guardado.fecha_pago })
    }
    set({ cheques: ordenarCheques(get().cheques.map((q) => (q.id === guardado.id ? guardado : q))) })
    await get().despuesDeCambiarMovimientos()
  },

  /**
   * Emitido: se debitó de la cuenta. Recibido: se depositó en una cuenta o
   * se cobró en efectivo (`cuenta_id` dice dónde entró). El movimiento pasa
   * al día en que de verdad se movió la plata.
   */
  async cobrarCheque(cheque, { fecha, cuenta_id }) {
    // Con una fecha que todavía no llegó, el saldo bajaría hoy sin nada que lo explique.
    if (fecha > hoy()) {
      throw new Error(cheque.tipo === 'emitido'
        ? 'Todavía no llegó esa fecha. Marcalo como debitado cuando el banco lo debite.'
        : 'Todavía no llegó esa fecha. Marcalo cuando lo cobren o lo depositen.')
    }
    const cambios = { estado: 'cobrado', fecha_estado: fecha }
    const enMovs = { fecha }
    if (cheque.tipo === 'recibido') {
      cambios.cuenta_id = cuenta_id ?? null
      enMovs.cuenta_id = cuenta_id ?? null
    }
    const guardado = await db.actualizar('cheques', cheque.id, cambios)
    try {
      await db.actualizarDonde('movimientos', { cheque_id: cheque.id }, enMovs)
    } catch (e) {
      // El cheque y su gasto o ingreso cambian juntos o no cambia ninguno.
      await db.actualizar('cheques', cheque.id, estadoDeCheque(cheque)).catch(() => {})
      throw e
    }
    set({ cheques: get().cheques.map((q) => (q.id === guardado.id ? guardado : q)) })
    await get().despuesDeCambiarMovimientos()
  },

  /** Deshacer un "cobrado" marcado por error. */
  async reabrirCheque(cheque) {
    const cambios = { estado: 'pendiente', fecha_estado: null }
    const enMovs = { fecha: cheque.fecha_pago }
    if (cheque.tipo === 'recibido') {
      cambios.cuenta_id = null
      enMovs.cuenta_id = null
    }
    const guardado = await db.actualizar('cheques', cheque.id, cambios)
    try {
      await db.actualizarDonde('movimientos', { cheque_id: cheque.id }, enMovs)
    } catch (e) {
      // El cheque y su gasto o ingreso cambian juntos o no cambia ninguno.
      await db.actualizar('cheques', cheque.id, estadoDeCheque(cheque)).catch(() => {})
      throw e
    }
    set({ cheques: get().cheques.map((q) => (q.id === guardado.id ? guardado : q)) })
    await get().despuesDeCambiarMovimientos()
  },

  /**
   * 'anulado' o 'rechazado': el gasto o el ingreso no ocurrió, así que se
   * borra y queda solo el cheque como constancia.
   * 'endosado' (recibido que se entregó a un tercero): el ingreso queda.
   */
  async cerrarCheque(cheque, estado, fecha = hoy()) {
    // Primero el cheque: si falla, no se borró nada. Si después falla el
    // borrado, el cheque vuelve a como estaba.
    const guardado = await db.actualizar('cheques', cheque.id, { estado, fecha_estado: fecha })
    if (estado !== 'endosado') {
      try {
        await db.borrarDonde('movimientos', { cheque_id: cheque.id })
      } catch (e) {
        await db.actualizar('cheques', cheque.id, estadoDeCheque(cheque)).catch(() => {})
        throw e
      }
    }
    set({ cheques: get().cheques.map((q) => (q.id === guardado.id ? guardado : q)) })
    await get().despuesDeCambiarMovimientos()
  },

  async borrarCheque(id) {
    await db.borrar('cheques', id)
    set({ cheques: get().cheques.filter((q) => q.id !== id) })
    await get().despuesDeCambiarMovimientos()
  },

  async cargarMonotributo() {
    const { configuracion, categorias } = get()
    if (!configuracion?.monotributo_activo) {
      set({ monotributo: null })
      return
    }
    try {
      const hoyIso = hoy()
      const { desde, hasta } = rangoMonotributo(hoyIso)
      const movs = await db.listar('movimientos', { eq: { tipo: 'ingreso' }, gte: { fecha: desde }, lte: { fecha: hasta } })
      set({ monotributo: controlMonotributo(movs, categorias, get().configuracion, hoyIso) })
    } catch {
      set({ monotributo: null })
    }
  },

  // -------------------------------------------------------------------------
  // Mis Cargas
  // -------------------------------------------------------------------------
  async cargarEstadoMisCargas() {
    try {
      const filas = await db.rpc('estado_mis_cargas')
      set({ misCargas: filas?.[0] ?? { conectado: false } })
    } catch {
      set({ misCargas: { conectado: false } })
    }
  },

  async conectarMisCargas(url, token) {
    await db.rpc('guardar_conexion_mis_cargas', { p_url: url, p_token: token })
    await get().cargarEstadoMisCargas()
  },

  /** Trae el ingreso limpio de los últimos `meses` meses (incluye el actual). */
  async sincronizarMisCargas({ meses = 3, silencioso = false } = {}) {
    if (get().sincronizando) return
    set({ sincronizando: true })
    try {
      const hasta = mesActual()
      const desde = sumarMeses(hasta, -(meses - 1))
      const r = await db.funcion('sincronizar-mis-cargas', { desde, hasta })
      await Promise.all([get().cargarMovimientos(), get().cargarSaldos(), FUNCIONES.porCobrar ? get().cargarPorCobrar() : null])
      if (!silencioso) get().avisar(`Listo: se actualizó lo de Mis Cargas (${r?.detalle ?? 'sin cambios'}).`)
    } catch (e) {
      if (!silencioso) get().avisar(e.message, 'error')
    } finally {
      set({ sincronizando: false })
      await get().cargarEstadoMisCargas()
    }
  },

  async sincronizarSiHaceFalta() {
    const mc = get().misCargas
    if (!mc?.conectado) return
    const ultima = mc.ultima_sync ? new Date(mc.ultima_sync).getTime() : 0
    if (Date.now() - ultima > SYNC_AUTOMATICA_MS) {
      await get().sincronizarMisCargas({ meses: 6, silencioso: true })
    }
  },

  // -------------------------------------------------------------------------
  // Plata por cobrar
  // -------------------------------------------------------------------------
  async cargarPorCobrar() {
    set({ porCobrar: await db.listar('por_cobrar', { eq: { cobrado_el: null }, orden: 'created_at' }) })
  },

  async guardarPorCobrar(datos, id = null) {
    const fila = {
      area: datos.area,
      quien: datos.quien.trim(),
      detalle: datos.detalle?.trim() || null,
      monto: datos.monto,
      fecha_estimada: datos.fecha_estimada || null,
    }
    const guardado = id ? await db.actualizar('por_cobrar', id, fila) : await db.insertar('por_cobrar', fila)
    set({ porCobrar: [...get().porCobrar.filter((p) => p.id !== guardado.id), guardado] })
  },

  async borrarPorCobrar(id) {
    await db.borrar('por_cobrar', id)
    set({ porCobrar: get().porCobrar.filter((p) => p.id !== id) })
  },

  /** Cobrar: carga el ingreso y saca la deuda de la lista. */
  async cobrar(item, { fecha, monto, categoria_id }) {
    const mov = await db.insertar('movimientos', {
      tipo: 'ingreso', area: item.area, categoria_id, monto, fecha,
      nota: item.detalle ? `${item.quien} · ${item.detalle}` : item.quien,
    })
    await db.actualizar('por_cobrar', item.id, { cobrado_el: fecha, movimiento_id: mov.id })
    set({ porCobrar: get().porCobrar.filter((p) => p.id !== item.id) })
    await get().despuesDeCambiarMovimientos(fecha)
  },

  // -------------------------------------------------------------------------
  // Comprobantes (fotos o PDF de un movimiento)
  // -------------------------------------------------------------------------
  async cargarConteoComprobantes(ids) {
    if (!ids.length) return set({ comprobantes: {} })
    try {
      const filas = []
      // De a 100 ids, para no armar una URL gigante.
      for (let i = 0; i < ids.length; i += 100) {
        filas.push(...await db.listar('comprobantes', { en: { movimiento_id: ids.slice(i, i + 100) } }))
      }
      const conteo = {}
      for (const c of filas) conteo[c.movimiento_id] = (conteo[c.movimiento_id] ?? 0) + 1
      set({ comprobantes: conteo })
    } catch {
      set({ comprobantes: {} })
    }
  },

  async comprobantesDe(ids) {
    const filas = []
    for (let i = 0; i < ids.length; i += 100) {
      filas.push(...await db.listar('comprobantes', { en: { movimiento_id: ids.slice(i, i + 100) } }))
    }
    return filas
  },

  bajarArchivo(ruta) {
    return db.bajarArchivo(ruta)
  },

  // Avisos al celular: el navegador da la suscripción (lib/avisos.js) y acá
  // se guarda o se borra en push_suscripciones.
  async activarAvisos() {
    const sub = await pedirSuscripcion()
    const previas = await db.listar('push_suscripciones', { eq: { endpoint: sub.endpoint } })
    if (!previas.length) await db.insertar('push_suscripciones', sub)
  },

  async desactivarAvisos() {
    const sub = await suscripcionActual(db.demo)
    if (!sub) return
    const previas = await db.listar('push_suscripciones', { eq: { endpoint: sub.endpoint } })
    for (const p of previas) await db.borrar('push_suscripciones', p.id)
    await sub.unsubscribe()
  },

  async listarComprobantes(movimientoId) {
    return db.listar('comprobantes', { eq: { movimiento_id: movimientoId }, orden: 'created_at' })
  },

  async subirComprobantes(movimientoId, archivos) {
    const hogar = get().hogar?.id
    for (const archivo of archivos) {
      if (archivo.size > TAMANO_MAXIMO) throw new Error(`"${archivo.name}" pesa más de 10 MB.`)
      const { blob, tipo, extension } = await prepararArchivo(archivo)
      const ruta = `${hogar}/${movimientoId}/${crypto.randomUUID()}.${extension}`
      await db.subirArchivo(ruta, blob, tipo)
      try {
        await db.insertar('comprobantes', { movimiento_id: movimientoId, ruta, tipo, tamano: blob.size })
      } catch (e) {
        // Que no quede un archivo huérfano en Storage.
        await db.borrarArchivos([ruta]).catch(() => {})
        throw e
      }
    }
    const conteo = { ...get().comprobantes }
    conteo[movimientoId] = (conteo[movimientoId] ?? 0) + archivos.length
    set({ comprobantes: conteo })
  },

  async borrarComprobante(c) {
    await db.borrar('comprobantes', c.id)
    await db.borrarArchivos([c.ruta]).catch(() => {})
    const conteo = { ...get().comprobantes }
    conteo[c.movimiento_id] = Math.max(0, (conteo[c.movimiento_id] ?? 1) - 1)
    set({ comprobantes: conteo })
  },

  urlComprobante(ruta) {
    return db.urlArchivo(ruta)
  },

  // -------------------------------------------------------------------------
  // Inflación
  // -------------------------------------------------------------------------
  async cargarIpc() {
    const ipc = await traerIpc()
    if (ipc) set({ inflacion: completarIpc(ipc, mesActual()) })
  },

  // -------------------------------------------------------------------------
  // Avisos cortos al pie ("Gasto guardado")
  // -------------------------------------------------------------------------
  avisar(texto, tipo = 'ok') {
    clearTimeout(avisoTimer)
    set({ aviso: { texto, tipo } })
    avisoTimer = setTimeout(() => set({ aviso: null }), tipo === 'error' ? 6000 : 3000)
  },
}))

function ordenarCheques(lista) {
  return [...lista].sort((a, b) => (a.fecha_pago < b.fecha_pago ? -1 : a.fecha_pago > b.fecha_pago ? 1 : 0))
}

function ordenarFijos(lista) {
  return [...lista].sort((a, b) => (a.proximo_vencimiento < b.proximo_vencimiento ? -1 : 1))
}

// Selectores de uso común
export const nombreMiembro = (miembros, userId) =>
  miembros.find((m) => m.user_id === userId)?.nombre ?? null

/** Quién cargó un movimiento: el nombre que eligió al entrar o, si no hay, el de la cuenta. */
export const quienCargo = (mov, miembros, perfiles) =>
  perfiles.find((p) => p.id === mov.perfil_id)?.nombre ?? nombreMiembro(miembros, mov.creado_por)

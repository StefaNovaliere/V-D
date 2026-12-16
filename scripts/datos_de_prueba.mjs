// Arma supabase/pruebas/cargar_datos_de_prueba.sql: seis meses de datos
// inventados (julio a hoy) para probar la app con una cuenta real.
//
//   node scripts/datos_de_prueba.mjs
//
// Usa las mismas cuentas que la app (resúmenes, cuotas), así lo que se carga
// es igual a lo que cargaría alguien tocando los botones. Todo lo que crea
// tiene un id que empieza con da7a0000: borrar_datos_de_prueba.sql borra eso
// y nada más.

import { writeFileSync } from 'node:fs'
import { planDeCuotas, resumenDe, vencimientoDeResumen } from '../src/lib/cuentas.js'
import { armarFecha, diasDelMes, hoy, mesDe, sumarMeses } from '../src/lib/fechas.js'

const HOY = hoy()
const MES = mesDe(HOY)
const MESES = Array.from({ length: 6 }, (_, i) => sumarMeses(MES, i - 5))
const INICIO = `${MESES[0]}-01`

// Azar con semilla: cada vez que se arma, sale lo mismo.
let semilla = 20261216
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648)
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1))
const redondo = (a, b, paso = 1000) => Math.round(entre(a, b) / paso) * paso
const uno = (lista) => lista[Math.floor(azar() * lista.length)]

let n = 0
const id = () => {
  n++
  const h = n.toString(16).padStart(12, '0')
  const r = Math.floor(azar() * 0xffff).toString(16).padStart(4, '0')
  return `da7a0000-${r}-4000-8000-${h}`
}

const fecha = (mes, dia) => armarFecha(...mes.split('-').map(Number), Math.min(dia, diasDelMes(...mes.split('-').map(Number))))
const yaPaso = (f) => f <= HOY

// --- SQL ---------------------------------------------------------------------
const raw = (sql) => ({ sql })
const cat = (area, tipo, clave) => raw(`pg_temp.cat('${area}','${tipo}','${clave}')`)
const HOGAR = raw('(SELECT hogar FROM _ctx)')
const USUARIO = raw('(SELECT usuario FROM _ctx)')
const EFECTIVO = raw('(SELECT efectivo FROM _ctx)')
const perfil = () => raw(`pg_temp.perfil(${entre(0, 1)})`)
const lit = (v) => {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'object' && 'sql' in v) return v.sql
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
  return `'${String(v).replace(/'/g, "''")}'`
}
const filas = { cuentas: [], personas: [], gastos_fijos: [], cheques: [], movimientos: [], transferencias: [], por_cobrar: [] }
const insertar = (tabla, fila) => {
  const limpia = Object.fromEntries(Object.entries({ id: fila.id ?? id(), household_id: HOGAR, ...fila }).filter(([, v]) => v !== undefined))
  filas[tabla].push(limpia)
  return limpia
}
const sqlDe = (tabla) => {
  const lista = filas[tabla]
  if (!lista.length) return ''
  const cols = [...new Set(lista.flatMap(Object.keys))]
  const valores = lista.map((f) => `  (${cols.map((c) => lit(f[c])).join(', ')})`).join(',\n')
  return `INSERT INTO public.${tabla} (${cols.join(', ')}) VALUES\n${valores};\n`
}

// --- Cuentas -----------------------------------------------------------------
const cuenta = (o) => insertar('cuentas', { banco: null, clase: null, moneda: 'ARS', saldo_inicial: 0, fecha_inicial: INICIO, activa: true, ...o })
const galicia = cuenta({ tipo: 'banco', nombre: 'Galicia', banco: 'Banco Galicia', clase: 'cuenta_corriente', saldo_inicial: 3200000, descubierto: 800000, orden: 1 })
const santander = cuenta({ tipo: 'banco', nombre: 'Santander', banco: 'Banco Santander', clase: 'caja_ahorro', saldo_inicial: 1500000, orden: 2 })
const dolares = cuenta({ tipo: 'efectivo', nombre: 'Dólares', moneda: 'USD', saldo_inicial: 2500, orden: 3 })
const visa = cuenta({ tipo: 'tarjeta', nombre: 'Visa Galicia', banco: 'Banco Galicia', limite: 5000000, dia_cierre: 25, dia_vencimiento: 8, cuenta_pago_id: galicia.id, orden: 4 })
const master = cuenta({ tipo: 'tarjeta', nombre: 'Mastercard Santander', banco: 'Banco Santander', limite: 3000000, dia_cierre: 20, dia_vencimiento: 3, cuenta_pago_id: santander.id, orden: 5 })
const naranja = cuenta({ tipo: 'tarjeta', nombre: 'Naranja Clásica', banco: 'Naranja', limite: 1800000, dia_cierre: 28, dia_vencimiento: 10, cuenta_pago_id: galicia.id, orden: 6 })
const tarjetas = [visa, master, naranja]
const NOMBRES = filas.cuentas.map((c) => c.nombre)

// --- Movimientos -------------------------------------------------------------
const base = { origen: 'manual', moneda: 'ARS', creado_por: USUARIO }
function mov(o) {
  const c = o.categoria
  return insertar('movimientos', {
    ...base, tipo: c.tipo, area: c.area, categoria_id: cat(c.area, c.tipo, c.clave),
    concepto_deducible_id: raw(`pg_temp.ded(${cat(c.area, c.tipo, c.clave).sql})`),
    perfil_id: perfil(), ...o, categoria: undefined,
  })
}
const C = (area, tipo, clave) => ({ area, tipo, clave })
const G = (area, clave) => C(area, 'gasto', clave)

/** Una compra con tarjeta: una fila por cuota, en el resumen que le toca. */
function conTarjeta(tarjeta, { categoria, monto, dia, mes, cuotas = 1, nota, planZ = false }) {
  const compra = fecha(mes, dia)
  if (!yaPaso(compra)) return
  const compraId = cuotas > 1 ? id() : null
  for (const c of planDeCuotas({ monto, cuotas, primerResumen: resumenDe(compra, tarjeta), tarjeta })) {
    mov({
      categoria, monto: c.monto, fecha: c.fecha, fecha_compra: compra, cuenta_id: tarjeta.id, resumen: c.resumen,
      compra_id: compraId, cuota_numero: cuotas > 1 ? c.numero : null, cuotas_total: cuotas > 1 ? c.total : null,
      nota: planZ ? `${nota ? `${nota} ` : ''}(Plan Z)`.trim() : nota ?? null,
    })
  }
}

const CLIENTES = ['Sucesión Ramírez', 'Divorcio Pérez', 'Laboral Gómez', 'Desalojo Ferreyra', 'Daños Molina', 'Contrato Bertolotti', 'Alimentos Suárez', 'Despido Acosta', 'Usucapión Díaz', 'Sociedad Benítez']

// --- Personas y gastos fijos ---------------------------------------------------
const graciela = insertar('personas', { area: 'estudio', nombre: 'Graciela', rol: 'Secretaria', sueldo_mensual: 700000, fecha_alta: '2024-03-01', activa: true })
const rosa = insertar('personas', { area: 'casa', nombre: 'Rosa', rol: 'Niñera', sueldo_mensual: 550000, fecha_alta: '2023-08-01', activa: true })

const fijo = (o) => insertar('gastos_fijos', { tipo: 'gasto', frecuencia: 'mensual', es_impositivo: false, activo: true, automatico: false, cuenta_id: null, reparto: null, detalle: null, patente: null, persona_id: null, ...o })
const FIJOS = [
  { f: fijo({ area: 'estudio', categoria_id: cat('estudio', 'gasto', 'sueldo'), concepto: 'Sueldo secretaria', detalle: 'Graciela', persona_id: graciela.id, monto: 700000, dia_del_mes: 5, cuenta_id: galicia.id }), cat: G('estudio', 'sueldo'), dia: 5, monto: (i) => (i < 3 ? 650000 : 700000), persona: graciela },
  { f: fijo({ area: 'casa', categoria_id: cat('casa', 'gasto', 'sueldo'), concepto: 'Sueldo niñera', detalle: 'Rosa', persona_id: rosa.id, monto: 550000, dia_del_mes: 1, cuenta_id: EFECTIVO }), cat: G('casa', 'sueldo'), dia: 1, monto: (i) => (i < 3 ? 520000 : 550000), persona: rosa },
  // Diciembre sin pagar: tiene que aparecer vencido.
  { f: fijo({ area: 'casa', categoria_id: cat('casa', 'gasto', 'aportes_cp'), concepto: 'Aportes casas particulares', detalle: 'Rosa', monto: 41000, dia_del_mes: 10, es_impositivo: true, cuenta_id: galicia.id }), cat: G('casa', 'aportes_cp'), dia: 10, monto: () => 41000, sinPagarEn: MES },
  { f: fijo({ area: 'estudio', categoria_id: cat('estudio', 'gasto', 'monotributo'), concepto: 'Monotributo', detalle: 'Categoría H', monto: 175000, dia_del_mes: 20, es_impositivo: true, cuenta_id: galicia.id }), cat: G('estudio', 'monotributo'), dia: 20, monto: (i) => (i < 2 ? 160000 : 175000) },
  { f: fijo({ area: 'estudio', categoria_id: cat('estudio', 'gasto', 'alquiler'), concepto: 'Alquiler oficina', monto: 480000, dia_del_mes: 5, cuenta_id: galicia.id }), cat: G('estudio', 'alquiler'), dia: 5, monto: (i) => (i < 3 ? 450000 : 480000) },
  { f: fijo({ area: 'casa', categoria_id: cat('casa', 'gasto', 'prepaga'), concepto: 'Prepaga', detalle: 'Familia', monto: 340000, dia_del_mes: 3, automatico: true, cuenta_id: visa.id }), cat: G('casa', 'prepaga'), dia: 3, monto: (i) => 310000 + i * 6000, tarjeta: visa },
  { f: fijo({ area: 'casa', categoria_id: cat('casa', 'gasto', 'colegio'), concepto: 'Colegio', monto: 395000, dia_del_mes: 10, cuenta_id: galicia.id }), cat: G('casa', 'colegio'), dia: 10, monto: () => 395000 },
  {
    f: fijo({
      area: 'casa', categoria_id: cat('casa', 'gasto', 'internet'), concepto: 'Internet (Starlink)', monto: 68000, dia_del_mes: 12, automatico: true, cuenta_id: galicia.id,
      reparto: raw(`jsonb_build_array(jsonb_build_object('area','casa','categoria_id',${cat('casa', 'gasto', 'internet').sql},'pct',50), jsonb_build_object('area','estudio','categoria_id',${cat('estudio', 'gasto', 'internet').sql},'pct',50))`),
    }),
    cat: G('casa', 'internet'), dia: 12, monto: () => 68000, repartoCon: G('estudio', 'internet'),
  },
]
for (const x of FIJOS) {
  let proximo = null
  MESES.forEach((m, i) => {
    const vence = fecha(m, x.dia)
    if (!yaPaso(vence) || x.sinPagarEn === m) { proximo ??= vence; return }
    const monto = x.monto(i)
    const comun = { origen: 'fijo', gasto_fijo_id: x.f.id, periodo: vence, nota: x.f.concepto, persona_id: x.persona?.id ?? null }
    if (x.tarjeta) {
      const r = resumenDe(vence, x.tarjeta)
      mov({ ...comun, categoria: x.cat, monto, fecha: vencimientoDeResumen(r, x.tarjeta), fecha_compra: vence, cuenta_id: x.tarjeta.id, resumen: r })
    } else if (x.repartoCon) {
      const grupo = id()
      mov({ ...comun, categoria: x.cat, monto: monto / 2, fecha: vence, cuenta_id: x.f.cuenta_id, grupo_id: grupo })
      mov({ ...comun, categoria: x.repartoCon, monto: monto / 2, fecha: vence, cuenta_id: x.f.cuenta_id, grupo_id: grupo })
    } else {
      mov({ ...comun, categoria: x.cat, monto, fecha: vence, cuenta_id: x.f.cuenta_id })
    }
  })
  x.f.proximo_vencimiento = proximo ?? fecha(sumarMeses(MES, 1), x.dia)
}
// Un fijo anual que todavía no llegó, y uno que ya no usan.
fijo({ area: 'casa', categoria_id: cat('casa', 'gasto', 'seguro'), concepto: 'Seguro del auto', detalle: 'póliza anual', monto: 620000, frecuencia: 'anual', proximo_vencimiento: fecha(sumarMeses(MES, 2), 15), cuenta_id: visa.id })
fijo({ area: 'estudio', categoria_id: cat('estudio', 'gasto', 'limpieza'), concepto: 'Limpieza oficina', monto: 90000, activo: false, proximo_vencimiento: fecha(MESES[2], 28), cuenta_id: EFECTIVO })

// Aguinaldo de la secretaria ya pagado; el de la niñera queda por pagar.
if (yaPaso(fecha(MES, 15))) mov({ categoria: G('estudio', 'aguinaldo'), monto: 350000, fecha: fecha(MES, 15), cuenta_id: galicia.id, persona_id: graciela.id, nota: 'Aguinaldo segundo semestre' })

// --- Mes por mes ---------------------------------------------------------------
const cheques = (o) => insertar('cheques', { cuenta_id: null, banco: null, numero: null, contraparte: null, estado: 'pendiente', fecha_estado: null, nota: null, de_camiones: false, mes_camiones: null, creado_por: USUARIO, ...o })
const pase = (o) => insertar('transferencias', { tipo: 'transferencia', resumen: null, nota: null, creado_por: USUARIO, ...o })

MESES.forEach((m, i) => {
  // Estudio: honorarios, en el banco, en efectivo o en dólares.
  for (let k = 0, total = entre(3, 5); k < total; k++) {
    const f = fecha(m, entre(1, 28))
    if (!yaPaso(f)) continue
    const cliente = uno(CLIENTES)
    const como = azar()
    if (como < 0.15) {
      const usd = redondo(300, 1500, 50); const cot = 1400 + i * 25
      mov({ categoria: C('estudio', 'ingreso', 'honorarios'), monto: usd * cot, moneda: 'USD', monto_original: usd, cotizacion: cot, fecha: f, cuenta_id: dolares.id, nota: cliente })
    } else {
      mov({ categoria: C('estudio', 'ingreso', 'honorarios'), monto: redondo(350000, 2400000, 10000), fecha: f, cuenta_id: como < 0.35 ? EFECTIVO : uno([galicia.id, galicia.id, santander.id]), nota: cliente })
    }
  }
  if (i === 2 && yaPaso(fecha(m, 18))) mov({ categoria: C('estudio', 'ingreso', 'otros'), monto: 120000, fecha: fecha(m, 18), cuenta_id: galicia.id, nota: 'Reintegro de gastos judiciales' })

  // Estudio: gastos sueltos.
  const g = (categoria, monto, dia, cuenta_id, nota = null) => { const f = fecha(m, dia); if (yaPaso(f)) mov({ categoria, monto, fecha: f, cuenta_id, nota }) }
  g(G('estudio', 'insumos'), redondo(25000, 90000), entre(2, 26), EFECTIVO, uno(['Resmas y toner', 'Carpetas', 'Sellos']))
  g(G('estudio', 'luz'), redondo(45000, 80000), 14, galicia.id)
  g(G('estudio', 'servicios'), redondo(20000, 40000), 16, galicia.id, 'Expensas oficina')
  if (i < 3) g(G('estudio', 'limpieza'), 90000, 28, EFECTIVO, 'Limpieza oficina')
  if (i === 0) g(G('estudio', 'matricula'), 180000, 10, galicia.id, 'Colegio de Abogados, anual')
  conTarjeta(master, { categoria: G('estudio', 'combustible'), monto: redondo(40000, 110000), dia: entre(3, 27), mes: m, nota: 'Viaje a tribunales' })

  // Casa: súper, servicios, combustible, salidas y gastos hormiga.
  g(G('casa', 'supermercado'), redondo(150000, 320000), entre(1, 7), EFECTIVO)
  g(G('casa', 'supermercado'), redondo(120000, 260000), entre(15, 22), galicia.id)
  conTarjeta(visa, { categoria: G('casa', 'supermercado'), monto: redondo(180000, 350000), dia: entre(8, 14), mes: m, nota: 'Compra grande' })
  g(G('casa', 'agua_gas'), redondo(30000, 70000), 17, galicia.id)
  conTarjeta(visa, { categoria: G('casa', 'combustible'), monto: redondo(60000, 140000), dia: entre(1, 28), mes: m })
  conTarjeta(master, { categoria: G('casa', 'salidas'), monto: redondo(40000, 160000), dia: entre(5, 28), mes: m, nota: uno(['Cena', 'Cine', 'Cumpleaños', 'Fin de semana']) })
  for (let k = 0; k < 4; k++) g(G('casa', 'hormiga'), redondo(3000, 18000, 500), entre(1, 28), EFECTIVO, uno(['Kiosco', 'Panadería', 'Café', 'Estacionamiento']))
  // La luz de la casa y la del estudio llegan juntas algunos meses: se reparte 70/30.
  if (i % 2 === 0) {
    const f = fecha(m, 13)
    if (yaPaso(f)) {
      const total = redondo(90000, 150000); const grupo = id()
      mov({ categoria: G('casa', 'luz'), monto: Math.round(total * 0.7), fecha: f, cuenta_id: galicia.id, grupo_id: grupo, nota: 'Luz (factura compartida)' })
      mov({ categoria: G('estudio', 'luz'), monto: total - Math.round(total * 0.7), fecha: f, cuenta_id: galicia.id, grupo_id: grupo, nota: 'Luz (factura compartida)' })
    }
  } else g(G('casa', 'luz'), redondo(55000, 95000), 13, galicia.id)

  // Pases: extracción y ahorro.
  const fp = fecha(m, 6)
  if (yaPaso(fp)) pase({ fecha: fp, origen_id: galicia.id, destino_id: EFECTIVO, monto: 400000, monto_destino: 400000, nota: 'Extracción' })
  const fa = fecha(m, 26)
  if (yaPaso(fa)) pase({ fecha: fa, origen_id: galicia.id, destino_id: santander.id, monto: 500000, monto_destino: 500000, nota: 'Ahorro del mes' })
  if (i % 2 === 1 && yaPaso(fecha(m, 20))) pase({ fecha: fecha(m, 20), origen_id: santander.id, destino_id: dolares.id, monto: 300 * (1420 + i * 25), monto_destino: 300, nota: 'Compra de dólares' })
})

// Compras en cuotas: algunas ya terminaron, otras siguen el año que viene.
conTarjeta(visa, { categoria: G('casa', 'ropa'), monto: 270000, cuotas: 3, dia: 12, mes: MESES[0], nota: 'Ropa de invierno' })
conTarjeta(visa, { categoria: G('casa', 'otros'), monto: 1440000, cuotas: 12, dia: 3, mes: MESES[1], nota: 'Heladera' })
conTarjeta(master, { categoria: G('casa', 'ropa'), monto: 180000, cuotas: 6, dia: 22, mes: MESES[3], nota: 'Zapatillas' })
conTarjeta(naranja, { categoria: G('casa', 'otros'), monto: 450000, cuotas: 3, dia: 15, mes: MESES[4], nota: 'Colchón', planZ: true })
conTarjeta(naranja, { categoria: G('casa', 'ropa'), monto: 95000, dia: 6, mes: MESES[5], nota: 'Remeras' })
conTarjeta(visa, { categoria: G('estudio', 'otros'), monto: 960000, cuotas: 6, dia: 9, mes: MESES[4], nota: 'Notebook nueva' })
conTarjeta(visa, { categoria: G('casa', 'salidas'), monto: 1350000, cuotas: 3, dia: 2, mes: MESES[5], nota: 'Vacaciones: pasajes' })

// Intereses en un resumen de la Visa.
mov({ categoria: G('casa', 'cargos_tarjeta'), monto: 38500, fecha: vencimientoDeResumen(MESES[4], visa), fecha_compra: vencimientoDeResumen(MESES[4], visa), cuenta_id: visa.id, resumen: MESES[4], nota: 'Intereses y cargos · Visa Galicia' })

// Pagos de los resúmenes que ya vencieron. El último de la Visa se paga en parte.
for (const t of tarjetas) {
  const porResumen = {}
  for (const x of filas.movimientos) if (x.cuenta_id === t.id) porResumen[x.resumen] = (porResumen[x.resumen] ?? 0) + Number(x.monto)
  for (const [r, total] of Object.entries(porResumen).sort()) {
    const vence = vencimientoDeResumen(r, t)
    if (!yaPaso(vence)) continue
    const ultimo = r === Object.keys(porResumen).filter((x) => yaPaso(vencimientoDeResumen(x, t))).sort().at(-1)
    const monto = t === visa && ultimo ? Math.round(total * 0.6) : Math.round(total * 100) / 100
    pase({ tipo: 'pago_tarjeta', fecha: vence, origen_id: t.cuenta_pago_id, destino_id: t.id, monto, monto_destino: monto, resumen: r })
  }
}

// --- Cheques ---------------------------------------------------------------------
/** Un cheque con su movimiento, como lo carga la app. */
function conCheque(o, movimiento) {
  const q = cheques(o)
  const cobrado = q.estado === 'cobrado'
  if (q.estado === 'anulado' || q.estado === 'rechazado') return q
  mov({
    ...movimiento, cheque_id: q.id, fecha: cobrado ? q.fecha_estado : q.fecha_pago, fecha_compra: q.fecha_emision,
    cuenta_id: q.tipo === 'emitido' ? q.cuenta_id : (cobrado ? q.cuenta_id : null),
  })
  return q
}
const M = MESES
// Recibidos por honorarios.
conCheque({ tipo: 'recibido', banco: 'Banco Macro', numero: '88107', monto: 800000, fecha_emision: fecha(M[0], 10), fecha_pago: fecha(M[1], 10), contraparte: 'Sucesión Ramírez', estado: 'cobrado', fecha_estado: fecha(M[1], 11), cuenta_id: galicia.id },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 800000, nota: 'Sucesión Ramírez' })
conCheque({ tipo: 'recibido', banco: 'Banco Nación', numero: '55120', monto: 450000, fecha_emision: fecha(M[2], 3), fecha_pago: fecha(M[2], 25), contraparte: 'Daños Molina', estado: 'cobrado', fecha_estado: fecha(M[2], 27), cuenta_id: EFECTIVO, nota: 'Lo cambió la mamá de Laura' },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 450000, nota: 'Daños Molina' })
conCheque({ tipo: 'recibido', banco: 'Banco Credicoop', numero: '10334', monto: 300000, fecha_emision: fecha(M[3], 5), fecha_pago: fecha(M[3], 30), contraparte: 'Alimentos Suárez', estado: 'rechazado', fecha_estado: fecha(M[4], 2), nota: 'Sin fondos' },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 300000 })
conCheque({ tipo: 'recibido', banco: 'Banco Provincia', numero: '77001', monto: 520000, fecha_emision: fecha(M[4], 8), fecha_pago: fecha(M[4], 28), contraparte: 'Desalojo Ferreyra', estado: 'endosado', fecha_estado: fecha(M[4], 29), nota: 'Se lo dimos al herrero' },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 520000, nota: 'Desalojo Ferreyra' })
conCheque({ tipo: 'recibido', banco: 'Banco Galicia', numero: '20019', monto: 950000, fecha_emision: fecha(M[5], 4), fecha_pago: fecha(sumarMeses(MES, 1), 15), contraparte: 'Contrato Bertolotti' },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 950000, nota: 'Contrato Bertolotti' })
// Uno que ya se puede cobrar y no lo marcaron.
conCheque({ tipo: 'recibido', banco: 'Banco Macro', numero: '88342', monto: 380000, fecha_emision: fecha(M[4], 20), fecha_pago: fecha(M[5], 5), contraparte: 'Despido Acosta' },
  { categoria: C('estudio', 'ingreso', 'honorarios'), monto: 380000, nota: 'Despido Acosta' })
// Dados.
conCheque({ tipo: 'emitido', cuenta_id: galicia.id, numero: '00412', monto: 520000, fecha_emision: fecha(M[4], 29), fecha_pago: fecha(M[5], 9), contraparte: 'Herrería Sosa', estado: 'cobrado', fecha_estado: fecha(M[5], 9) },
  { categoria: G('casa', 'otros'), monto: 520000, nota: 'Portón nuevo' })
conCheque({ tipo: 'emitido', cuenta_id: galicia.id, numero: '00413', monto: 260000, fecha_emision: fecha(M[5], 2), fecha_pago: fecha(sumarMeses(MES, 1), 8), contraparte: 'Imprenta Lucero' },
  { categoria: G('estudio', 'insumos'), monto: 260000, nota: 'Talonarios y tarjetas' })
conCheque({ tipo: 'emitido', cuenta_id: santander.id, numero: '90021', monto: 150000, fecha_emision: fecha(M[3], 10), fecha_pago: fecha(M[3], 20), contraparte: 'Vivero Las Rosas', estado: 'anulado', fecha_estado: fecha(M[3], 12), nota: 'Se pagó en efectivo' },
  { categoria: G('casa', 'otros'), monto: 150000 })

// --- Plata de los camiones (lo que dejaron llega de Mis Cargas; acá, dónde quedó) ---
const ante = sumarMeses(MES, -1)
cheques({ tipo: 'recibido', de_camiones: true, mes_camiones: ante, banco: 'Banco Santa Fe', numero: '30215', monto: 600000, fecha_emision: fecha(ante, 18), fecha_pago: fecha(ante, 28), contraparte: 'Transportes del Sur', estado: 'cobrado', fecha_estado: fecha(ante, 28), cuenta_id: santander.id })
if (yaPaso(fecha(MES, 10))) pase({ tipo: 'cobro_camiones', fecha: fecha(MES, 10), origen_id: null, destino_id: galicia.id, monto: 800000, monto_destino: 800000, mes_camiones: MES, nota: 'Viajes de la quincena' })
cheques({ tipo: 'recibido', de_camiones: true, mes_camiones: MES, banco: 'Banco Macro', numero: '44102', monto: 650000, fecha_emision: fecha(MES, Math.min(12, Number(HOY.slice(8)))), fecha_pago: fecha(sumarMeses(MES, 1), 25), contraparte: 'Logística Norte' })
if (yaPaso(fecha(MES, 11))) pase({ tipo: 'pago_camiones', fecha: fecha(MES, 11), origen_id: galicia.id, destino_id: null, monto: 150000, monto_destino: 150000, mes_camiones: MES, nota: 'Gomería Ruta 5' })

// --- Efectivo -------------------------------------------------------------------
// El saldo del efectivo cuenta desde el día en que lo cargaron: lo de antes no
// lo mueve. Para que haya efectivo de prueba, esto se anota desde ese día.
const DESDE_EF = (dias) => raw(`(SELECT LEAST(GREATEST(fecha_inicial, DATE '${INICIO}') + ${dias}, DATE '${HOY}') FROM public.cuentas WHERE id = (SELECT efectivo FROM _ctx))`)
mov({ categoria: C('estudio', 'ingreso', 'honorarios'), monto: 1500000, fecha: DESDE_EF(0), cuenta_id: EFECTIVO, nota: 'Usucapión Díaz (anticipo, en efectivo)' })
mov({ categoria: C('estudio', 'ingreso', 'honorarios'), monto: 650000, fecha: DESDE_EF(1), cuenta_id: EFECTIVO, nota: 'Consulta Herrera (en efectivo)' })
pase({ fecha: DESDE_EF(0), origen_id: galicia.id, destino_id: EFECTIVO, monto: 500000, monto_destino: 500000, nota: 'Extracción' })
mov({ categoria: G('casa', 'supermercado'), monto: 186500, fecha: DESDE_EF(0), cuenta_id: EFECTIVO, nota: 'Verdulería y carnicería' })
mov({ categoria: G('casa', 'hormiga'), monto: 9500, fecha: DESDE_EF(1), cuenta_id: EFECTIVO, nota: 'Panadería' })
mov({ categoria: G('casa', 'salidas'), monto: 74000, fecha: DESDE_EF(1), cuenta_id: EFECTIVO, nota: 'Pizzería' })

// --- Por cobrar ------------------------------------------------------------------
insertar('por_cobrar', { area: 'estudio', quien: 'Laboral Gómez', detalle: 'Segunda cuota del acuerdo', monto: 1100000, fecha_estimada: fecha(sumarMeses(MES, 1), 10), origen: 'manual' })
insertar('por_cobrar', { area: 'estudio', quien: 'Usucapión Díaz', detalle: 'Honorarios regulados', monto: 700000, fecha_estimada: null, origen: 'manual' })

// --- Armar el archivo -------------------------------------------------------------
const sql = `-- =============================================================================
-- DATOS DE PRUEBA (inventados) para probar la app con una cuenta real.
-- Generado el ${HOY} con scripts/datos_de_prueba.mjs: ${MESES[0]} a ${MES}.
--
-- Cómo usarlo:
--   1. Cambiá el mail de la línea de abajo por el de la cuenta donde se cargan.
--   2. Pegalo entero en el SQL Editor de Supabase y tocá Run.
--   3. Al final dice "DATOS DE PRUEBA CARGADOS". Si algo falla, no queda nada a medias.
--
-- Qué NO toca: lo que ya tenían cargado, las categorías, los perfiles y lo
-- que llega de Mis Cargas (los viajes de los camiones no se inventan).
-- Usa el Efectivo que ya existe; si no hay, lo crea.
-- Para borrarlo después: supabase/pruebas/borrar_datos_de_prueba.sql
-- =============================================================================
BEGIN;

CREATE TEMP TABLE _ctx ON COMMIT DROP AS
SELECT m.household_id AS hogar, m.user_id AS usuario, NULL::uuid AS efectivo
FROM public.household_members m
JOIN auth.users u ON u.id = m.user_id
WHERE lower(u.email) = lower('PONÉ_ACÁ_EL_MAIL');
-- Tabla temporal de una fila que se borra al terminar; con RLS para que Supabase no avise.
ALTER TABLE _ctx ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE v_hogar uuid; v_repetidas text;
BEGIN
  IF (SELECT count(*) FROM _ctx) <> 1 THEN
    RAISE EXCEPTION 'No encontré un hogar para ese mail. ¿Cambiaste PONÉ_ACÁ_EL_MAIL y la cuenta ya entró a la app una vez?';
  END IF;
  SELECT hogar INTO v_hogar FROM _ctx;
  IF EXISTS (SELECT 1 FROM public.cuentas WHERE household_id = v_hogar AND id::text LIKE 'da7a0000-%') THEN
    RAISE EXCEPTION 'Los datos de prueba ya están cargados. Para cargarlos de nuevo, primero corré borrar_datos_de_prueba.sql.';
  END IF;
  SELECT string_agg(nombre, ', ') INTO v_repetidas FROM public.cuentas
  WHERE household_id = v_hogar AND nombre IN (${NOMBRES.map(lit).join(', ')});
  IF v_repetidas IS NOT NULL THEN
    RAISE EXCEPTION 'Ya tienen cuentas con estos nombres: %. Cambiales el nombre en la app y volvé a correrlo.', v_repetidas;
  END IF;
  -- El efectivo en pesos es uno solo: se usa el que haya.
  UPDATE _ctx SET efectivo = (
    SELECT id FROM public.cuentas WHERE household_id = v_hogar AND tipo = 'efectivo' AND moneda = 'ARS' ORDER BY activa DESC, created_at LIMIT 1
  ) WHERE hogar = v_hogar;
  IF (SELECT efectivo FROM _ctx) IS NULL THEN
    INSERT INTO public.cuentas (id, household_id, tipo, nombre, moneda, saldo_inicial, fecha_inicial, orden)
    VALUES ('da7a0000-0000-4000-8000-ffffffffffff', v_hogar, 'efectivo', 'Efectivo', 'ARS', 900000, '${INICIO}', 0);
    UPDATE _ctx SET efectivo = 'da7a0000-0000-4000-8000-ffffffffffff' WHERE hogar = v_hogar;
  END IF;
END $$;

-- La categoría por su clave; si la cambiaron o la borraron, "Otros" de esa área.
CREATE FUNCTION pg_temp.cat(p_area text, p_tipo text, p_clave text) RETURNS uuid LANGUAGE plpgsql STABLE AS $$
DECLARE v uuid;
BEGIN
  SELECT id INTO v FROM public.categorias WHERE household_id = (SELECT hogar FROM _ctx) AND area = p_area AND tipo = p_tipo
  ORDER BY (clave = p_clave) DESC NULLS LAST, (clave = 'otros') DESC NULLS LAST, activa DESC, orden LIMIT 1;
  IF v IS NULL THEN RAISE EXCEPTION 'No hay ninguna categoría de % (%) en %', p_tipo, p_clave, p_area; END IF;
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.ded(p_cat uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT concepto_deducible_id FROM public.categorias WHERE id = p_cat
$$;
-- Quién cargó cada cosa: uno de los perfiles del hogar, si hay.
CREATE FUNCTION pg_temp.perfil(p_n int) RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT id FROM (SELECT id, row_number() OVER (ORDER BY orden, created_at) - 1 AS i, count(*) OVER () AS total
                  FROM public.perfiles WHERE household_id = (SELECT hogar FROM _ctx)) p
  WHERE i = p_n % greatest(total, 1)
$$;

${['cuentas', 'personas', 'gastos_fijos', 'cheques', 'movimientos', 'transferencias', 'por_cobrar'].map(sqlDe).join('\n')}
SELECT 'DATOS DE PRUEBA CARGADOS: ' || ${filas.movimientos.length} || ' movimientos, ' || ${filas.transferencias.length} || ' pases, ' || ${filas.cheques.length} || ' cheques.' AS resultado;
COMMIT;
`
writeFileSync(new URL('../supabase/pruebas/cargar_datos_de_prueba.sql', import.meta.url), sql)
console.log(`${filas.movimientos.length} movimientos, ${filas.transferencias.length} pases, ${filas.cheques.length} cheques, ${filas.gastos_fijos.length} fijos`)

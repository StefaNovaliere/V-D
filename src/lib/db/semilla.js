// Datos de ejemplo del modo demostración. Los números del mes en curso son
// los del boceto aprobado (les quedó $ 1.665.000) y el mes anterior da
// $ 1.410.000, para que se vea la comparación. Todo se arma respecto del mes
// actual, así la demo nunca queda vieja.
//
// Las categorías y conceptos repiten los de supabase/03_datos_iniciales.sql.

import { armarFecha, hoy, mesActual, partes, sumarMeses, sumarMesesAFecha, ultimoDia } from '../fechas.js'
import { planDeCuotas, resumenDe } from '../cuentas.js'

export const HOGAR = 'demo-hogar'
export const LAURA = 'demo-laura'
export const MARTIN = 'demo-martin'

const CONCEPTOS = [
  'Cuota médico-asistencial (prepaga)',
  'Personal de casas particulares (sueldo y aportes)',
  'Alquiler de vivienda',
  'Seguro de vida',
  'Honorarios médicos',
  'Gastos de educación',
  'Donaciones',
]

// [area, tipo, nombre, clave, orden, cuenta_monotributo, concepto deducible sugerido]
const CATEGORIAS = [
  ['casa', 'gasto', 'Supermercado', 'supermercado', 1],
  ['casa', 'gasto', 'Sueldo niñera', 'sueldo', 2, false, 1],
  ['casa', 'gasto', 'Aguinaldo niñera', 'aguinaldo', 3, false, 1],
  ['casa', 'gasto', 'Aportes casas particulares', 'aportes_cp', 4, false, 1],
  ['casa', 'gasto', 'Colegio', 'colegio', 5, false, 5],
  ['casa', 'gasto', 'Servicios', 'servicios', 6],
  ['casa', 'gasto', 'Prepaga', 'prepaga', 7, false, 0],
  ['casa', 'gasto', 'Alquiler', 'alquiler', 8, false, 2],
  ['casa', 'gasto', 'Luz', 'luz', 9],
  ['casa', 'gasto', 'Agua y gas', 'agua_gas', 10],
  ['casa', 'gasto', 'Internet y cable', 'internet', 11],
  ['casa', 'gasto', 'Combustible', 'combustible', 12],
  ['casa', 'gasto', 'Obra social', 'obra_social', 13],
  ['casa', 'gasto', 'Seguros', 'seguro', 14],
  ['casa', 'gasto', 'Ropa', 'ropa', 15],
  ['casa', 'gasto', 'Salidas y viajes', 'salidas', 16],
  ['casa', 'gasto', 'Gastos hormiga', 'hormiga', 17],
  ['casa', 'gasto', 'Intereses y cargos de tarjeta', 'cargos_tarjeta', 90],
  ['casa', 'gasto', 'Otros', 'otros', 99],
  ['estudio', 'ingreso', 'Honorarios', 'honorarios', 1, true],
  ['estudio', 'ingreso', 'Otros ingresos', 'otros', 2],
  ['estudio', 'gasto', 'Sueldo secretaria', 'sueldo', 1],
  ['estudio', 'gasto', 'Aguinaldo secretaria', 'aguinaldo', 2],
  ['estudio', 'gasto', 'Alquiler oficina', 'alquiler', 3],
  ['estudio', 'gasto', 'Servicios', 'servicios', 4],
  ['estudio', 'gasto', 'Matrícula', 'matricula', 5],
  ['estudio', 'gasto', 'Papelería e insumos', 'insumos', 6],
  ['estudio', 'gasto', 'Limpieza', 'limpieza', 8],
  ['estudio', 'gasto', 'Luz', 'luz', 9],
  ['estudio', 'gasto', 'Internet', 'internet', 10],
  ['estudio', 'gasto', 'Combustible y viajes', 'combustible', 11],
  ['estudio', 'gasto', 'Seguros', 'seguro', 12],
  ['estudio', 'gasto', 'Intereses y cargos de tarjeta', 'cargos_tarjeta', 90],
  ['estudio', 'gasto', 'Monotributo', 'monotributo', 7],
  ['estudio', 'gasto', 'Otros', 'otros', 99],
  ['camiones', 'ingreso', 'Ingreso limpio (Mis Cargas)', 'mis_cargas', 1],
  ['camiones', 'ingreso', 'Fletes', 'flete', 1],
  ['camiones', 'ingreso', 'Otros ingresos', 'otros', 2],
  ['camiones', 'gasto', 'Resultado negativo (Mis Cargas)', 'mis_cargas', 90],
  ['camiones', 'gasto', 'Seguro', 'seguro', 1],
  ['camiones', 'gasto', 'Ingresos Brutos', 'iibb', 2],
  ['camiones', 'gasto', 'Contador', 'contador', 3],
  ['camiones', 'gasto', 'Técnica (RTO)', 'rto', 4],
  ['camiones', 'gasto', 'Combustible', 'combustible', 5],
  ['camiones', 'gasto', 'Repuestos y taller', 'repuestos', 6],
  ['camiones', 'gasto', 'Comisión del chofer', 'comision_chofer', 7],
  ['camiones', 'gasto', 'Comisión del transporte', 'comision_transporte', 8],
  ['camiones', 'gasto', 'Peajes', 'peajes', 9],
  ['camiones', 'gasto', 'Intereses y cargos de tarjeta', 'cargos_tarjeta', 91],
  ['camiones', 'gasto', 'Otros', 'otros', 99],
]

// Lo que "devuelve" Mis Cargas en la demo. El mes en curso es el del boceto.
export const PATENTES_DEMO = [
  { patente: 'AE 412 KT', base: 1120000, viajes: 9 },
  { patente: 'AF 087 RZ', base: 990000, viajes: 8 },
  { patente: 'AC 930 LM', base: 740000, viajes: 6 },
]

// Lo que "deben" los dadores en la demo (viajes sin liquidar en Mis Cargas).
export const DADORES_DEMO = [
  { dador: 'Cargill', monto: 1450000, viajes: 3 },
  { dador: 'ADM Agro', monto: 820000, viajes: 2 },
]

export function saldoDemoMisCargas(mes, i) {
  const actual = mesActual()
  const p = PATENTES_DEMO[i]
  if (mes === actual) return { saldo: p.base, viajes: p.viajes }
  if (mes === sumarMeses(actual, -1)) {
    // Septiembre del boceto: 2.600.000 entre los tres.
    return { saldo: [1010000, 930000, 660000][i], viajes: p.viajes - 1 }
  }
  // Variación estable por mes para que re-sincronizar no cambie los números.
  const [a, m] = mes.split('-').map(Number)
  const factor = 0.8 + (((a * 12 + m) * 7 + i * 13) % 10) / 25
  return { saldo: Math.round((p.base * factor) / 1000) * 1000, viajes: Math.max(3, p.viajes - 2 + (m % 3)) }
}

/**
 * El detalle que mandaría Mis Cargas para un camión en un mes: lo que
 * facturó en fletes y lo que se le descontó, de modo que la resta dé el saldo
 * del dueño. Números inventados pero estables.
 */
export function detalleDemoMisCargas(mes, i) {
  const { saldo, viajes } = saldoDemoMisCargas(mes, i)
  const p = PATENTES_DEMO[i]
  const pat = p.patente.replace(/\s/g, '')
  const flete = Math.round(saldo / 0.62 / 1000) * 1000
  const chofer = Math.round((flete * 0.15) / 1000) * 1000
  const combustible = Math.round((flete * 0.18) / 1000) * 1000
  const peajes = flete - chofer - combustible - saldo
  const fila = (id, dia, tipo, clave, monto, nota) => ({
    tipo, clave, monto, nota, fecha: `${mes}-${String(dia).padStart(2, '0')}`, patente: p.patente,
    ref_externa: `mis_cargas:mov:${mes}:${pat}:${id}`,
  })
  return [
    fila('flete', 10, 'ingreso', 'flete', flete, `${viajes} viajes`),
    fila('chofer', 10, 'gasto', 'comision_chofer', chofer, `${viajes} viajes`),
    fila('combustible', 8, 'gasto', 'combustible', combustible, 'Gasoil de los viajes'),
    fila('peajes', 6, 'gasto', 'peajes', peajes, null),
    // Gastos del camión que no son de un viaje: también llegan de Mis Cargas.
    fila('gasto_camion:seguro', 5, 'gasto', 'seguro', 180000, 'Seguro'),
    i === 1 ? fila('gasto_camion:rto', 14, 'gasto', 'rto', 95000, null) : null,
    i === 0 ? fila('gasto_camion:service', 18, 'gasto', 'repuestos', 120000, 'Service: aceite y filtros') : null,
  ].filter((f) => f && f.monto > 0).map((f) => (f.ref_externa.includes(':gasto_camion:')
    ? { ...f, ref_externa: `mis_cargas:mov:gasto_camion:${mes}:${pat}:${f.clave}` } : f))
}

let contador = 0
const nuevoId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${contador++}`

export function crearSemilla() {
  const ahora = new Date().toISOString()
  const tablas = {
    households: [{ id: HOGAR, nombre: 'Familia (demostración)', created_at: ahora }],
    household_members: [
      { household_id: HOGAR, user_id: LAURA, nombre: 'Laura' },
      { household_id: HOGAR, user_id: MARTIN, nombre: 'Joel' },
    ],
    conceptos_deducibles: [],
    categorias: [],
    personas: [],
    gastos_fijos: [],
    movimientos: [],
    por_cobrar: [],
    comprobantes: [],
    push_suscripciones: [],
    cuentas: [],
    cheques: [],
    transferencias: [],
    configuracion: [{
      usa_dolares: true,
      cotizacion_usd: 1500,
      pasos_omitidos: [],
      guia_cerrada: false,
      household_id: HOGAR,
      monotributo_activo: true,
      monotributo_categoria: 'H',
      monotributo_tope: 45000000,
      monotributo_aviso_pct: 90,
      aviso_dias: 2,
    }],
  }

  const conceptos = CONCEPTOS.map((nombre, i) => ({
    id: nuevoId(), household_id: HOGAR, nombre, orden: i + 1, activo: true,
  }))
  tablas.conceptos_deducibles = conceptos

  tablas.categorias = CATEGORIAS.map(([area, tipo, nombre, clave, orden, cuentaMono = false, concepto]) => ({
    id: nuevoId(),
    household_id: HOGAR,
    area, tipo, nombre, clave, orden,
    activa: true,
    cuenta_monotributo: cuentaMono,
    concepto_deducible_id: concepto === undefined ? null : conceptos[concepto].id,
  }))

  const cat = (area, tipo, clave) =>
    tablas.categorias.find((c) => c.area === area && c.tipo === tipo && c.clave === clave)
  const catNombre = (area, nombre) => tablas.categorias.find((c) => c.area === area && c.nombre === nombre)

  const mes = mesActual()
  const anterior = sumarMeses(mes, -1)
  const siguiente = sumarMeses(mes, 1)
  const diaHoy = partes(hoy()).d
  // En el mes en curso nada queda con fecha futura, salvo lo de Mis Cargas,
  // que es el cierre del mes.
  const f = (m, d) => armarFecha(...m.split('-').map(Number), m === mes ? Math.min(d, diaHoy) : d)

  // Personas
  const graciela = {
    id: nuevoId(), household_id: HOGAR, area: 'estudio', nombre: 'Graciela', rol: 'Secretaria',
    sueldo_mensual: 650000, fecha_alta: '2024-03-01', activa: true,
  }
  const rosa = {
    id: nuevoId(), household_id: HOGAR, area: 'casa', nombre: 'Rosa', rol: 'Niñera',
    sueldo_mensual: 520000, fecha_alta: '2023-08-01', activa: true,
  }
  tablas.personas = [graciela, rosa]

  // Gastos fijos con vencimiento
  const gf = (o) => ({
    id: nuevoId(), household_id: HOGAR, tipo: 'gasto', detalle: null, patente: null, persona_id: null,
    frecuencia: 'mensual', es_impositivo: false, activo: true, automatico: false,
    cuenta_id: null, reparto: null, ...o,
  })
  const fijoSecretaria = gf({
    area: 'estudio', categoria_id: cat('estudio', 'gasto', 'sueldo').id, concepto: 'Sueldo secretaria',
    detalle: 'Graciela', persona_id: graciela.id, monto: 650000, proximo_vencimiento: `${siguiente}-23`,
    automatico: true,
  })
  const fijoNinera = gf({
    area: 'casa', categoria_id: cat('casa', 'gasto', 'sueldo').id, concepto: 'Sueldo niñera',
    detalle: 'Rosa', persona_id: rosa.id, monto: 520000, proximo_vencimiento: `${siguiente}-01`,
  })
  const fijoSeguro = gf({
    area: 'camiones', categoria_id: cat('camiones', 'gasto', 'seguro').id, concepto: 'Seguro de los camiones',
    detalle: '3 camiones', monto: 540000, proximo_vencimiento: `${siguiente}-05`, automatico: true,
  })
  const fijoIibb = gf({
    area: 'camiones', categoria_id: cat('camiones', 'gasto', 'iibb').id, concepto: 'Ingresos Brutos',
    monto: 210000, proximo_vencimiento: `${siguiente}-15`, es_impositivo: true,
  })
  const fijoContador = gf({
    area: 'camiones', categoria_id: cat('camiones', 'gasto', 'contador').id, concepto: 'Contador',
    monto: 180000, proximo_vencimiento: `${siguiente}-28`,
  })
  const fijoRto = gf({
    area: 'camiones', categoria_id: cat('camiones', 'gasto', 'rto').id, concepto: 'Técnica (RTO)',
    detalle: 'turno RTO', patente: 'AE 412 KT', monto: 95000, frecuencia: 'anual',
    proximo_vencimiento: `${siguiente}-20`,
  })
  const fijoMonotributo = gf({
    area: 'estudio', categoria_id: cat('estudio', 'gasto', 'monotributo').id, concepto: 'Monotributo',
    detalle: 'Categoría H', monto: 160000, proximo_vencimiento: `${siguiente}-20`, es_impositivo: true,
  })
  const fijoAportes = gf({
    area: 'casa', categoria_id: cat('casa', 'gasto', 'aportes_cp').id, concepto: 'Aportes casas particulares',
    detalle: 'Rosa', monto: 38000, proximo_vencimiento: `${siguiente}-10`, es_impositivo: true,
  })
  tablas.gastos_fijos = [fijoNinera, fijoSeguro, fijoIibb, fijoRto, fijoMonotributo, fijoAportes, fijoContador, fijoSecretaria]

  // Movimientos
  const movs = []
  const m = (o) => movs.push({
    id: nuevoId(), household_id: HOGAR, nota: null, origen: 'manual', creado_por: LAURA,
    persona_id: null, gasto_fijo_id: null, patente: null, concepto_deducible_id: null, ref_externa: null,
    cuenta_id: null, moneda: 'ARS', monto_original: null, cotizacion: null, fecha_compra: null,
    resumen: null, compra_id: null, cuota_numero: null, cuotas_total: null, grupo_id: null, cheque_id: null,
    created_at: ahora, updated_at: ahora, ...o,
    // Los pagos de gastos fijos registran qué vencimiento cubren.
    periodo: o.periodo ?? (o.gasto_fijo_id ? o.fecha : null),
    tipo: o.categoria.tipo, area: o.categoria.area, categoria_id: o.categoria.id, categoria: undefined,
  })

  // Mes en curso (el del boceto)
  const hon = cat('estudio', 'ingreso', 'honorarios')
  m({ categoria: hon, monto: 1200000, fecha: f(mes, 6), nota: 'Divorcio Pérez' })
  m({ categoria: hon, monto: 1100000, fecha: f(mes, 15), nota: 'Laboral Gómez' })
  m({ categoria: hon, monto: 900000, fecha: f(mes, 24), nota: 'Sucesión Ramírez' })
  m({ categoria: cat('estudio', 'gasto', 'sueldo'), monto: 650000, fecha: f(mes, 23), nota: 'Sueldo secretaria',
    origen: 'fijo', persona_id: graciela.id, gasto_fijo_id: fijoSecretaria.id })
  m({ categoria: cat('estudio', 'gasto', 'alquiler'), monto: 450000, fecha: f(mes, 5) })
  m({ categoria: cat('estudio', 'gasto', 'servicios'), monto: 90000, fecha: f(mes, 12), nota: 'Luz e internet' })
  m({ categoria: cat('estudio', 'gasto', 'matricula'), monto: 50000, fecha: f(mes, 10), nota: 'Colegio de Abogados' })

  m({ categoria: cat('camiones', 'gasto', 'seguro'), monto: 540000, fecha: f(mes, 5), nota: 'Seguro de los camiones',
    origen: 'fijo', gasto_fijo_id: fijoSeguro.id, creado_por: MARTIN })
  m({ categoria: cat('camiones', 'gasto', 'iibb'), monto: 210000, fecha: f(mes, 20), nota: 'Ingresos Brutos',
    origen: 'fijo', gasto_fijo_id: fijoIibb.id })
  m({ categoria: cat('camiones', 'gasto', 'contador'), monto: 180000, fecha: f(mes, 8), nota: 'Contador',
    origen: 'fijo', gasto_fijo_id: fijoContador.id, creado_por: MARTIN })
  m({ categoria: cat('camiones', 'gasto', 'rto'), monto: 95000, fecha: f(mes, 14), nota: 'Técnica AF 087 RZ',
    patente: 'AF 087 RZ', creado_por: MARTIN })

  m({ categoria: cat('casa', 'gasto', 'supermercado'), monto: 380000, fecha: f(mes, 4), creado_por: MARTIN })
  m({ categoria: cat('casa', 'gasto', 'supermercado'), monto: 240000, fecha: f(mes, 18) })
  m({ categoria: cat('casa', 'gasto', 'sueldo'), monto: 520000, fecha: f(mes, 1), nota: 'Sueldo niñera',
    origen: 'fijo', persona_id: rosa.id, gasto_fijo_id: fijoNinera.id,
    concepto_deducible_id: conceptos[1].id })
  m({ categoria: cat('casa', 'gasto', 'colegio'), monto: 380000, fecha: f(mes, 10), concepto_deducible_id: conceptos[5].id })
  m({ categoria: cat('casa', 'gasto', 'servicios'), monto: 210000, fecha: f(mes, 12), nota: 'Luz, gas y agua' })

  // ---- Cuentas, tarjeta, cheques y dólares ----
  // Todo arranca hace un mes y medio, así los saldos ya tienen movimiento.
  const inicio = `${anterior}-01`
  const cta = (o) => ({
    id: nuevoId(), household_id: HOGAR, banco: null, clase: null, moneda: 'ARS', saldo_inicial: 0,
    fecha_inicial: inicio, descubierto: null, limite: null, dia_cierre: null, dia_vencimiento: null,
    cuenta_pago_id: null, activa: true, created_at: ahora, ...o,
  })
  const galicia = cta({ tipo: 'banco', nombre: 'Galicia', banco: 'Banco Galicia', clase: 'cuenta_corriente', saldo_inicial: 2400000, descubierto: 500000, orden: 1 })
  const nacion = cta({ tipo: 'banco', nombre: 'Nación', banco: 'Banco Nación', clase: 'caja_ahorro', saldo_inicial: 2650000, orden: 2 })
  const efectivo = cta({ tipo: 'efectivo', nombre: 'Efectivo', saldo_inicial: 2100000, orden: 0 })
  const dolares = cta({ tipo: 'efectivo', nombre: 'Dólares', moneda: 'USD', saldo_inicial: 3200, orden: 3 })
  const visa = cta({ tipo: 'tarjeta', nombre: 'Visa Galicia', banco: 'Banco Galicia', limite: 4500000, dia_cierre: 25, dia_vencimiento: 8, cuenta_pago_id: galicia.id, orden: 4 })
  tablas.cuentas = [efectivo, galicia, nacion, dolares, visa]

  // El arreglo del auto fue con la tarjeta, en 3 cuotas: la primera cae en
  // el resumen de este mes y las otras dos en los que vienen.
  const compraAuto = nuevoId()
  for (const c of planDeCuotas({ monto: 1170000, cuotas: 3, primerResumen: mes, tarjeta: visa })) {
    m({ categoria: cat('casa', 'gasto', 'otros'), monto: c.monto, fecha: c.fecha, fecha_compra: f(anterior, 20),
      nota: 'Arreglo del auto', creado_por: MARTIN, cuenta_id: visa.id, resumen: c.resumen,
      compra_id: compraAuto, cuota_numero: c.numero, cuotas_total: c.total })
  }
  // Una compra en un pago que entra en el resumen que viene.
  const hoyIso = hoy()
  m({ categoria: cat('casa', 'gasto', 'ropa'), monto: 145000, fecha: armarFecha(...resumenDe(hoyIso, visa).split('-').map(Number), 8),
    fecha_compra: hoyIso, nota: 'Zapatillas', cuenta_id: visa.id, resumen: resumenDe(hoyIso, visa) })

  // Cheques: uno entregado que se debita el mes que viene y uno recibido en cartera.
  const cheque = (o) => ({
    id: nuevoId(), household_id: HOGAR, cuenta_id: null, banco: null, numero: null, fecha_emision: hoyIso,
    contraparte: null, estado: 'pendiente', fecha_estado: null, nota: null, de_camiones: false, mes_camiones: null, creado_por: LAURA, created_at: ahora, ...o,
  })
  const chRepuestos = cheque({ tipo: 'emitido', cuenta_id: galicia.id, numero: '00412', monto: 280000,
    fecha_pago: `${siguiente}-12`, contraparte: 'Herrería Sosa', creado_por: MARTIN })
  const chHonorarios = cheque({ tipo: 'recibido', banco: 'Banco Macro', numero: '88107', monto: 600000,
    fecha_pago: `${siguiente}-05`, contraparte: 'Sucesión Ramírez' })
  // Un cheque que les dio un transporte por los viajes: está en cartera.
  const chFlete = cheque({ tipo: 'recibido', de_camiones: true, banco: 'Banco Santa Fe', numero: '30215', monto: 900000, mes_camiones: mes,
    fecha_pago: `${siguiente}-20`, contraparte: 'Transportes del Sur', creado_por: MARTIN })
  tablas.cheques = [chRepuestos, chHonorarios, chFlete]
  m({ categoria: cat('casa', 'gasto', 'otros'), monto: 280000, fecha: chRepuestos.fecha_pago, fecha_compra: hoyIso,
    nota: 'Portón nuevo', creado_por: MARTIN, cuenta_id: galicia.id, cheque_id: chRepuestos.id })
  m({ categoria: hon, monto: 600000, fecha: chHonorarios.fecha_pago, fecha_compra: hoyIso,
    nota: 'Sucesión Ramírez (saldo)', cheque_id: chHonorarios.id })

  // Pases entre cuentas: una extracción y el pago del resumen de la tarjeta.
  const pase = (o) => ({
    id: nuevoId(), household_id: HOGAR, tipo: 'transferencia', resumen: null, nota: null,
    creado_por: LAURA, created_at: ahora, ...o,
  })
  tablas.transferencias = [
    pase({ fecha: f(mes, 3), origen_id: galicia.id, destino_id: efectivo.id, monto: 300000, monto_destino: 300000, nota: 'Extracción' }),
    // Plata de los camiones que entró a Galicia por transferencia.
    pase({ tipo: 'cobro_camiones', fecha: f(mes, 2), origen_id: null, destino_id: galicia.id, monto: 1200000, monto_destino: 1200000, mes_camiones: anterior, nota: 'Viajes del mes pasado', creado_por: MARTIN }),
  ]
  if (diaHoy >= 8) {
    tablas.transferencias.push(pase({
      tipo: 'pago_tarjeta', fecha: `${mes}-08`, origen_id: galicia.id, destino_id: visa.id,
      monto: 390000, monto_destino: 390000, resumen: mes,
    }))
  }

  // Internet se reparte mitad y mitad entre la casa y el estudio, y se paga
  // solo por débito automático.
  tablas.gastos_fijos.push(gf({
    area: 'casa', categoria_id: cat('casa', 'gasto', 'internet').id, concepto: 'Internet (Starlink)',
    monto: 65000, proximo_vencimiento: sumarMesesAFecha(f(mes, 10), diaHoy >= 10 ? 1 : 0), automatico: true,
    cuenta_id: galicia.id,
    reparto: [
      { area: 'casa', categoria_id: cat('casa', 'gasto', 'internet').id, pct: 50 },
      { area: 'estudio', categoria_id: cat('estudio', 'gasto', 'internet').id, pct: 50 },
    ],
  }))

  // Mes anterior: les quedó $ 1.410.000
  m({ categoria: hon, monto: 1600000, fecha: f(anterior, 9), nota: 'Sucesión Ramírez (anticipo)' })
  m({ categoria: hon, monto: 1300000, fecha: f(anterior, 21), nota: 'Laboral Gómez' })
  m({ categoria: cat('estudio', 'gasto', 'sueldo'), monto: 650000, fecha: f(anterior, 23), nota: 'Sueldo secretaria',
    origen: 'fijo', persona_id: graciela.id, gasto_fijo_id: fijoSecretaria.id })
  m({ categoria: cat('estudio', 'gasto', 'alquiler'), monto: 450000, fecha: f(anterior, 5) })
  m({ categoria: cat('estudio', 'gasto', 'servicios'), monto: 130000, fecha: f(anterior, 12) })
  m({ categoria: cat('camiones', 'gasto', 'seguro'), monto: 440000, fecha: f(anterior, 5), origen: 'fijo',
    gasto_fijo_id: fijoSeguro.id, nota: 'Seguro de los camiones', creado_por: MARTIN })
  m({ categoria: cat('camiones', 'gasto', 'iibb'), monto: 200000, fecha: f(anterior, 15), origen: 'fijo',
    gasto_fijo_id: fijoIibb.id, nota: 'Ingresos Brutos' })
  m({ categoria: cat('camiones', 'gasto', 'contador'), monto: 180000, fecha: f(anterior, 8), origen: 'fijo',
    gasto_fijo_id: fijoContador.id, nota: 'Contador', creado_por: MARTIN })
  m({ categoria: cat('casa', 'gasto', 'supermercado'), monto: 600000, fecha: f(anterior, 11) })
  m({ categoria: cat('casa', 'gasto', 'sueldo'), monto: 520000, fecha: f(anterior, 1), nota: 'Sueldo niñera',
    origen: 'fijo', persona_id: rosa.id, gasto_fijo_id: fijoNinera.id, concepto_deducible_id: conceptos[1].id })
  m({ categoria: cat('casa', 'gasto', 'colegio'), monto: 380000, fecha: f(anterior, 10), concepto_deducible_id: conceptos[5].id })
  m({ categoria: cat('casa', 'gasto', 'servicios'), monto: 200000, fecha: f(anterior, 13) })
  m({ categoria: cat('casa', 'gasto', 'otros'), monto: 340000, fecha: f(anterior, 19), creado_por: MARTIN })

  // Meses anteriores: honorarios para el control del monotributo y sueldos
  // para el historial y el aguinaldo.
  for (let i = 2; i <= 11; i++) {
    const mm = sumarMeses(mes, -i)
    m({ categoria: hon, monto: 2600000 + ((i * 370000) % 900000), fecha: f(mm, 12), nota: 'Honorarios del mes' })
    if (i <= 6) {
      m({ categoria: cat('estudio', 'gasto', 'sueldo'), monto: i <= 3 ? 650000 : 600000, fecha: f(mm, 23),
        nota: 'Sueldo secretaria', origen: 'fijo', persona_id: graciela.id, gasto_fijo_id: fijoSecretaria.id })
      m({ categoria: cat('casa', 'gasto', 'sueldo'), monto: i <= 3 ? 520000 : 480000, fecha: f(mm, 1),
        nota: 'Sueldo niñera', origen: 'fijo', persona_id: rosa.id, gasto_fijo_id: fijoNinera.id,
        concepto_deducible_id: conceptos[1].id })
      m({ categoria: catNombre('casa', 'Prepaga'), monto: 310000, fecha: f(mm, 3), concepto_deducible_id: conceptos[0].id })
    }
  }

  // Lo que llega de Mis Cargas del mes en curso y el anterior: los fletes
  // de cada camión y lo que se les descontó.
  for (const mm of [anterior, mes]) {
    PATENTES_DEMO.forEach((p, i) => {
      for (const d of detalleDemoMisCargas(mm, i)) {
        m({
          categoria: cat('camiones', d.tipo, d.clave), monto: d.monto, fecha: d.fecha, nota: d.nota,
          origen: 'mis_cargas', patente: d.patente, creado_por: null, ref_externa: d.ref_externa,
        })
      }
    })
  }

  // Con qué se pagó lo demás: los honorarios y lo de Mis Cargas entran al
  // Galicia, el súper sale en efectivo y el resto por el banco.
  for (const mov of movs) {
    // Lo que llega de Mis Cargas no trae medio de pago.
    if (mov.cuenta_id || mov.cheque_id || mov.origen === 'mis_cargas') continue
    const c = tablas.categorias.find((x) => x.id === mov.categoria_id)
    if (c.clave === 'supermercado') mov.cuenta_id = efectivo.id
    else if (c.clave === 'sueldo' && mov.area === 'casa') mov.cuenta_id = efectivo.id
    else if (mov.area === 'camiones') mov.cuenta_id = nacion.id
    else mov.cuenta_id = galicia.id
  }

  // Los camiones no se cargan a mano: de ellos queda solo lo que llega de Mis Cargas.
  tablas.movimientos = movs.filter((x) => x.area !== 'camiones' || x.origen === 'mis_cargas')
  tablas.gastos_fijos = tablas.gastos_fijos.filter((g) => g.area !== 'camiones')

  // Plata por cobrar: honorarios ya trabajados y lo que deben los dadores.
  const pc = (o) => ({
    id: nuevoId(), household_id: HOGAR, detalle: null, fecha_estimada: null, origen: 'manual',
    ref_externa: null, movimiento_id: null, cobrado_el: null, created_at: ahora, ...o,
  })
  tablas.por_cobrar = [
    pc({ area: 'estudio', quien: 'Laboral Gómez', detalle: 'Segunda cuota del acuerdo', monto: 1100000,
      fecha_estimada: ultimoDia(mes) }),
    pc({ area: 'estudio', quien: 'Divorcio Pérez', detalle: 'Honorarios regulados', monto: 650000,
      fecha_estimada: `${siguiente}-15` }),
    ...DADORES_DEMO.map((d) => pc({
      area: 'camiones', quien: d.dador, detalle: `${d.viajes} viajes sin liquidar`, monto: d.monto,
      origen: 'mis_cargas', ref_externa: `mis_cargas:dador:${d.dador}`,
    })),
  ]
  return tablas
}

export { nuevoId }

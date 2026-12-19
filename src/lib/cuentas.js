// Cuentas, tarjetas, cuotas, cheques y reparto: cuentas puras, sin React ni
// base de datos. Lo que acá se calcula para la demostración, en Supabase lo
// calcula la base (saldos_cuentas() en supabase/10_plata_camiones.sql, el
// resto en 08_cuentas.sql); los dos tienen que dar lo mismo.

import { aCentavos, aPesos } from './calculos.js'
import { armarFecha, diasDelMes, diasEntre, mesDe, partes, sumarMeses } from './fechas.js'
import { AREAS_DE_CARGA } from './areas.js'

export const TIPOS_CUENTA = {
  efectivo: 'Efectivo',
  banco: 'Banco',
  tarjeta: 'Tarjeta de crédito',
}

export const CLASES_CUENTA = [
  { valor: 'cuenta_corriente', nombre: 'Cuenta corriente' },
  { valor: 'caja_ahorro', nombre: 'Caja de ahorro' },
]

export const ESTADOS_CHEQUE = {
  emitido: { pendiente: 'Sin debitar', cobrado: 'Debitado', anulado: 'Anulado', rechazado: 'Rechazado' },
  recibido: { pendiente: 'En cartera', cobrado: 'Cobrado', anulado: 'Anulado', rechazado: 'Rechazado', endosado: 'Entregado a un tercero' },
}

export const esTarjeta = (cuenta) => cuenta?.tipo === 'tarjeta'

/** 'Galicia · Cuenta corriente' para el subtítulo de una cuenta. */
export function detalleCuenta(cuenta) {
  if (cuenta.tipo === 'efectivo') return cuenta.moneda === 'USD' ? 'Efectivo en dólares' : 'Efectivo'
  const partesTexto = []
  if (cuenta.banco) partesTexto.push(cuenta.banco)
  if (cuenta.tipo === 'banco') {
    partesTexto.push(CLASES_CUENTA.find((c) => c.valor === cuenta.clase)?.nombre ?? 'Cuenta')
    if (cuenta.moneda === 'USD') partesTexto.push('en dólares')
  } else {
    partesTexto.push('Tarjeta de crédito')
  }
  return partesTexto.join(' · ')
}

// ---------------------------------------------------------------------------
// Tarjetas: resúmenes y cuotas
// ---------------------------------------------------------------------------

/**
 * En qué resumen cae una compra hecha el día `fecha`. El resumen se nombra
 * por el mes en que VENCE ('aaaa-mm'), que es cuando sale la plata.
 *   · cierra el día de cierre del mes de la compra, o del mes siguiente si la
 *     compra fue después del cierre;
 *   · vence ese mismo mes si el día de vencimiento es posterior al de cierre
 *     (cierra el 5, vence el 15) y si no, el mes siguiente (cierra el 25,
 *     vence el 8).
 * Si la tarjeta no tiene los días cargados: el mes siguiente al de la compra.
 */
export function resumenDe(fecha, tarjeta) {
  const cierre = Number(tarjeta?.dia_cierre) || null
  const vence = Number(tarjeta?.dia_vencimiento) || null
  const mes = mesDe(fecha)
  if (!cierre || !vence) return sumarMeses(mes, 1)
  const despuesDelCierre = partes(fecha).d > cierre ? 1 : 0
  return sumarMeses(mes, despuesDelCierre + (vence > cierre ? 0 : 1))
}

/** El día en que vence un resumen (si el mes es corto, su último día). */
export function vencimientoDeResumen(resumen, tarjeta) {
  const [a, m] = resumen.split('-').map(Number)
  const dia = Number(tarjeta?.dia_vencimiento) || 10
  return armarFecha(a, m, Math.min(dia, diasDelMes(a, m)))
}

/** El próximo resumen que todavía no venció (el de este mes o el que viene). */
export function resumenVigente(tarjeta, hoyIso) {
  const mes = mesDe(hoyIso)
  return vencimientoDeResumen(mes, tarjeta) >= hoyIso ? mes : sumarMeses(mes, 1)
}

/**
 * Parte un monto en `cuotas` iguales, en centavos. Lo que sobra del redondeo
 * va en la primera cuota, que es como lo hacen los resúmenes.
 * `pagadas`: cuotas que ya pagaron antes de empezar a usar la app; no se
 * generan (una compra en 12 con 5 pagadas deja las cuotas 6 a 12).
 * `primerResumen`: el resumen de la primera cuota que se genera.
 */
export function planDeCuotas({ monto, cuotas = 1, pagadas = 0, primerResumen, tarjeta }) {
  const n = Math.max(1, Math.round(cuotas))
  const total = aCentavos(monto)
  const base = Math.floor(total / n)
  const resto = total - base * n
  const plan = []
  for (let i = Math.min(Math.max(0, Math.round(pagadas)), n - 1); i < n; i++) {
    const resumen = sumarMeses(primerResumen, plan.length)
    plan.push({
      numero: i + 1,
      total: n,
      monto: aPesos(base + (i === 0 ? resto : 0)),
      resumen,
      fecha: vencimientoDeResumen(resumen, tarjeta),
    })
  }
  return plan
}

/**
 * Lo que hay que saber de una tarjeta hoy.
 * `deuda` viene de los saldos: todo lo consumido y no pagado, cuotas futuras
 * incluidas. `resumenes` es [{resumen, total}] de esa tarjeta.
 *   aPagar = lo que habría que pagar para quedar al día en el resumen vigente
 *            (deuda menos las cuotas de resúmenes posteriores).
 *   arrastre = lo que venía sin pagar de resúmenes anteriores (o, si es
 *              negativo, lo que ya adelantaron de este).
 */
export function estadoTarjeta(tarjeta, deuda, resumenes, hoyIso) {
  const vigente = resumenVigente(tarjeta, hoyIso)
  const delVigente = resumenes.find((r) => r.resumen === vigente)
  const futuros = resumenes
    .filter((r) => r.resumen > vigente)
    .reduce((t, r) => t + aCentavos(r.total), 0)
  const total = aCentavos(delVigente?.total ?? 0)
  const aPagar = Math.max(0, aCentavos(deuda) - futuros)
  const limite = tarjeta.limite === null || tarjeta.limite === undefined ? null : Number(tarjeta.limite)
  const vence = vencimientoDeResumen(vigente, tarjeta)
  return {
    resumen: vigente,
    vence,
    dias: diasEntre(hoyIso, vence),
    total: aPesos(total),
    aPagar: aPesos(aPagar),
    arrastre: aPesos(aPagar - total),
    cuotasFuturas: aPesos(futuros),
    deuda: Number(deuda) || 0,
    limite,
    disponible: limite === null ? null : aPesos(aCentavos(limite) - aCentavos(deuda)),
    // Si pagaron de más, lo que ya tienen adelantado de los resúmenes que vienen.
    aFavor: aPesos(Math.max(0, futuros - aCentavos(deuda))),
  }
}

// ---------------------------------------------------------------------------
// Reparto de un gasto entre áreas
// ---------------------------------------------------------------------------

/**
 * Reparte `monto` según los porcentajes de `partes` ([{pct}, …]). La última
 * parte se lleva el resto para que la suma dé exacta. Devuelve los montos en
 * el mismo orden.
 */
export function repartir(monto, partesReparto) {
  const total = aCentavos(monto)
  let resto = total
  return partesReparto.map((p, i) => {
    const c = i === partesReparto.length - 1 ? resto : Math.round((total * Number(p.pct)) / 100)
    resto -= c
    return aPesos(c)
  })
}

export function repartoValido(partesReparto) {
  if (!Array.isArray(partesReparto) || partesReparto.length < 2) return false
  const areas = new Set(partesReparto.map((p) => p.area))
  if (areas.size !== partesReparto.length) return false
  if (partesReparto.some((p) => !p.categoria_id || !(Number(p.pct) > 0))) return false
  return Math.abs(partesReparto.reduce((t, p) => t + Number(p.pct), 0) - 100) < 0.001
}

/**
 * La categoría equivalente en otra área: la misma clave (Internet de la casa
 * ↔ Internet del estudio), si no el mismo nombre y si no "Otros".
 */
export function categoriaEquivalente(categoria, area, categorias) {
  const delArea = categorias.filter((c) => c.area === area && c.tipo === 'gasto' && c.activa && c.clave !== 'mis_cargas')
  if (!categoria) return delArea.find((c) => c.clave === 'otros') ?? null
  // El sueldo y el aguinaldo son de una persona (la secretaria, la niñera): no tienen par en otra área.
  const dePersona = ['sueldo', 'aguinaldo'].includes(categoria.clave)
  return (categoria.clave && !dePersona ? delArea.find((c) => c.clave === categoria.clave) : null)
    ?? delArea.find((c) => c.nombre.toLowerCase() === categoria.nombre.toLowerCase())
    ?? delArea.find((c) => c.clave === 'otros')
    ?? null
}

// ---------------------------------------------------------------------------
// Saldos
// ---------------------------------------------------------------------------

/** Lo que un movimiento le suma (o resta) a una cuenta, en la moneda de la cuenta. */
function efectoEnCuenta(mov, cuenta) {
  const monto = cuenta.moneda === 'USD' ? Number(mov.monto_original) || 0 : Number(mov.monto)
  return aCentavos(monto) * (mov.tipo === 'ingreso' ? 1 : -1)
}

/**
 * Saldo de cada cuenta. Mismo cálculo que saldos_cuentas() en 10_plata_camiones.sql.
 * Devuelve { [cuenta_id]: { saldo, cheques_pendientes } }.
 */
export function calcularSaldos(cuentas, movimientos, transferencias, cheques, hoyIso) {
  const estadoCheque = new Map(cheques.map((q) => [q.id, q.estado]))
  const salida = {}
  for (const c of cuentas) {
    let centavos = aCentavos(c.saldo_inicial)
    const tarjeta = c.tipo === 'tarjeta'
    for (const m of movimientos) {
      if (m.cuenta_id !== c.id) continue
      if (tarjeta) {
        centavos += aCentavos(m.monto) * (m.tipo === 'gasto' ? 1 : -1)
        continue
      }
      if (m.fecha < c.fecha_inicial) continue
      if (m.cheque_id ? estadoCheque.get(m.cheque_id) !== 'cobrado' : m.fecha > hoyIso) continue
      centavos += efectoEnCuenta(m, c)
    }
    for (const t of transferencias) {
      const enFecha = tarjeta || (t.fecha >= c.fecha_inicial && t.fecha <= hoyIso)
      if (!enFecha) continue
      // Para una tarjeta el saldo es deuda: lo que entra la baja.
      if (t.origen_id === c.id) centavos += aCentavos(t.monto) * (tarjeta ? 1 : -1)
      if (t.destino_id === c.id) centavos += aCentavos(t.monto_destino) * (tarjeta ? -1 : 1)
    }
    // Los cheques de los camiones no tienen gasto ni ingreso atado: mueven el
    // saldo solos, cuando se cobran o se debitan.
    if (!tarjeta) {
      for (const q of cheques) {
        if (!q.de_camiones || q.cuenta_id !== c.id || q.estado !== 'cobrado') continue
        if ((q.fecha_estado ?? q.fecha_pago) < c.fecha_inicial) continue
        centavos += aCentavos(q.monto) * (q.tipo === 'recibido' ? 1 : -1)
      }
    }
    const pendientes = cheques
      .filter((q) => q.cuenta_id === c.id && q.tipo === 'emitido' && q.estado === 'pendiente')
      .reduce((t, q) => t + aCentavos(q.monto), 0)
    salida[c.id] = { saldo: aPesos(centavos), cheques_pendientes: aPesos(pendientes) }
  }
  return salida
}

/** Total de cada resumen de cada tarjeta. Mismo cálculo que resumenes_tarjetas(). */
export function calcularResumenes(cuentas, movimientos, desde) {
  const tarjetas = new Set(cuentas.filter(esTarjeta).map((c) => c.id))
  const grupos = new Map()
  for (const m of movimientos) {
    if (!m.resumen || m.resumen < desde || !tarjetas.has(m.cuenta_id)) continue
    const clave = `${m.cuenta_id}|${m.resumen}`
    const g = grupos.get(clave) ?? { cuenta_id: m.cuenta_id, resumen: m.resumen, centavos: 0, cantidad: 0 }
    g.centavos += aCentavos(m.monto) * (m.tipo === 'gasto' ? 1 : -1)
    g.cantidad += 1
    grupos.set(clave, g)
  }
  return [...grupos.values()].map((g) => ({
    cuenta_id: g.cuenta_id, resumen: g.resumen, total: aPesos(g.centavos), cantidad: g.cantidad,
  }))
}

/**
 * Cuánto tienen en total, separado por moneda. Las tarjetas no suman: son
 * deuda y van aparte.
 */
export function totalDisponible(cuentas, saldos) {
  const total = { ARS: 0, USD: 0, deudaTarjetas: 0, chequesPendientes: 0 }
  // Una cuenta que ya no se usa sigue contando mientras tenga plata o deuda.
  for (const c of cuentas) {
    const s = saldos[c.id]
    if (!s) continue
    if (c.tipo === 'tarjeta') total.deudaTarjetas += aCentavos(s.saldo)
    else {
      total[c.moneda] += aCentavos(s.saldo)
      total.chequesPendientes += aCentavos(s.cheques_pendientes)
    }
  }
  return {
    ARS: aPesos(total.ARS),
    USD: aPesos(total.USD),
    deudaTarjetas: aPesos(total.deudaTarjetas),
    chequesPendientes: aPesos(total.chequesPendientes),
  }
}

// ---------------------------------------------------------------------------
// Lo que viene: resúmenes de tarjeta y cheques, para Vencimientos y el resumen
// ---------------------------------------------------------------------------

/**
 * Los compromisos que no son gastos fijos: el resumen vigente de cada tarjeta
 * (si hay algo que pagar) y los cheques pendientes. Ordenados por fecha.
 */
export function compromisos(cuentas, saldos, resumenes, cheques, hoyIso) {
  const lista = []
  for (const c of cuentas) {
    if (!esTarjeta(c)) continue
    const e = estadoTarjeta(c, saldos[c.id]?.saldo ?? 0, resumenes.filter((r) => r.cuenta_id === c.id), hoyIso)
    if (e.aPagar <= 0) continue
    // Lo que quedó sin pagar de un resumen que ya venció sigue vencido: va
    // aparte, con su fecha, y no escondido dentro del resumen que viene. Si la
    // tarjeta se cargó después de ese vencimiento, su deuda inicial es de este resumen.
    const venceAnterior = vencimientoDeResumen(sumarMeses(e.resumen, -1), c)
    const vencido = e.arrastre > 0 && (c.fecha_inicial ?? '') <= venceAnterior && venceAnterior < hoyIso ? Math.min(e.arrastre, e.aPagar) : 0
    if (vencido > 0) {
      lista.push({
        clase: 'tarjeta', id: `tarjeta-${c.id}-vencido`, cuenta: c, fecha: venceAnterior, dias: diasEntre(hoyIso, venceAnterior),
        titulo: `Resumen ${c.nombre}: quedó sin pagar`, monto: vencido, resumen: e.resumen,
      })
    }
    const delMes = aPesos(aCentavos(e.aPagar) - aCentavos(vencido))
    if (delMes <= 0) continue
    lista.push({
      clase: 'tarjeta', id: `tarjeta-${c.id}`, cuenta: c, fecha: e.vence, dias: e.dias,
      titulo: `Resumen ${c.nombre}`, monto: delMes, resumen: e.resumen,
    })
  }
  for (const q of cheques) {
    if (q.estado !== 'pendiente') continue
    const cuenta = cuentas.find((c) => c.id === q.cuenta_id)
    lista.push({
      clase: q.tipo === 'emitido' ? 'cheque_emitido' : 'cheque_recibido',
      id: `cheque-${q.id}`, cheque: q, cuenta, fecha: q.fecha_pago, dias: diasEntre(hoyIso, q.fecha_pago),
      titulo: q.tipo === 'emitido'
        ? `Cheque${q.numero ? ` ${q.numero}` : ''}${q.contraparte ? ` a ${q.contraparte}` : ''}`
        : `Cheque${q.contraparte ? ` de ${q.contraparte}` : ' recibido'}`,
      monto: Number(q.monto),
    })
  }
  return lista.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
}

/** Texto corto del medio de pago de un movimiento, para las listas. */
export function textoMedio(mov, cuentas) {
  const cuenta = cuentas.find((c) => c.id === mov.cuenta_id)
  const trozos = []
  if (mov.cheque_id) trozos.push('Cheque')
  if (cuenta) trozos.push(cuenta.nombre)
  if (mov.cuotas_total > 1) trozos.push(`cuota ${mov.cuota_numero}/${mov.cuotas_total}`)
  return trozos.join(' · ')
}

// ---------------------------------------------------------------------------
// Reparto en los formularios
// ---------------------------------------------------------------------------

// Un gasto se reparte entre las áreas de carga (la casa, el estudio y, si el
// hogar la tiene, el área extra); los camiones no entran, porque lo suyo
// llega de Mis Cargas.
export const otrasAreas = (area) => (AREAS_DE_CARGA.includes(area) ? AREAS_DE_CARGA.filter((a) => a !== area) : [])

/**
 * Convierte lo elegido en un formulario en las partes que se guardan. El
 * área principal se queda con lo que no se le pasa a las otras dos.
 *   reparto: { activo, areas: { [area]: { pct, categoria_id } } }
 * Devuelve null si no hay nada que repartir.
 */
export function partesDeReparto({ area, categoriaId, reparto }) {
  if (!reparto?.activo) return null
  const otras = otrasAreas(area)
    .map((a) => ({ area: a, categoria_id: reparto.areas[a]?.categoria_id, pct: Number(reparto.areas[a]?.pct) || 0 }))
    .filter((p) => p.pct > 0)
  if (!otras.length) return null
  // Nueve decimales: un porcentaje que sale de un monto ($ 25.000 de $ 65.000) tiene que volver a dar ese monto.
  const propio = Math.round((100 - otras.reduce((t, p) => t + p.pct, 0)) * 1e9) / 1e9
  return [{ area, categoria_id: categoriaId, pct: propio }, ...otras]
}

/** Lo inverso: de las partes guardadas a lo que muestra el formulario. */
export function repartoAFormulario(partesGuardadas, area) {
  if (!repartoValido(partesGuardadas)) return { activo: false, areas: {} }
  const areas = {}
  for (const p of partesGuardadas) {
    if (p.area !== area) areas[p.area] = { pct: String(p.pct), categoria_id: p.categoria_id }
  }
  return { activo: true, areas }
}

/** Los compromisos con la forma de un vencimiento, para mostrarlos en la misma lista que los gastos fijos. */
export function compromisosComoVencimientos(lista) {
  return lista.map((c) => ({
    id: c.id,
    clase: c.clase,
    proximo_vencimiento: c.fecha,
    concepto: c.titulo,
    monto: c.monto,
    dias: c.dias,
    entra: c.clase === 'cheque_recibido',
    subtitulo: c.clase === 'tarjeta' ? 'Tarjeta' : c.clase === 'cheque_emitido' ? `Se debita de ${c.cuenta?.nombre ?? 'la cuenta'}` : 'Cheque a cobrar',
    cuenta: c.cuenta,
    cheque: c.cheque,
    resumen: c.resumen,
  }))
}

/** Gastos fijos y compromisos juntos, por fecha. */
export function mezclarVencimientos(fijos, comps) {
  return [...fijos, ...comps].sort((a, b) => (a.proximo_vencimiento < b.proximo_vencimiento ? -1 : a.proximo_vencimiento > b.proximo_vencimiento ? 1 : 0))
}

/**
 * Qué decir de una cuenta en negativo, además del número en rojo. Devuelve
 * null si no hay nada que avisar. `plata` es el formateador de montos.
 */
export function notaDeNegativo(cuenta, saldo, plata) {
  if (!cuenta || esTarjeta(cuenta) || !(saldo < 0)) return null
  if (cuenta.tipo === 'efectivo') {
    return 'El efectivo no puede ser negativo: falta decir cuánto tenían. Tocá "Corregir saldo" y poné lo que hay hoy.'
  }
  const acordado = Number(cuenta.descubierto) || 0
  if (!acordado) return 'La cuenta está en negativo.'
  const usado = -saldo
  return usado <= acordado
    ? `En descubierto: les quedan ${plata(acordado - usado)} de los ${plata(acordado)} acordados.`
    : `Pasaron el descubierto acordado (${plata(acordado)}) por ${plata(usado - acordado)}.`
}

// ---------------------------------------------------------------------------
// Dónde está la plata de los camiones
// ---------------------------------------------------------------------------

/** De qué mes de viajes es una anotación de los camiones (un pase o un cheque). */
export function mesDeAnotacion(x) {
  return x.mes_camiones ?? String(x.fecha ?? x.fecha_emision ?? x.fecha_pago ?? '').slice(0, 7)
}

/**
 * Lo que dejaron los camiones en un mes (según Mis Cargas) contra lo que
 * anotaron que entró a sus cuentas o salió de ellas por los viajes de ese
 * mes. La diferencia es lo que falta anotar (o plata que todavía no cobraron).
 *   movimientos: los de Camiones que vinieron de Mis Cargas (de cualquier mes).
 *   pases: transferencias de tipo cobro_camiones y pago_camiones.
 *   cheques: todos; se usan los marcados de_camiones.
 * Un cheque que les dieron cuenta desde que lo reciben, salvo que venga
 * rechazado o lo anulen; uno propio, salvo que lo anulen o lo rechacen.
 */
export function plataDeCamiones(movimientos, pases, cheques, mes) {
  let dejaron = 0
  for (const m of movimientos) {
    if (m.area !== 'camiones' || m.origen !== 'mis_cargas' || !m.fecha.startsWith(mes)) continue
    dejaron += aCentavos(m.monto) * (m.tipo === 'ingreso' ? 1 : -1)
  }
  let entro = 0
  let salio = 0
  for (const t of pases) {
    if (mesDeAnotacion(t) !== mes) continue
    if (t.tipo === 'cobro_camiones') entro += aCentavos(t.monto_destino ?? t.monto)
    if (t.tipo === 'pago_camiones') salio += aCentavos(t.monto)
  }
  for (const q of cheques) {
    if (!q.de_camiones || q.estado === 'anulado' || q.estado === 'rechazado') continue
    if (mesDeAnotacion(q) !== mes) continue
    if (q.tipo === 'recibido') entro += aCentavos(q.monto)
    else salio += aCentavos(q.monto)
  }
  return {
    dejaron: aPesos(dejaron),
    entro: aPesos(entro),
    salio: aPesos(salio),
    falta: aPesos(dejaron - entro + salio),
  }
}

/** El primer día en que cargaron saldos: lo de antes ya está adentro de esos saldos. */
export function inicioDeSaldos(cuentas) {
  const fechas = cuentas.filter((c) => !esTarjeta(c) && c.moneda === 'ARS').map((c) => c.fecha_inicial).filter(Boolean).sort()
  return fechas[0] ?? null
}

// ---------------------------------------------------------------------------
// Pagar en partes
// ---------------------------------------------------------------------------

/**
 * Cuánto va en cada parte de un gasto pagado con varios medios. Una sola
 * parte puede quedar sin monto: se completa con lo que falta.
 *   total: el monto del gasto, en pesos.
 *   montos: lo escrito en cada parte (null si quedó vacía).
 * Devuelve { montos, falta, error }: montos completos si está bien, falta
 * lo que todavía no se asignó (negativo si se pasaron) y error para mostrar.
 */
export function montosDelPago(total, montos) {
  const totalC = aCentavos(total ?? 0)
  const cargadas = montos.map((m) => (m > 0 ? aCentavos(m) : null))
  const vacias = cargadas.filter((m) => m === null).length
  const suma = cargadas.reduce((t, m) => t + (m ?? 0), 0)
  const falta = aPesos(totalC - suma)
  if (montos.length < 2) return { montos: null, falta, error: 'Para pagar en partes hacen falta al menos dos.' }
  if (!(totalC > 0)) return { montos: null, falta, error: 'Escribí el monto.' }
  if (vacias > 1) return { montos: null, falta, error: 'Poné cuánto va en cada parte (una sola puede quedar vacía: se completa con lo que falta).' }
  if (vacias === 1) {
    if (totalC - suma <= 0) return { montos: null, falta, error: 'Las otras partes ya suman todo el gasto: sacá la parte vacía o corregí los montos.' }
    return { montos: cargadas.map((m) => aPesos(m ?? totalC - suma)), falta, error: null }
  }
  if (suma !== totalC) {
    return { montos: null, falta, error: suma < totalC ? 'Las partes suman menos que el gasto.' : 'Las partes suman más que el gasto.' }
  }
  return { montos: cargadas.map(aPesos), falta, error: null }
}

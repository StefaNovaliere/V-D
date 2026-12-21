import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularResumenes, calcularSaldos, categoriaEquivalente, compromisos, estadoTarjeta, planDeCuotas,
  repartir, repartoValido, resumenDe, resumenVigente, totalDisponible, vencimientoDeResumen,
} from './cuentas.js'
import { plata, plataExacta } from './formato.js'

const visa = { id: 'visa', tipo: 'tarjeta', nombre: 'Visa', moneda: 'ARS', saldo_inicial: 0, fecha_inicial: '2026-12-01', limite: 2000000, dia_cierre: 25, dia_vencimiento: 8, activa: true }
const master = { id: 'master', tipo: 'tarjeta', nombre: 'Master', moneda: 'ARS', saldo_inicial: 0, fecha_inicial: '2026-12-01', limite: null, dia_cierre: 5, dia_vencimiento: 15, activa: true }
const banco = { id: 'banco', tipo: 'banco', nombre: 'Nación', moneda: 'ARS', saldo_inicial: 1000000, fecha_inicial: '2026-12-10', activa: true }
const caja = { id: 'caja', tipo: 'efectivo', nombre: 'Efectivo', moneda: 'ARS', saldo_inicial: 50000, fecha_inicial: '2026-12-10', activa: true }
const usd = { id: 'usd', tipo: 'banco', nombre: 'Caja USD', moneda: 'USD', saldo_inicial: 1000, fecha_inicial: '2026-12-10', activa: true }

test('en qué resumen cae una compra con tarjeta', () => {
  // Cierra el 25 y vence el 8 del mes siguiente.
  assert.equal(resumenDe('2026-12-14', visa), '2027-01')
  assert.equal(resumenDe('2026-12-25', visa), '2027-01')
  assert.equal(resumenDe('2026-12-26', visa), '2027-02')
  // Cierra el 5 y vence el 15 del mismo mes.
  assert.equal(resumenDe('2026-12-03', master), '2026-12')
  assert.equal(resumenDe('2026-12-06', master), '2027-01')
  // Sin días cargados: el mes siguiente.
  assert.equal(resumenDe('2026-12-14', { tipo: 'tarjeta' }), '2027-01')
  assert.equal(vencimientoDeResumen('2027-02', { dia_vencimiento: 31 }), '2027-02-28')
  assert.equal(vencimientoDeResumen('2027-01', visa), '2027-01-08')
  assert.equal(resumenVigente(visa, '2026-12-08'), '2026-12')
  assert.equal(resumenVigente(visa, '2026-12-09'), '2027-01')
})

test('las cuotas suman exactamente el total', () => {
  const plan = planDeCuotas({ monto: 100000, cuotas: 3, primerResumen: '2026-12', tarjeta: visa })
  assert.deepEqual(plan.map((c) => c.monto), [33333.34, 33333.33, 33333.33])
  assert.deepEqual(plan.map((c) => c.resumen), ['2026-12', '2027-01', '2027-02'])
  assert.deepEqual(plan.map((c) => c.fecha), ['2026-12-08', '2027-01-08', '2027-02-08'])
  assert.deepEqual(plan.map((c) => c.numero), [1, 2, 3])
  // Una compra en 12 con 5 ya pagadas: quedan las cuotas 6 a 12.
  const enCurso = planDeCuotas({ monto: 1200000, cuotas: 12, pagadas: 5, primerResumen: '2027-01', tarjeta: visa })
  assert.equal(enCurso.length, 7)
  assert.equal(enCurso[0].numero, 6)
  assert.equal(enCurso[0].resumen, '2027-01')
  assert.equal(enCurso.at(-1).numero, 12)
  assert.equal(enCurso.at(-1).resumen, '2027-07')
  assert.equal(enCurso[0].monto, 100000)
  // En un pago.
  assert.deepEqual(planDeCuotas({ monto: 5000, primerResumen: '2027-01', tarjeta: visa }).map((c) => [c.numero, c.total, c.monto]), [[1, 1, 5000]])
})

test('repartir un gasto entre áreas', () => {
  assert.deepEqual(repartir(65000, [{ pct: 50 }, { pct: 50 }]), [32500, 32500])
  assert.deepEqual(repartir(100000, [{ pct: 33.33 }, { pct: 33.33 }, { pct: 33.34 }]), [33330, 33330, 33340])
  const montos = repartir(100.01, [{ pct: 50 }, { pct: 50 }])
  assert.equal(Math.round((montos[0] + montos[1]) * 100), 10001)
  assert.equal(repartoValido([{ area: 'casa', categoria_id: 'a', pct: 50 }, { area: 'estudio', categoria_id: 'b', pct: 50 }]), true)
  assert.equal(repartoValido([{ area: 'casa', categoria_id: 'a', pct: 60 }, { area: 'estudio', categoria_id: 'b', pct: 50 }]), false)
  assert.equal(repartoValido([{ area: 'casa', categoria_id: 'a', pct: 50 }, { area: 'casa', categoria_id: 'b', pct: 50 }]), false)
  assert.equal(repartoValido([{ area: 'casa', categoria_id: 'a', pct: 100 }]), false)
  const cats = [
    { id: 'ci', area: 'casa', tipo: 'gasto', nombre: 'Internet y cable', clave: 'internet', activa: true },
    { id: 'ei', area: 'estudio', tipo: 'gasto', nombre: 'Internet', clave: 'internet', activa: true },
    { id: 'eo', area: 'estudio', tipo: 'gasto', nombre: 'Otros', clave: 'otros', activa: true },
    { id: 'co', area: 'camiones', tipo: 'gasto', nombre: 'Otros', clave: 'otros', activa: true },
  ]
  assert.equal(categoriaEquivalente(cats[0], 'estudio', cats).id, 'ei')
  assert.equal(categoriaEquivalente(cats[0], 'camiones', cats).id, 'co')
  // El sueldo de la secretaria no es el de la niñera: va a Otros.
  const sueldos = [
    { id: 'es', area: 'estudio', tipo: 'gasto', nombre: 'Sueldo secretaria', clave: 'sueldo', activa: true },
    { id: 'cs', area: 'casa', tipo: 'gasto', nombre: 'Sueldo niñera', clave: 'sueldo', activa: true },
    { id: 'cx', area: 'casa', tipo: 'gasto', nombre: 'Otros', clave: 'otros', activa: true },
  ]
  assert.equal(categoriaEquivalente(sueldos[0], 'casa', sueldos).id, 'cx')
})

test('saldos de cuentas, tarjetas y cheques', () => {
  const cheques = [
    { id: 'q1', tipo: 'emitido', cuenta_id: 'banco', monto: 200000, estado: 'pendiente', fecha_pago: '2026-12-20' },
    { id: 'q2', tipo: 'emitido', cuenta_id: 'banco', monto: 80000, estado: 'cobrado', fecha_pago: '2026-12-12' },
    { id: 'q3', tipo: 'recibido', cuenta_id: null, monto: 300000, estado: 'pendiente', fecha_pago: '2026-12-28', contraparte: 'Gómez' },
  ]
  const movs = [
    { tipo: 'gasto', monto: 100000, fecha: '2026-12-12', cuenta_id: 'banco' },
    { tipo: 'ingreso', monto: 500000, fecha: '2026-12-13', cuenta_id: 'banco' },
    // Anterior a la fecha inicial: ya está dentro del saldo inicial.
    { tipo: 'gasto', monto: 999999, fecha: '2026-12-05', cuenta_id: 'banco' },
    // Con fecha futura: todavía no salió.
    { tipo: 'gasto', monto: 40000, fecha: '2026-12-30', cuenta_id: 'banco' },
    // Cheque sin debitar: no baja el saldo; el debitado sí.
    { tipo: 'gasto', monto: 200000, fecha: '2026-12-20', cuenta_id: 'banco', cheque_id: 'q1' },
    { tipo: 'gasto', monto: 80000, fecha: '2026-12-12', cuenta_id: 'banco', cheque_id: 'q2' },
    { tipo: 'gasto', monto: 20000, fecha: '2026-12-14', cuenta_id: 'caja' },
    // En dólares: en la cuenta pesa el monto original.
    { tipo: 'gasto', monto: 150000, monto_original: 100, moneda: 'USD', fecha: '2026-12-14', cuenta_id: 'usd' },
    // Tarjeta: 3 cuotas, cuentan todas aunque sean futuras.
    { tipo: 'gasto', monto: 30000, fecha: '2027-01-08', cuenta_id: 'visa', resumen: '2027-01' },
    { tipo: 'gasto', monto: 30000, fecha: '2027-02-08', cuenta_id: 'visa', resumen: '2027-02' },
    { tipo: 'gasto', monto: 30000, fecha: '2027-03-08', cuenta_id: 'visa', resumen: '2027-03' },
    { tipo: 'gasto', monto: 50000, fecha: '2026-12-08', cuenta_id: 'visa', resumen: '2026-12' },
  ]
  const transferencias = [
    // Extracción y compra de dólares.
    { fecha: '2026-12-13', origen_id: 'banco', destino_id: 'caja', monto: 30000, monto_destino: 30000 },
    { fecha: '2026-12-14', origen_id: 'banco', destino_id: 'usd', monto: 150000, monto_destino: 100 },
    // Pago parcial del resumen de diciembre.
    { fecha: '2026-12-08', tipo: 'pago_tarjeta', origen_id: 'banco', destino_id: 'visa', monto: 20000, monto_destino: 20000, resumen: '2026-12' },
  ]
  const cuentas = [visa, banco, caja, usd]
  const s = calcularSaldos(cuentas, movs, transferencias, cheques, '2026-12-15')
  // El pago del 8/12 es anterior a la fecha inicial del banco: no lo toca.
  assert.equal(s.banco.saldo, 1000000 - 100000 + 500000 - 80000 - 30000 - 150000)
  assert.equal(s.banco.cheques_pendientes, 200000)
  assert.equal(s.caja.saldo, 50000 - 20000 + 30000)
  assert.equal(s.usd.saldo, 1000 - 100 + 100)
  assert.equal(s.visa.saldo, 140000 - 20000)

  const resumenes = calcularResumenes(cuentas, movs, '2026-01')
  assert.equal(resumenes.find((r) => r.resumen === '2027-01').total, 30000)
  const e = estadoTarjeta(visa, s.visa.saldo, resumenes, '2026-12-15')
  assert.equal(e.resumen, '2027-01')
  assert.equal(e.vence, '2027-01-08')
  assert.equal(e.total, 30000)
  // Quedaron 30.000 de diciembre sin pagar: se arrastran al de enero.
  assert.equal(e.arrastre, 30000)
  assert.equal(e.aPagar, 60000)
  assert.equal(e.cuotasFuturas, 60000)
  assert.equal(e.disponible, 2000000 - 120000)
  assert.equal(estadoTarjeta(master, 0, [], '2026-12-15').disponible, null)

  const t = totalDisponible(cuentas, s)
  assert.equal(t.ARS, s.banco.saldo + s.caja.saldo)
  assert.equal(t.USD, 1000)
  assert.equal(t.deudaTarjetas, 120000)

  const c = compromisos(cuentas, s, resumenes, cheques, '2026-12-15')
  // Lo de diciembre que quedó sin pagar va aparte y vencido; lo de enero, en su fecha.
  assert.deepEqual(c.map((x) => x.clase), ['tarjeta', 'cheque_emitido', 'cheque_recibido', 'tarjeta'])
  assert.deepEqual([c[0].monto, c[0].fecha, c[0].dias < 0], [30000, '2026-12-08', true])
  assert.equal(c[3].monto, 30000)
  assert.equal(c[2].titulo, 'Cheque de Gómez')
})

test('plata en dólares', () => {
  assert.equal(plata(1200, { moneda: 'USD' }), 'US$ 1.200')
  assert.equal(plataExacta(1200.5, { moneda: 'USD' }), 'US$ 1.200,50')
  assert.equal(plata(1200), '$ 1.200')
})

test('perfiles de entrada: nombre y email interno', async () => {
  const { leerPerfiles } = await import('./perfiles.js')
  assert.deepEqual(leerPerfiles(' Ana:Ana@Cuentas.familia , Pablo:pablo@cuentas.familia '), [
    { nombre: 'Ana', email: 'ana@cuentas.familia' },
    { nombre: 'Pablo', email: 'pablo@cuentas.familia' },
  ])
  assert.deepEqual(leerPerfiles(undefined), [])
  assert.deepEqual(leerPerfiles('Ana, :x@y, Pablo:sin-arroba'), [])
})

test('plata de los camiones: mueve saldos sin tocar el balance', async () => {
  const { calcularSaldos, plataDeCamiones } = await import('./cuentas.js')
  const banco = { id: 'b', tipo: 'banco', moneda: 'ARS', saldo_inicial: 100000, fecha_inicial: '2027-01-01' }
  const caja = { id: 'e', tipo: 'efectivo', moneda: 'ARS', saldo_inicial: 0, fecha_inicial: '2027-01-01' }
  const movs = [
    { area: 'camiones', origen: 'mis_cargas', tipo: 'ingreso', monto: 2000000, fecha: '2027-01-14' },
    { area: 'camiones', origen: 'mis_cargas', tipo: 'gasto', monto: 300000, fecha: '2027-01-14' },
    { area: 'camiones', origen: 'mis_cargas', tipo: 'gasto', monto: 100000, fecha: '2027-02-03' },
  ]
  const pases = [
    { tipo: 'cobro_camiones', fecha: '2027-01-20', origen_id: null, destino_id: 'b', monto: 500000, monto_destino: 500000 },
    { tipo: 'pago_camiones', fecha: '2027-02-04', origen_id: 'e', destino_id: null, monto: 100000, monto_destino: 100000 },
  ]
  const cheques = [
    // Cambiado por efectivo.
    { id: 'q1', tipo: 'recibido', de_camiones: true, estado: 'cobrado', cuenta_id: 'e', monto: 700000, fecha_pago: '2027-02-28', fecha_estado: '2027-02-01' },
    // En cartera: cuenta como anotado pero todavía no está en ninguna cuenta.
    { id: 'q2', tipo: 'recibido', de_camiones: true, estado: 'pendiente', cuenta_id: null, monto: 300000, fecha_pago: '2027-03-10' },
    // Rechazado: no cuenta.
    { id: 'q3', tipo: 'recibido', de_camiones: true, estado: 'rechazado', cuenta_id: null, monto: 999, fecha_pago: '2027-03-10' },
    // Cheque propio por un service, ya debitado.
    { id: 'q4', tipo: 'emitido', de_camiones: true, estado: 'cobrado', cuenta_id: 'b', monto: 50000, fecha_pago: '2027-02-10', fecha_estado: '2027-02-10' },
  ]
  const s = calcularSaldos([banco, caja], [], pases, cheques, '2027-02-15')
  assert.equal(s.b.saldo, 100000 + 500000 - 50000)
  assert.equal(s.e.saldo, 700000 - 100000)
  // Enero: dejaron 1.700.000. Entró la transferencia (500.000) y el cheque en
  // cartera de marzo, que es por los viajes de enero (300.000).
  const ene = plataDeCamiones(movs, pases, [...cheques.slice(0, 1), { ...cheques[1], mes_camiones: '2027-01' }, ...cheques.slice(2)], '2027-01')
  assert.equal(ene.dejaron, 1700000)
  assert.equal(ene.entro, 500000 + 300000)
  assert.equal(ene.salio, 0)
  assert.equal(ene.falta, 900000)
  // Febrero: dejaron −100.000; entró el cheque cambiado (700.000); salieron 100.000 + 50.000.
  const feb = plataDeCamiones(movs, pases, cheques, '2027-02')
  assert.equal(feb.dejaron, -100000)
  assert.equal(feb.entro, 700000)
  assert.equal(feb.salio, 150000)
  assert.equal(feb.falta, -100000 - 700000 + 150000)
  // Sin mes_camiones, un cheque cuenta en el mes en que lo anotaron (o el de cobro).
  assert.equal(plataDeCamiones(movs, pases, cheques, '2027-03').entro, 300000)
})

test('pagar en partes: los montos tienen que sumar el gasto', async () => {
  const { montosDelPago } = await import('./cuentas.js')
  assert.deepEqual(montosDelPago(900000, [450000, 250000, 200000]).montos, [450000, 250000, 200000])
  // Una vacía se completa con lo que falta.
  const r = montosDelPago(900000, [450000, null, 200000])
  assert.deepEqual(r.montos, [450000, 250000, 200000])
  assert.equal(r.falta, 250000)
  // Centavos.
  assert.deepEqual(montosDelPago(100.1, [33.37, null]).montos, [33.37, 66.73])
  assert.match(montosDelPago(900000, [450000, 250000]).error, /menos/)
  assert.match(montosDelPago(900000, [450000, 500000]).error, /más/)
  assert.equal(montosDelPago(900000, [450000, 500000]).falta, -50000)
  assert.match(montosDelPago(900000, [null, null, 1]).error, /una sola/)
  assert.match(montosDelPago(900000, [900000, null]).error, /ya suman/)
  assert.match(montosDelPago(900000, [900000]).error, /al menos dos/)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faltaEnPartes, parteNueva, partesParaGuardar } from './pagoEnPartes.js'

const cuentas = [
  { id: 'banco', tipo: 'banco', moneda: 'ARS', activa: true },
  { id: 'visa', tipo: 'tarjeta', moneda: 'ARS', activa: true },
  { id: 'efectivo', tipo: 'efectivo', moneda: 'ARS', activa: true },
]

test('cada parte va con su medio, sus cuotas o su cheque', () => {
  const partes = [
    { ...parteNueva({ cuentaId: 'efectivo', cheque: false }) },
    { ...parteNueva({ cuentaId: 'visa', cheque: false }), cuotasTexto: '3' },
    { ...parteNueva({ cuentaId: 'banco', cheque: true }), cheque: { numero: '123', fecha_pago: '2027-01-10' } },
  ]
  assert.equal(faltaEnPartes(partes, cuentas), null)
  assert.deepEqual(partesParaGuardar(partes, [100, 200, 300], cuentas), [
    { monto: 100, cuenta_id: 'efectivo', cuotas: 1, cheque: null },
    { monto: 200, cuenta_id: 'visa', cuotas: 3, cheque: null },
    { monto: 300, cuenta_id: 'banco', cuotas: 1, cheque: { numero: '123', fecha_pago: '2027-01-10', contraparte: '', banco: '' } },
  ])
})

test('avisa qué parte está incompleta', () => {
  assert.match(faltaEnPartes([parteNueva({ cuentaId: 'efectivo', cheque: false }), parteNueva()], cuentas), /Parte 2: elegí con qué/)
  assert.match(faltaEnPartes([parteNueva({ cuentaId: 'efectivo', cheque: true })], cuentas), /Parte 1: elegí de qué cuenta de banco/)
  assert.match(faltaEnPartes([parteNueva({ cuentaId: 'banco', cheque: true })], cuentas), /Parte 1: poné para qué fecha/)
  // Las cuotas solo valen con tarjeta.
  const p = { ...parteNueva({ cuentaId: 'banco', cheque: false }), cuotasTexto: '6' }
  assert.equal(partesParaGuardar([p], [10], cuentas)[0].cuotas, 1)
})

// Parte 7: cuentas, pases de plata y corregir el saldo.
export default {
  id: '07-cuentas',
  parte: 7,
  titulo: 'Cuentas y pases de plata',
  desde: '06c-buscar-corregir',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Cuentas', 'Cuentas: cuánta plata hay en cada lado.', { despues: 1200 })
    await t.tocar('css=main button:text-is("Pasar plata")', 'Para mover plata entre cuentas propias o sacar del cajero: "Pasar plata".')
    await t.elegir('css=[role=dialog] select >> nth=0', 'Galicia', 'De dónde sale…', { despues: 0 })
    await t.elegir('css=[role=dialog] select >> nth=1', 'Efectivo', '…a dónde entra…', { despues: 0 })
    await t.escribir('lbl=Monto', '100000', '…y cuánto.', { despues: 0 })
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar. No es gasto ni ingreso: solo mueve la plata.')
    await t.tocar('css=main a:has-text("Banco Galicia · Cuenta corriente")', 'Tocá una cuenta para ver sus movimientos.', { despues: 1500 })
    await t.tocar('css=main button:text-is("Corregir saldo")', 'Si no coincide con el banco: "Corregir saldo".')
    await t.escribir('lbl=Saldo real', '4700000', 'El saldo que dice el banco.', { despues: 0 })
    await t.tocar('css=[role=dialog] button[type=submit]', 'Corregir.')
  },
}

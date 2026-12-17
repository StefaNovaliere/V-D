// Parte 4: la guía de primeros pasos. Paso 1: el efectivo y las cuentas de banco.
export default {
  id: '04a-guia-cuentas',
  parte: 4,
  titulo: 'Primeros pasos: efectivo y bancos',
  desde: '03-quien-sos',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.tocar('css=main p a', 'La guía de primeros pasos les dice qué cargar. Tocá acá.', { despues: 1200 })
    await t.tocar('Poner cuánto hay', 'Paso 1: el efectivo. "Poner cuánto hay".')
    await t.escribir('lbl=Saldo real', '85000', 'La plata que tienen hoy.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Corregir.')
    await t.tocar('Agregar otra', 'Cada cuenta de banco: "Agregar otra".')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Banco Nación"]', 'Banco Nación', 'El banco…')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Nación sueldos"]', 'Nación', '…un nombre corto…')
    await t.elegir('css=[role=dialog] select', 'Cuenta corriente', '…el tipo…')
    await t.escribir('lbl=Saldo de hoy', '1250000', '…y el saldo de hoy. Desde ahí la app suma y resta sola.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
  },
}

// Parte 4: tarjetas, marcar los pasos que no corresponden y cerrar la guía.
// Los demás pasos (gastos fijos, sueldos, Mis Cargas, avisos) llevan a
// pantallas que se muestran en su propia parte.
export default {
  id: '04b-guia-tarjetas',
  parte: 4,
  titulo: 'Primeros pasos: tarjetas y el resto de la guía',
  desde: '04a-guia-cuentas',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.tocar('Agregar una tarjeta', 'Paso 2: las tarjetas. "Agregar una tarjeta".')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Banco Galicia"]', 'Banco Nación', 'El banco…', { despues: 0 })
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Visa Galicia"]', 'Visa Nación', '…el nombre…', { despues: 0 })
    await t.escribir('lbl=Límite de compra', '2000000', '…el límite…', { despues: 0 })
    await t.elegir('lbl=Cierra el día', '23', '…y el cierre y vencimiento, que están en el resumen.', { despues: 0 })
    await t.elegir('lbl=Vence el día', '5', '')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    await t.mostrar('css=main ol', 'Siguen los demás pasos: cuotas, cheques, dólares, gastos fijos, sueldos, camiones y avisos. Cada uno se ve en su parte.')
    await t.abrirPaso(4)
    await t.tocar('No hay ninguno', 'Si un paso no les corresponde, se marca y la guía sigue.')
    await t.cartel('Nada es obligatorio: pueden usar la app aunque falten pasos. La guía queda en Ajustes.')
  },
}

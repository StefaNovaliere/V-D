// Parte 4: tarjetas de crédito, y marcar pasos que no corresponden.
export default {
  id: '04b-guia-tarjetas',
  parte: 4,
  titulo: 'Primeros pasos: tarjetas',
  desde: '04a-guia-cuentas',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.mostrar('css=ol > li:nth-child(2)', 'Paso 2: las tarjetas de crédito. La guía abre sola el paso que sigue.')
    await t.tocar('Agregar una tarjeta', 'Tocá "Agregar una tarjeta".')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Banco Galicia"]', 'Banco Nación', 'El banco o la emisora.')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Visa Galicia"]', 'Visa Nación', 'Un nombre para reconocerla.')
    await t.escribir('lbl=Límite de compra', '2000000', 'El límite: así la app muestra cuánto queda disponible.')
    await t.elegir('lbl=Cierra el día', '23', 'El día de cierre del resumen…')
    await t.elegir('lbl=Vence el día', '5', '…y el día de vencimiento. Están en cualquier resumen.')
    await t.elegir('lbl=El resumen se paga desde', 'Nación', 'De qué cuenta suelen pagarla.')
    await t.escribir('lbl=Deuda que ya tiene', '150000', 'Si ya deben algo que no van a cargar compra por compra, va acá.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    await t.mostrar('css=ol > li:nth-child(3)', 'Con una tarjeta aparece este paso: las compras en cuotas que ya venían pagando.')
    await t.tocar('css=ol > li:nth-child(3) button[aria-expanded]', 'Tocá el paso para abrirlo.')
    await t.tocar('Cargar una de Visa Nación', 'Carguen cada compra en cuotas que todavía están pagando.')
    await t.escribir('css=main input[inputmode=decimal]', '1200000', 'El total de la compra.')
    await t.tocar('css=main button:has-text("Ver las")', 'La categoría. Si no está entre las primeras, "Ver las categorías" las muestra todas.')
    await t.tocar('Salidas y viajes', 'Por ejemplo, unas vacaciones.')
    await t.tocar('css=main button[aria-pressed]:text-is("12")', 'En cuántas cuotas.')
    await t.mostrar('lbl=Es una compra de antes', 'Como es una compra de antes, esto ya viene prendido.')
    await t.escribir('css=main label:has-text("Cuotas que ya pagué") input', '4', 'Cuántas cuotas ya pagaron.')
    await t.mostrar('css=main p:has-text("Quedan cargadas")', 'La app muestra las cuotas que faltan y en qué resumen cae cada una.')
    await t.escribir('css=main input[placeholder="Ej.: compra del mes"]', 'Vacaciones', 'Una nota para acordarse qué fue.')
    await t.tocar('css=main button[type=submit]', 'Guardar.', { despues: 2200 })
    await t.mostrar('css=ol > li:nth-child(3)', 'Este paso no se completa solo: cuando cargaron todas, lo marcan.')
    await t.tocar('Ya las cargamos', 'Tocá "Ya las cargamos".')
    await t.mostrar('css=ol > li:nth-child(4)', 'Paso 4: los cheques que hoy están dando vueltas.')
    await t.tocar('No hay ninguno', 'Si un paso no les corresponde, se marca y la guía sigue. Los cheques se ven en su parte.')
    await t.tocar('css=ol > li:nth-child(4) button[aria-expanded]', 'Para ver qué pasó, abrimos el paso de nuevo.')
    await t.mostrar('css=ol > li:nth-child(4)', 'Queda "Marcado como resuelto". Si cambian de idea: "Volver a dejarlo pendiente".')
  },
}

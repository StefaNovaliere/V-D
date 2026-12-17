// Parte 8: tarjetas de crédito. Compra en cuotas, Plan Z, resúmenes y pagar.
const MAS = 'css=[aria-label="Cargar un gasto o un ingreso"]'
const RES = 'css=main :is(section,.tarjeta,.panel):has(h2:has-text("Resúmenes"))'
export default {
  id: '08-tarjetas',
  parte: 8,
  titulo: 'Tarjetas de crédito',
  desde: '07-cuentas',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.tocar(MAS, 'Una compra con tarjeta se carga con el +.')
    await t.escribir('css=form input[inputmode=decimal]', '720000', 'El total.', { despues: 0 })
    await t.categoria('Colegio', 'La categoría.')
    await t.tocar('css=form button[aria-pressed]:text-is("Visa Galicia")', 'La tarjeta.')
    await t.tocar('css=form button[aria-pressed]:text-is("6")', 'Las cuotas. Con Naranja aparece también Plan Z.')
    await t.mostrar('css=form p:has-text("Quedan cargadas")', 'La app reparte las cuotas en los resúmenes que vienen.')
    await t.mostrar('lbl=Es una compra de antes', 'Si es una compra vieja con cuotas ya pagadas, se prende esto.')
    await t.tocar('css=form button[type=submit]', 'Guardar.', { despues: 1800 })
    await t.pestana('Cuentas', 'En Cuentas…', { despues: 1000 })
    await t.tocar('css=main a:has-text("Visa Galicia")', '…tocá la tarjeta.', { despues: 1500 })
    await t.mostrar(RES, 'Sus resúmenes. Tocando uno se ve qué trae.')
    await t.tocar(`${RES} button:text-is("Pagar")`, 'Cuando lo pagan: "Pagar".')
    await t.mostrar('css=[role=dialog] [role=radiogroup][aria-label="Cuánto pagaron"]', 'Todo, otro monto (por ejemplo el mínimo) o nada. Si trajo intereses, se anotan acá.')
    await t.elegir('lbl=De qué cuenta salió', 'Galicia', 'De qué cuenta salió.', { despues: 0 })
    await t.tocar('css=[role=dialog] button[type=submit]', 'Anotar el pago.', { despues: 1500 })
  },
}

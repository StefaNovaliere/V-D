// Parte 9: cheques, los que dimos y los que nos dieron: cargar y qué pasa después.
// Al guardar uno, la pantalla vuelve a "Los que dimos".
const fila = (texto) => `css=main li:has-text("${texto}") >> nth=0`
export default {
  id: '09-cheques',
  parte: 9,
  titulo: 'Cheques',
  desde: '08-tarjetas',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Más', 'Los cheques están en "Más".')
    await t.tocar('css=[role=dialog] a:has-text("Cheques")', '', { despues: 1500 })
    await t.mostrar('css=main [role=radiogroup]', 'Los que dimos y los que nos dieron.')
    await t.tocar('css=main [role=radio]:has-text("nos dieron")', '')
    await t.tocar('css=main a:has-text("Me pagaron con un cheque")', 'Para cargar uno: "Me pagaron con un cheque".', { despues: 1500 })
    await t.escribir('css=form input[inputmode=decimal]', '400000', 'Monto…', { despues: 0 })
    await t.categoria('Honorarios', 'categoría…')
    await t.escribir('css=form input[placeholder="Ej.: Banco Macro"]', 'Banco Credicoop', 'banco…', { despues: 0 })
    await t.fecha('css=form label:has-text("Se cobra desde") input', '2027-01-15', 'y desde cuándo se cobra.', { despues: 0 })
    await t.escribir('css=form label:has-text("Quién lo entregó") input', 'Cliente de ejemplo', '', { despues: 0 })
    await t.tocar('css=form button[type=submit]', 'Guardar.', { despues: 1800 })
    await t.tocar(fila('Herrería Sosa'), 'Tocá un cheque para ver qué se puede hacer.')
    await t.mostrar('css=[role=dialog]', 'Marcarlo debitado, si vino rechazado, anularlo, cambiar datos o borrarlo.')
    await t.tocar('css=[role=dialog] button:text-is("Ya se debitó")', 'Cuando sale del banco: "Ya se debitó"…')
    await t.tocar('css=[role=dialog] button:text-is("Marcar como debitado")', '…y ahí baja el saldo.', { despues: 1500 })
    await t.cartel('Los que les dieron se marcan igual: "Ya lo cobramos" o "Lo entregamos a un tercero".')
  },
}

// Parte 8: tarjetas de crédito. Compras en cuotas, Plan Z (con una Naranja),
// resúmenes, disponible y pagar el resumen.
const MAS = 'css=[aria-label="Cargar un gasto o un ingreso"]'
const DLG = 'css=[role=dialog]'
const CERRAR = 'css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]'
export default {
  id: '08-tarjetas',
  parte: 8,
  titulo: 'Tarjetas de crédito',
  desde: '07-cuentas',
  async correr(t) {
    await t.ir('/cuentas')
    await t.comenzar()
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Tarjetas de crédito"))', 'Cada tarjeta: cuánto queda disponible, cuánto deben en total y el próximo resumen.')
    // Una Naranja, para mostrar el Plan Z.
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Tarjetas de crédito")) button:text-is("Agregar")', 'Agregamos otra tarjeta.')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Banco Galicia"]', 'Naranja', 'La emisora.')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Visa Galicia"]', 'Naranja', 'El nombre.')
    await t.escribir('lbl=Límite de compra', '1500000', 'El límite.')
    await t.elegir('lbl=Cierra el día', '20', 'Cierre…')
    await t.elegir('lbl=Vence el día', '10', '…y vencimiento.')
    await t.elegir('lbl=El resumen se paga desde', 'Galicia', 'Desde qué cuenta se paga.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 1800 })
    // Compra en Plan Z
    await t.tocar(MAS, 'Una compra con tarjeta se carga con el +, como cualquier gasto.')
    await t.escribir('css=form input[inputmode=decimal]', '450000', 'El total de la compra.')
    await t.categoria('Ropa', 'Ropa.')
    await t.tocar('css=form button[aria-pressed]:text-is("Naranja")', 'Con qué se pagó: la Naranja.')
    await t.mostrar('css=form div:has(> div > *:text-is("Cuotas"))', 'Aparecen las cuotas: 1 pago, 3, 6, 12, 18 o la cantidad que escriban.')
    await t.tocar('css=form button:text-is("Plan Z")', 'Con Naranja aparece Plan Z.')
    await t.mostrar('css=form p:has-text("Plan Z:")', 'Queda en 3 cuotas sin interés. Si al final la pagan en 1 o 2, se anota ese pago.')
    await t.mostrar('css=form label:has-text("entra en el resumen de")', 'En qué resumen entra la primera cuota: la app lo calcula con el día de cierre.')
    await t.tocar('css=form button[type=submit]', 'Guardar.', { despues: 2200 })
    // Compra en 6 cuotas con la Visa
    await t.tocar(MAS, 'Otra, en 6 cuotas con la Visa.')
    await t.escribir('css=form input[inputmode=decimal]', '720000', 'El total.')
    await t.categoria('Colegio', 'La categoría.')
    await t.tocar('css=form button[aria-pressed]:text-is("Visa Galicia")', 'La Visa.')
    await t.tocar('css=form button[aria-pressed]:text-is("6")', '6 cuotas.')
    await t.mostrar('css=form p:has-text("Quedan cargadas")', 'La app reparte las cuotas en los resúmenes que vienen.')
    await t.mostrar('lbl=Es una compra de antes', 'Si la compra es vieja y ya pagaron cuotas, se prende esto.')
    await t.tocar('css=form button[type=submit]', 'Guardar.', { despues: 2200 })
    // La tarjeta por dentro
    await t.pestana('Cuentas', 'Volvamos a Cuentas.', { despues: 1800 })
    await t.tocar('css=main a:has-text("Visa Galicia")', 'Tocá la tarjeta.', { despues: 2000 })
    await t.mostrar('css=main section.panel.space-y-3', 'Disponible, deuda total y las acciones de la tarjeta.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Resúmenes"))', 'Los resúmenes: el próximo, los que vienen y los anteriores.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Resúmenes")) button:has-text("Febrero")', 'Tocá un resumen para ver qué trae.')
    await t.mostrar(DLG, 'Cada compra o cuota que entra en ese resumen.')
    await t.tocar(CERRAR, 'Cerrar.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Compras y pagos"))', 'Abajo, las compras y los pagos.')
    // Pagar el resumen
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Resúmenes")) button:text-is("Pagar")', 'Cuando pagan el resumen: "Pagar".')
    await t.tocar('lbl=El resumen trajo intereses o cargos', 'Si el resumen trajo intereses, sellos o cargos, se prende esto…')
    await t.escribir('lbl=Cuánto, en total', '12500', '…y se pone el total. Queda como gasto.')
    await t.mostrar('css=[role=dialog] [role=radiogroup][aria-label="A qué área va ese gasto"]', 'De qué área es ese gasto.')
    await t.mostrar('css=[role=dialog] [role=radiogroup][aria-label="Cuánto pagaron"]', 'Cuánto pagaron: todo, otro monto o nada.')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Otro monto")', '"Otro monto" si pagaron una parte, por ejemplo el mínimo.')
    await t.mostrar('lbl=Monto pagado', 'Se escribe cuánto. Lo que queda pasa al resumen siguiente.')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Nada")', '"Nada" sirve para cargar solo los intereses.')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Todo")', 'Esta vez pagan todo.')
    await t.elegir('lbl=De qué cuenta salió', 'Galicia', 'De qué cuenta salió la plata.')
    await t.mostrar('lbl=Fecha del pago', 'La fecha del pago.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Anotar el pago.', { despues: 2200 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Resúmenes"))', 'El resumen queda pagado y la deuda baja.')
  },
}

// Parte 10: gastos fijos y vencimientos. Pagar, lo que viene, lo vencido,
// editar, pausar, los impuestos y borrar.
const DLG = 'css=[role=dialog]'
const CERRAR = 'css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]'
const fila = (texto) => `css=main li:has-text("${texto}") button >> nth=0`
export default {
  id: '10-vencimientos',
  parte: 10,
  titulo: 'Gastos fijos y vencimientos',
  desde: '09-cheques',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Vence', 'La pestaña "Vence": todo lo que hay que pagar o cobrar.', { despues: 2000 })
    await t.mostrar('css=main div.panel >> nth=0', 'Cuánto hay que pagar y cobrar en los próximos 30 días.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Estos siete días"))', 'Lo que vence esta semana está marcado en color, con los días que faltan.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Más adelante"))', 'Más abajo, lo que viene: gastos fijos, resúmenes de tarjeta, cheques y sueldos.')
    // Pagar
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Estos siete días")) button:text-is("Pagar") >> nth=0', 'Para pagar algo: "Pagar".')
    await t.mostrar('lbl=Monto pagado', 'Viene con el monto de siempre. Si este mes fue otro, se cambia.')
    await t.mostrar('lbl=Fecha de pago', 'La fecha del pago.')
    await t.tocar('css=[role=dialog] button[aria-pressed]:text-is("Efectivo")', 'Con qué se pagó.')
    await t.tocar('css=[role=dialog] button[type=submit]', '"Cargar el pago". Queda como gasto y el vencimiento pasa al mes siguiente.', { despues: 2200 })
    // Editar y dejarlo vencido
    await t.tocar(fila('Aportes casas particulares'), 'Tocando cualquier vencimiento…')
    await t.mostrar(DLG, '…se puede pagar ahora o editarlo.')
    await t.tocar('css=[role=dialog] button:text-is("Editar")', '"Editar".')
    await t.fecha('lbl=Próximo vencimiento', '2026-12-26', 'Cambiamos la fecha a unos días atrás, para ver qué pasa si se pasa.')
    await t.mostrar('lbl=Es un vencimiento impositivo', 'Acá se marca si es un impuesto.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2200 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Ya vencieron"))', 'Lo que se pasó queda arriba de todo, en "Ya vencieron", hasta que lo paguen.')
    // Pausar
    await t.tocar(fila('Monotributo'), 'Si un gasto fijo deja de pagarse por un tiempo…')
    await t.tocar('css=[role=dialog] button:text-is("Editar")', '"Editar"…')
    await t.tocar('lbl=Activo', '…y se apaga "Activo". Queda pausado, sin avisar.')
    await t.mostrar('css=[role=dialog] button:text-is("Borrar vencimiento")', 'Si ya no va más, "Borrar vencimiento". Los pagos ya cargados quedan.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2200 })
    await t.tocar('css=main button:has-text("pausado")', 'Los pausados quedan abajo de todo.')
    await t.tocar('css=main li:has-text("Monotributo") button >> nth=0', 'Para volver a activarlo, se toca…')
    await t.tocar('lbl=Activo', '…y se prende "Activo".')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2000 })
    // Filtros e impuestos
    await t.arriba()
    await t.tocar('css=main [role=radio]:has-text("Gastos fijos")', 'Arriba se filtra: solo gastos fijos…')
    await t.tocar('css=main [role=radio]:has-text("Tarjetas y cheques")', '…tarjetas y cheques…')
    await t.tocar('css=main [role=radio]:has-text("Impuestos")', '…o impuestos.')
    await t.mostrar('css=main div:has(> p:has-text("Las fechas cambian"))', 'Para los impuestos hay atajos. Las fechas las da el contador o ARCA.')
    await t.tocar('css=main button.chip:not([role=radio]):text-is("Aportes casas particulares")', 'Un atajo abre el formulario ya completado. Solo falta la fecha y el monto.')
    await t.mostrar(DLG, 'Es el mismo formulario de "Nuevo", el botón de arriba a la derecha.')
    await t.tocar(CERRAR, 'Cerramos.')
    await t.tocar('css=main [role=radio]:has-text("Todos")', 'Y volvemos a ver todos.')
  },
}

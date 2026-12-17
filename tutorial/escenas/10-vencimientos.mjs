// Parte 10: gastos fijos y vencimientos: ver, pagar, cargar uno nuevo.
const SEC = (h) => `css=main :is(section,.tarjeta,.panel):has(h2:has-text("${h}"))`
export default {
  id: '10-vencimientos',
  parte: 10,
  titulo: 'Gastos fijos y vencimientos',
  desde: '09-cheques',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Vence', '"Vence": todo lo que hay que pagar o cobrar, por fecha.', { despues: 1200 })
    await t.mostrar(SEC('Estos siete días'), 'Lo de esta semana, en color. Lo vencido queda arriba hasta que lo paguen.')
    await t.tocar(`${SEC('Estos siete días')} button:text-is("Pagar") >> nth=0`, 'Para pagarlo: "Pagar".')
    await t.tocar('css=[role=dialog] button[aria-pressed]:text-is("Efectivo")', 'Viene con el monto. Elegí con qué se pagó…')
    await t.tocar('css=[role=dialog] button[type=submit]', '…y listo: queda como gasto y pasa al mes que viene.', { despues: 1500 })
    await t.tocar('rol=button:Nuevo', 'Para un gasto fijo nuevo: "Nuevo".')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Seguro del auto"]', 'Alquiler', 'El nombre…', { despues: 0 })
    await t.elegir('css=[role=dialog] select[aria-label="Categoría"]', 'Alquiler', '', { despues: 0 })
    await t.escribir('lbl=Monto de cada pago', '450000', '…el monto…', { despues: 0 })
    await t.fecha('lbl=Próximo vencimiento', '2027-01-10', '…y cuándo vence.', { despues: 0 })
    await t.mostrar('css=[role=dialog] [role=switch][aria-label="Que se cargue solo cuando vence"]', 'Prendido, se carga solo. Apagado, la app avisa y lo pagan a mano.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar. Tocándolo después se edita, se pausa o se borra.', { despues: 1500 })
  },
}

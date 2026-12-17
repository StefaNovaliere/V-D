// Parte 6: la lista de movimientos, buscar, la ficha, corregir y borrar.
export default {
  id: '06c-buscar-corregir',
  parte: 6,
  titulo: 'Movimientos: buscar y corregir',
  desde: '06a-cargar',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Movim.', '"Movim." tiene todo lo del mes.', { despues: 1200 })
    await t.mostrar('css=main [role=radiogroup][aria-label="Área"]', 'Se filtra por área, se busca, y "Más filtros" tiene más opciones.')
    await t.tocar('css=main li:has-text("Remedios") a, main a:has-text("Remedios")', 'Tocá un movimiento para ver su ficha.', { despues: 1500 })
    await t.tocar('rol=button:Editar', 'Para corregirlo, "Editar".')
    await t.escribir('css=form input[inputmode=decimal]', '21500', 'Cambiá lo que haga falta…', { despues: 0 })
    await t.tocar('css=form button[type=submit]', '…y guardá.', { despues: 1500 })
    await t.mostrar('css=main button:has-text("Borrar movimiento")', 'Y acá se borra. Siempre pide confirmar.')
  },
}

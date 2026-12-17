// Parte 6: la lista de movimientos, buscar, filtrar, la ficha, corregir y borrar.
export default {
  id: '06c-buscar-corregir',
  parte: 6,
  titulo: 'Movimientos: buscar, corregir y borrar',
  desde: '06b-mas-opciones',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Movim.', 'La pestaña "Movim." tiene todos los movimientos del mes.', { despues: 2000 })
    await t.mostrar('css=main [role=radiogroup][aria-label="Área"]', 'Arriba se filtra por área.')
    await t.tocar('css=main [role=radiogroup][aria-label="Área"] [role=radio]:has-text("Estudio")', 'Por ejemplo, solo el estudio.')
    await t.tocar('css=main [role=radiogroup][aria-label="Área"] [role=radio]:has-text("Todo")', 'Y de nuevo todo.')
    await t.escribir('lbl=Buscar en los movimientos', 'super', 'El buscador encuentra por nota, categoría o monto.')
    await t.mostrar('css=main button:has-text("también en los otros meses")', 'Busca en el mes elegido. Este botón busca en todos los meses.')
    await t.tocar('css=main button:has-text("también en los otros meses")', 'Tocalo.', { despues: 2200 })
    await t.escribir('lbl=Buscar en los movimientos', '', 'Borramos la búsqueda.')
    await t.tocar('css=main button:has-text("Más filtros")', '"Más filtros": por tipo, categoría, medio de pago y quién lo cargó.')
    await t.elegir('lbl=Gastos o ingresos', { index: 1 }, 'Solo gastos o solo ingresos…')
    await t.elegir('lbl=Categoría', { index: 1 }, '…una categoría…')
    await t.elegir('lbl=Gastos o ingresos', { index: 0 }, '')
    await t.elegir('lbl=Medio de pago', 'Visa Galicia', 'Por ejemplo, solo lo de la Visa.')
    await t.elegir('lbl=Quién lo cargó', { index: 1 }, 'O solo lo que cargó uno de los dos.')
    await t.tocar('Quitar filtros', '"Quitar filtros" vuelve a mostrar todo.')
    await t.tocar('css=main li:has-text("Remedios") a, main a:has-text("Remedios")', 'Tocá un movimiento para ver su ficha.', { despues: 2000 })
    await t.mostrar('css=main', 'La ficha muestra todo, solo para leer: así no se cambia nada sin querer.', { ms: 3000 })
    await t.tocar('rol=button:Editar', 'Para corregirlo: "Editar".')
    await t.escribir('css=form input[inputmode=decimal]', '21500', 'Cambiá lo que haga falta, por ejemplo el monto.')
    await t.tocar('css=form button[type=submit]', '"Guardar cambios".', { despues: 2200 })
    await t.mostrar('css=main', 'La ficha ya muestra el monto nuevo.', { ms: 2200 })
    await t.tocar('Borrar movimiento', 'Para borrarlo: "Borrar movimiento".')
    await t.mostrar('css=main button:has-text("Sí, borrar")', 'Pide confirmar. En una compra en cuotas deja elegir si se borra una cuota o la compra entera.')
    await t.tocar('No, dejarlo', 'Esta vez lo dejamos.')
  },
}

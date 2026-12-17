// Parte 13: Ajustes. Accesos, categorías, pesos y dólares, Mis Cargas,
// avisos, la familia y quiénes usan la cuenta.
const DLG = 'css=[role=dialog]'
export default {
  id: '13-ajustes',
  parte: 13,
  titulo: 'Ajustes',
  desde: '12-camiones',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Más', 'Ajustes está en "Más".')
    await t.tocar('css=[role=dialog] a:has-text("Ajustes")', 'Tocá Ajustes.', { despues: 2000 })
    await t.mostrar('css=main div.tarjeta >> nth=0', 'Arriba, accesos a la guía, las cuentas, los cheques, las categorías y los sueldos.')
    // Categorías
    await t.tocar('css=main a:has-text("Categorías")', 'Entremos a Categorías.', { despues: 2000 })
    await t.mostrar('css=main [role=radiogroup][aria-label="Área"]', 'Las de cada área. Las de los camiones llegan solas desde Mis Cargas.')
    await t.tocar('css=main [aria-label="Cambiar el nombre de Farmacia"]', 'El lápiz cambia el nombre.')
    await t.escribir('css=[role=dialog] input', 'Farmacia y salud', 'El nombre nuevo.')
    await t.mostrar('css=[role=dialog] button:text-is("Borrar")', '"Borrar" solo se puede si no tiene movimientos. Si no, conviene esconderla.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 1800 })
    await t.tocar('css=main [aria-label="Esconder Gastos hormiga"]', 'El ojo esconde una categoría que no usan: deja de aparecer al cargar.')
    await t.mostrar('css=main div.tarjeta:has-text("Escondidas")', 'Quedan acá abajo. Con el ojo vuelven a aparecer.')
    await t.tocar('css=main [aria-label="Volver a mostrar Gastos hormiga"]', 'La volvemos a mostrar.')
    await t.tocar('css=main button:has-text("Agregar una categoría")', '"Agregar una categoría" crea una nueva en el área elegida.')
    await t.escribir('css=[role=dialog] input', 'Mascotas', 'El nombre.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 1800 })
    await t.tocar('css=main [role=radio]:has-text("Estudio")', 'En el estudio hay categorías de gastos…')
    await t.tocar('css=main [role=radio]:has-text("Ingresos")', '…y de ingresos.')
    await t.volver('Volvemos a Ajustes.', { despues: 2000 })
    // Pesos y dólares
    await t.mostrar('lbl=Cargamos cosas en dólares', '"Pesos y dólares": si se apaga, la app deja de preguntar la moneda.')
    await t.escribir('lbl=Cotización que aparece escrita', '1480', 'La cotización que aparece al cargar en dólares.')
    await t.tocar('css=main form:has(input[inputmode]) button:text-is("Guardar") >> nth=0', 'Guardar.')
    // Mis Cargas
    await t.mostrar('css=#mis-cargas', 'Mis Cargas: conectada.')
    await t.tocar('css=#mis-cargas button:has-text("Actualizar últimos 6 meses")', '"Actualizar últimos 6 meses" trae todo otra vez, por si cambiaron algo viejo.', { despues: 2400 })
    await t.mostrar('css=#mis-cargas button:text-is("Cambiar el código")', 'Si generan un código nuevo en Mis Cargas, se cambia acá.')
    await t.mostrar('css=#mis-cargas button:text-is("Desconectar")', '"Desconectar" deja de traer datos. Lo ya traído queda.')
    // Avisos
    await t.mostrar('css=#avisos', 'Los avisos al celular: el interruptor, en cada iPhone, y con cuántos días de anticipación.')
    // Familia y quiénes usan
    await t.mostrar('css=main div.tarjeta:has-text("Ven y cargan los mismos datos")', 'La familia: los dos ven y cargan lo mismo.')
    await t.mostrar('css=#personas', '"Quiénes usan esta cuenta": los nombres de cada uno.')
    await t.tocar('css=#personas button:text-is("Quitar") >> nth=1', '"Quitar" saca un nombre. Lo que cargó queda.')
    await t.tocar('css=#personas button:text-is("No")', 'Pide confirmar. Esta vez no.')
  },
}

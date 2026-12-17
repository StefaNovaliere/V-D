// Parte 6: cargar un gasto (con una categoría nueva), uno en dólares,
// uno repartido y un ingreso.
const MAS = 'css=[aria-label="Cargar un gasto o un ingreso"]'
const GUARDAR = 'css=form button[type=submit]'
export default {
  id: '06a-cargar',
  parte: 6,
  titulo: 'Movimientos: cargar',
  desde: '05-resumen',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.tocar(MAS, 'Para cargar un gasto, el + del medio.')
    await t.escribir('css=form input[inputmode=decimal]', '18500', 'Cuánto fue.')
    await t.tocar('css=form [role=radio]:has-text("Casa")', 'Si es de la casa o del estudio.')
    await t.tocar('Nueva categoría', 'La categoría. Si no está, "Nueva categoría".')
    await t.escribir('lbl=Nombre de la categoría nueva', 'Farmacia', '', { despues: 0 })
    await t.tocar('css=form button:text-is("Agregar")', 'Agregar.')
    await t.tocar('css=form button[aria-pressed]:text-is("Efectivo")', 'Con qué se pagó.')
    await t.escribir('css=form input[placeholder="Ej.: compra del mes"]', 'Remedios', 'Una nota, si quieren.', { despues: 0 })
    await t.tocar(GUARDAR, 'Guardar.', { despues: 1800 })
    // Dólares y repartido, en uno
    await t.tocar(MAS, 'Otro gasto.')
    await t.mostrar('css=form [role=radio]:has-text("Dólares")', 'Si fue en dólares, se toca "Dólares".')
    await t.escribir('css=form input[inputmode=decimal]', '96000', 'Este es en pesos.', { despues: 0 })
    await t.categoria('Internet y cable', 'Internet.')
    await t.tocar('css=form button[aria-pressed]:text-is("Galicia")', 'Desde el Galicia.')
    await t.tocar('css=form button[aria-expanded]:has-text("Más opciones")', '"Más opciones": la fecha, repetir todos los meses…')
    await t.tocar('lbl=Repartir entre varias áreas', '…o repartirlo entre la casa y el estudio.')
    await t.escribir('lbl=Porcentaje para Estudio', '30', 'Por ejemplo, 30 % del estudio.')
    await t.tocar(GUARDAR, 'Guardar.', { despues: 1800 })
    // Ingreso
    await t.tocar(MAS, 'Un ingreso:')
    await t.tocar('css=form header button:text-is("Ingreso")', 'arriba, "Ingreso".')
    await t.escribir('css=form input[inputmode=decimal]', '850000', 'Cuánto entró.', { despues: 0 })
    await t.categoria('Honorarios', 'La categoría.')
    await t.tocar('css=form button[aria-pressed]:text-is("Galicia")', 'Dónde entró.')
    await t.tocar(GUARDAR, 'Guardar. Lo de los camiones no se carga: llega solo.', { despues: 1800 })
  },
}

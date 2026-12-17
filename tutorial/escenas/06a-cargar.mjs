// Parte 6: cargar un gasto (con una categoría nueva) y un ingreso.
const MAS = 'css=[aria-label="Cargar un gasto o un ingreso"]'
const GUARDAR = 'css=form button[type=submit]'
export default {
  id: '06a-cargar',
  parte: 6,
  titulo: 'Movimientos: cargar un gasto y un ingreso',
  desde: '05-resumen',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.tocar(MAS, 'Para cargar algo, el botón + del medio. Está en todas las pantallas.')
    await t.mostrar('css=form header', 'Arriba se elige si es un gasto o un ingreso. Arranca en gasto.')
    await t.escribir('css=form input[inputmode=decimal]', '18500', 'Cuánto fue.')
    await t.tocar('css=form [role=radio]:has-text("Casa")', 'De qué es: de la casa o del estudio.')
    await t.mostrar('css=form div:has(> div > .chip):has-text("Supermercado")', 'La categoría. Primero aparecen las que más usan.')
    await t.tocar('Nueva categoría', 'Si no está, "Nueva categoría" la crea ahí mismo.')
    await t.escribir('lbl=Nombre de la categoría nueva', 'Farmacia', 'El nombre.')
    await t.tocar('css=form button:text-is("Agregar")', '"Agregar". Queda elegida y para la próxima.')
    await t.tocar('css=form button[aria-pressed]:text-is("Efectivo")', 'Con qué se pagó: efectivo, una cuenta, una tarjeta o un cheque.')
    await t.mostrar('css=form button:text-is("No salió de ninguna de estas cuentas")', 'Si lo pagó otro o no salió de sus cuentas, esto lo anota sin mover ningún saldo.')
    await t.escribir('css=form input[placeholder="Ej.: compra del mes"]', 'Remedios', 'Una nota, si hace falta.')
    await t.tocar(GUARDAR, 'Y "Guardar gasto". La app resta la plata del efectivo.', { despues: 2200 })
    await t.tocar(MAS, 'Ahora un ingreso.')
    await t.tocar('css=form header button:text-is("Ingreso")', 'Tocá "Ingreso".')
    await t.escribir('css=form input[inputmode=decimal]', '850000', 'Cuánto entró.')
    await t.mostrar('css=form p:has-text("Es un ingreso del estudio")', 'Los ingresos son del estudio: lo de los camiones llega solo desde Mis Cargas.')
    await t.categoria('Honorarios', 'La categoría.')
    await t.tocar('css=form button[aria-pressed]:text-is("Galicia")', 'Dónde entró la plata.')
    await t.escribir('css=form input[placeholder="Ej.: Sucesión Ramírez"]', 'Cliente de diciembre', 'Una nota.')
    await t.tocar(GUARDAR, '"Guardar ingreso".', { despues: 2200 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Últimos movimientos"))', 'Los dos quedan en los últimos movimientos, con quién los cargó.')
  },
}

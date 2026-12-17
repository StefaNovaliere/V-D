// Parte 6: gasto en dólares, gasto repartido entre áreas y "Más opciones".
const MAS = 'css=[aria-label="Cargar un gasto o un ingreso"]'
const GUARDAR = 'css=form button[type=submit]'
export default {
  id: '06b-mas-opciones',
  parte: 6,
  titulo: 'Movimientos: dólares, repartidos y más opciones',
  desde: '06a-cargar',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    // Dólares
    await t.tocar(MAS, 'Un gasto en dólares.')
    await t.tocar('css=form [role=radio]:has-text("Dólares")', 'Tocá "Dólares".')
    await t.escribir('css=form input[inputmode=decimal]', '300', 'El monto, en dólares.')
    await t.mostrar('lbl=Cotización del dólar en pesos', 'La cotización viene de Ajustes. Se puede cambiar para este gasto. Al lado, cuánto es en pesos.')
    await t.categoria('Salidas y viajes', 'Elegí la categoría.')
    await t.tocar('css=form button[aria-pressed]:text-is("Dólares")', 'Salió de los dólares guardados.')
    await t.tocar(GUARDAR, 'Guardar.', { despues: 2200 })
    // Repartido
    await t.tocar(MAS, 'Ahora un gasto que es en parte de la casa y en parte del estudio.')
    await t.escribir('css=form input[inputmode=decimal]', '96000', 'El total.')
    await t.categoria('Internet y cable', 'Internet.')
    await t.tocar('css=form button[aria-pressed]:text-is("Galicia")', 'Se pagó desde el Galicia.')
    await t.tocar('css=form button[aria-expanded]:has-text("Más opciones")', 'Abajo, "Más opciones".')
    await t.tocar('lbl=Repartir entre varias áreas', '"Una parte es de otra área": prendelo.')
    await t.escribir('lbl=Porcentaje para Estudio', '30', 'Arranca mitad y mitad. Cambiá el porcentaje del estudio…')
    await t.mostrar('css=form div.rounded-xl.border', '…o escribí cuánto en pesos. Se carga un gasto en cada área.')
    await t.fecha('css=form input[type=date]', '2026-12-28', 'La fecha: si fue otro día, se cambia acá.')
    await t.tocar('lbl=Repetir todos los meses', '"Repetir todos los meses" lo deja como gasto fijo.')
    await t.mostrar('css=form div:has(> div > label > input[aria-label="Que se cargue solo"])', 'Y se elige si se carga solo cada mes o si solo avisa.')
    await t.tocar('lbl=Repetir todos los meses', 'Esta vez no: lo apagamos.')
    await t.tocar(GUARDAR, 'Guardar.', { despues: 2200 })
    // Repetir uno reciente y sueldo con persona
    await t.tocar(MAS, 'Un atajo para lo que se repite.')
    await t.tocar('css=form button[aria-expanded]:has-text("Más opciones")', 'En "Más opciones"…')
    await t.mostrar('css=form div:has(> span:text-is("Repetir uno reciente")), form div:has(> *:text-is("Repetir uno reciente"))', '…"Repetir uno reciente": lo último que cargaron.')
    await t.tocar('css=form button.chip.justify-between', 'Tocando uno, el formulario se completa igual. Se ajusta lo que cambie y se guarda.')
    await t.arriba()
    await t.mostrar('css=form', 'Quedó todo completo.', { ms: 2200 })
    await t.tocar('css=form [role=radio]:has-text("Casa")', 'Otra cosa: en la casa…')
    await t.categoria('Sueldo niñera', 'Si la categoría es un sueldo…')
    await t.mostrar('css=form div:has(> *:text-is("Persona"))', '…se elige a quién se le pagó.')
    await t.tocar('css=form header button:text-is("Cancelar"), form header a:text-is("Cancelar")', 'Para salir sin guardar: "Cancelar".', { despues: 1800 })
  },
}

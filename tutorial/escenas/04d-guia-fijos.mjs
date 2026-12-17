// Parte 4: gastos fijos. Uno manual, uno que se carga solo y uno repartido
// entre la casa y el estudio.
async function nuevo(t, { nombre, categoria, monto, vence, msgNombre }) {
  await t.tocar('Nuevo', 'Tocá "Nuevo".')
  await t.escribir('css=[role=dialog] input[placeholder="Ej.: Seguro del auto"]', nombre, msgNombre)
  await t.elegir('css=[role=dialog] select[aria-label="Categoría"]', categoria, 'La categoría.')
  await t.escribir('lbl=Monto de cada pago', monto, 'Cuánto se paga cada vez.')
  await t.fecha('lbl=Próximo vencimiento', vence, 'Cuándo vence la próxima vez.')
}

export default {
  id: '04d-guia-fijos',
  parte: 4,
  titulo: 'Primeros pasos: gastos fijos',
  desde: '04c-guia-dolares',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.tocar('Cargar gastos fijos', 'Paso: gastos fijos y vencimientos. Tocá "Cargar gastos fijos".')
    // 1. Manual: la app avisa y lo pagan con un toque.
    await nuevo(t, { nombre: 'Alquiler', categoria: 'Alquiler', monto: '450000', vence: '2027-01-10', msgNombre: 'Un nombre: por ejemplo, el alquiler.' })
    await t.mostrar('lbl=Se repite', 'Cada cuánto se repite: todos los meses, cada dos, por año…')
    await t.mostrar('css=[role=dialog] [role=switch][aria-label="Que se cargue solo cuando vence"]', 'Apagado: la app avisa cuando vence y ustedes lo marcan pagado.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    // 2. Automático: se carga solo el día que vence.
    await nuevo(t, { nombre: 'Internet', categoria: 'Internet y cable', monto: '32000', vence: '2027-01-15', msgNombre: 'Otro: internet, que es siempre igual.' })
    await t.tocar('css=[role=dialog] [role=switch][aria-label="Que se cargue solo cuando vence"]', 'Prendido: el día que vence se carga solo como gasto.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    // 3. Repartido: la luz la usan la casa y el estudio.
    await nuevo(t, { nombre: 'Luz', categoria: 'Luz', monto: '60000', vence: '2027-01-12', msgNombre: 'Y la luz, que se comparte con el estudio.' })
    await t.tocar('css=[role=dialog] [role=switch][aria-label="Repartir entre varias áreas"]', '"Una parte es de otra área": prendelo.')
    await t.mostrar('css=[role=dialog] div.rounded-xl.border', 'Arranca mitad y mitad. Se cambia el porcentaje o el monto en pesos.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    await t.mostrar('css=main section.panel', 'Los tres quedan en Vencimientos, ordenados por fecha.')
  },
}

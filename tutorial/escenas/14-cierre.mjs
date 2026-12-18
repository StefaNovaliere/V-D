// Parte 14: dónde reencontrar la guía, cambiar de persona y qué hacer si se
// olvidan la contraseña.
export default {
  id: '14-cierre',
  parte: 14,
  titulo: 'Para terminar',
  desde: '13-ajustes',
  async correr(t) {
    await t.ir('/ajustes')
    await t.comenzar()
    await t.mostrar('css=main a:has-text("Primeros pasos")', 'La guía de primeros pasos siempre está acá, en Ajustes.')
    await t.mostrar('css=#personas button:has-text("Cambiar de persona")', 'Si usan el celular del otro: "Cambiar de persona".')
    // Se sale para mostrar la pantalla de entrada.
    await t.store((s) => s.salir())
    await t.page.waitForSelector('text=¿Te olvidaste la contraseña?')
    await t.capa()
    await t.mostrar('¿Te olvidaste la contraseña?', 'Si un día se olvidan la contraseña, acá. Les llega un mail y eligen otra.')
    await t.cartel('Eso es todo. ¡A usarla!')
  },
}

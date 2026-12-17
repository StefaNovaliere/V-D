// Parte 14: dónde reencontrar la guía, cambiar de persona y salir.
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
    await t.cartel('Eso es todo. ¡A usarla!')
  },
}

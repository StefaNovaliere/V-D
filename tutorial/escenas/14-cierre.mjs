// Parte 14: dónde reencontrar la guía, cambiar de persona y salir.
export default {
  id: '14-cierre',
  parte: 14,
  titulo: 'Para terminar',
  desde: '13-ajustes',
  async correr(t) {
    await t.ir('/ajustes')
    await t.comenzar()
    await t.tocar('css=main a:has-text("Primeros pasos")', 'La guía de primeros pasos siempre está en Ajustes → Primeros pasos.', { despues: 2200 })
    await t.mostrar('css=main div.tarjeta.p-5', 'Se puede volver cuando quieran: por ejemplo, si abren una cuenta nueva.')
    await t.pestana('Más', 'De vuelta en Ajustes…')
    await t.tocar('css=[role=dialog] a:has-text("Ajustes")', '…tocá Ajustes.', { despues: 2000 })
    await t.tocar('css=#personas button:has-text("Cambiar de persona")', 'Si uno usa el celular del otro: "Cambiar de persona en este dispositivo".', { despues: 2200 })
    await t.mostrar('css=main, body', 'La app pregunta quién es.', { ms: 2000 })
    await t.mostrar('css=button:text-is("Cerrar sesión")', 'Y acá abajo, "Cerrar sesión" sale de la cuenta. Después hay que volver a poner el mail y la contraseña.')
    await t.tocar('css=button:text-is("Cerrar sesión")', 'Solo hace falta si cambian de celular o lo prestan.', { despues: 2200 })
    await t.cartel('Eso es todo. Ante cualquier duda, la guía está en Ajustes → Primeros pasos.')
  },
}

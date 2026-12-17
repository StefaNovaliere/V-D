// Parte 3: anotar los nombres de la cuenta compartida, elegir quién es cada
// uno y cómo cambiar de persona después.
export default {
  id: '03-quien-sos',
  parte: 3,
  titulo: 'Quién es cada uno',
  desde: '02b-entrar',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.cartel('Los dos entran con la misma cuenta. Para saber quién cargó cada cosa, se anotan los nombres una sola vez.')
    await t.tocar('css=nav[aria-label=Secciones] button', 'Tocá "Más", abajo a la derecha.')
    await t.tocar('css=[role=dialog] a:has-text("Ajustes")', 'Entrá a Ajustes.')
    await t.mostrar('css=#personas', 'Bajá hasta "Quiénes usan esta cuenta".')
    await t.escribir('css=#personas input', 'Ana', 'Escribí tu nombre…')
    await t.tocar('css=#personas button[type=submit]', '…y tocá Agregar.')
    await t.mostrar('css=#personas li:has-text("Ana")', 'El primer nombre queda como "vos" en este celular.')
    await t.escribir('css=#personas input', 'Pablo', 'Ahora el nombre del otro.')
    await t.tocar('css=#personas button[type=submit]', 'Agregar.')
    await t.tocar('Cambiar de persona en este dispositivo', 'En el otro celular, al entrar, la app pregunta quién es. Se ve así:')
    await t.page.waitForSelector('text=¿Quién sos?')
    await t.mostrar('css=.panel', 'Cada uno toca su nombre. Lo que cargue queda anotado a su nombre.')
    await t.tocar('rol=button:Ana', 'Tocá tu nombre.')
    await t.mostrar('Cambiar de persona en este dispositivo', 'No vuelve a preguntar. Si un día usan el celular del otro, se cambia acá.')
  },
}

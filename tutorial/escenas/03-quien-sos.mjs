// Parte 3: anotar los nombres de la cuenta compartida y elegir quién es cada uno.
export default {
  id: '03-quien-sos',
  parte: 3,
  titulo: 'Quién es cada uno',
  desde: '02b-entrar',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.cartel('Los dos usan la misma cuenta. Anoten sus nombres para saber quién cargó qué.')
    await t.tocar('css=nav[aria-label=Secciones] button', 'Tocá "Más"…')
    await t.tocar('css=[role=dialog] a:has-text("Ajustes")', '…y Ajustes.', { despues: 1200 })
    await t.escribir('css=#personas input', 'Ana', 'En "Quiénes usan esta cuenta", tu nombre…')
    await t.tocar('css=#personas button[type=submit]', '…y Agregar.')
    await t.escribir('css=#personas input', 'Pablo', 'Y el del otro.', { despues: 0 })
    await t.tocar('css=#personas button[type=submit]', '')
    await t.tocar('Cambiar de persona en este dispositivo', 'En cada celular, la app pregunta una vez quién es.')
    await t.page.waitForSelector('text=¿Quién sos?')
    await t.tocar('rol=button:Ana', 'Cada uno toca su nombre.')
  },
}

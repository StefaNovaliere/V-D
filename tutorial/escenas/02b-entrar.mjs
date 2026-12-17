// Parte 2: entrar con el mail y la contraseña de la cuenta.
export default {
  id: '02b-entrar',
  parte: 2,
  titulo: 'Entrar',
  desde: 'base-vacio',
  async correr(t) {
    await t.ir('/')
    // La demo siempre arranca con la sesión abierta: se cierra fuera de cámara
    // para mostrar la pantalla de entrada tal como la ven el primer día.
    await t.store((s) => s.salir())
    await t.page.waitForSelector('input[type=email]')
    await t.comenzar()
    await t.escribir('css=input[type=email]', 'familia@ejemplo.com', 'Escribí el mail de la cuenta…')
    await t.escribir('css=input[type=password]', 'una-clave-larga', '…y la contraseña.')
    await t.tocar('Entrar', 'Tocá Entrar. No hace falta volver a hacerlo cada vez.')
    await t.page.waitForSelector('main')
  },
}

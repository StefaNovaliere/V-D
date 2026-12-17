// Parte 2: entrar por primera vez con el mail y la contraseña de la cuenta.
export default {
  id: '02b-entrar',
  parte: 2,
  titulo: 'Entrar por primera vez',
  desde: 'base-vacio',
  async correr(t) {
    await t.ir('/')
    // La demo siempre arranca con la sesión abierta: se cierra fuera de cámara
    // para mostrar la pantalla de entrada tal como la ven el primer día.
    await t.store((s) => s.salir())
    await t.page.waitForSelector('input[type=email]')
    await t.comenzar()
    await t.cartel('Al abrirla desde el ícono, la app pide el mail y la contraseña de la cuenta.')
    await t.escribir('css=input[type=email]', 'familia@ejemplo.com', 'Escribí el mail de la cuenta de la familia.')
    await t.escribir('css=input[type=password]', 'una-clave-larga', 'Y la contraseña que les pasaron.')
    await t.tocar('Entrar', 'Tocá Entrar.')
    await t.page.waitForSelector('main')
    await t.esperar(800)
    await t.mostrar('css=main p:has-text("Para empezar")', 'Adentro. La sesión queda abierta: no hay que escribir la contraseña cada vez.')
  },
}

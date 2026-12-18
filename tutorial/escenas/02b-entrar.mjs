// Parte 2: entrar por primera vez. Les llega un mail de invitación, eligen su
// contraseña y entran. El mail no se puede grabar (es del iPhone): va en
// lámina. "Elegí tu contraseña" es la pantalla real de la app; en la
// demostración no hay mails, así que se deja puesta, fuera de cámara, la
// marca que deja el link en el celular.
export default {
  id: '02b-entrar',
  parte: 2,
  titulo: 'Entrar por primera vez',
  desde: 'base-vacio',
  async correr(t) {
    // Fuera de cámara: la misma marca que deja el link del mail en el celular.
    await t.ir('/')
    await t.page.evaluate(async () => {
      const { db } = await import('/src/lib/db/index.js')
      const { usuario } = await db.sesion()
      localStorage.setItem(`cuentas-familia-falta-contrasena-${usuario.id}`, 'invite')
    })
    await t.lamina('mail')
    await t.comenzar()
    await t.tocar('css=#mail-invitacion', 'Les llega un mail de invitación. Ábranlo en el celular.')
    await t.paso(2)
    await t.tocar('css=#link-invitacion', 'Tocá el link.')
    await t.ir('/')
    await t.page.waitForSelector('text=Elegí tu contraseña')
    await t.escribir('css=input[autocomplete=new-password] >> nth=0', 'una-clave-larga', 'Elegí una contraseña. Es de ustedes: nadie más la sabe.', { despues: 0 })
    await t.escribir('css=input[autocomplete=new-password] >> nth=1', 'una-clave-larga', 'Repetila…')
    await t.tocar('Guardar y entrar', '…y "Guardar y entrar". Listo, adentro.')
    await t.page.waitForSelector('main')
  },
}

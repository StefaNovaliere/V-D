// Parte 2: cómo se crea la cuenta. No hay pantalla de registro en la app:
// la cuenta la crea quien la administra (docs/PUESTA_EN_MARCHA.md).
export default {
  id: '02a-alta',
  parte: 2,
  titulo: 'Cómo se crea la cuenta',
  async correr(t) {
    await t.lamina('alta')
    await t.comenzar()
    await t.mostrar('css=#alta-1', 'En la app no hay pantalla para registrarse.')
    await t.mostrar('css=#alta-2', 'Tampoco hay que esperar ni confirmar ningún mail.')
    await t.mostrar('css=#alta-3', 'Con esos dos datos entran los dos. Después cada uno dice quién es.')
  },
}

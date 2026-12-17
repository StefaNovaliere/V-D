// Parte 1: crear el acceso directo desde Safari. El menú Compartir no se
// puede grabar desde acá: son láminas genéricas que muestran los pasos.
export default {
  id: '01-acceso-directo',
  parte: 1,
  titulo: 'Agregar la app a la pantalla de inicio',
  async correr(t) {
    await t.lamina('acceso')
    await t.comenzar()
    await t.mostrar('css=#direccion', 'Abrí la app en Safari.')
    await t.tocar('css=#compartir', 'Tocá Compartir, abajo en el medio.')
    await t.paso(2)
    await t.tocar('css=#agregar-inicio', 'Tocá "Agregar a inicio".')
    await t.paso(3)
    await t.tocar('css=#agregar', 'Tocá "Agregar".')
    await t.paso(4)
    await t.tocar('css=#icono', 'Listo. Ábranla siempre desde este ícono: así funcionan los avisos.')
    await t.paso(5, 1200)
  },
}

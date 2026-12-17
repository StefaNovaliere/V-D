// Parte 1: crear el acceso directo desde Safari. El menú Compartir no se
// puede grabar desde acá: son láminas genéricas que muestran los pasos.
export default {
  id: '01-acceso-directo',
  parte: 1,
  titulo: 'Agregar la app a la pantalla de inicio',
  async correr(t) {
    await t.lamina('acceso')
    await t.comenzar()
    await t.cartel('La app se usa desde Safari, pero conviene dejarla como un ícono en la pantalla de inicio.')
    await t.mostrar('css=#direccion', 'Abrí Safari y entrá a la dirección de la app que les pasaron.')
    await t.tocar('css=#compartir', 'Tocá el botón Compartir: el cuadrado con la flecha, abajo en el medio.')
    await t.paso(2)
    await t.tocar('css=#agregar-inicio', 'Bajá en la lista y tocá "Agregar a inicio".')
    await t.paso(3)
    await t.tocar('css=#agregar', 'Arriba a la derecha, tocá "Agregar".')
    await t.paso(4)
    await t.mostrar('css=#icono', 'Listo: la app queda en la pantalla de inicio, como cualquier otra.')
    await t.tocar('css=#icono', 'De ahora en más, ábranla siempre desde este ícono.')
    await t.paso(5, 1600)
    await t.cartel('Así se abre a pantalla completa, sin la barra de Safari. Y los avisos al celular solo funcionan abierta desde el ícono.')
  },
}

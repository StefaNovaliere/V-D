// Parte 13: Ajustes. Categorías, dólares, Mis Cargas y avisos.
export default {
  id: '13-ajustes',
  parte: 13,
  titulo: 'Ajustes',
  desde: '12-camiones',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Más', 'En "Más", Ajustes.')
    await t.tocar('css=[role=dialog] a:has-text("Ajustes")', '', { despues: 1500 })
    await t.tocar('css=main a:has-text("Categorías")', 'Categorías:', { despues: 1500 })
    await t.mostrar('css=main [aria-label="Cambiar el nombre de Farmacia"]', 'el lápiz cambia el nombre…')
    await t.mostrar('css=main [aria-label="Esconder Gastos hormiga"]', '…y el ojo esconde las que no usan.')
    await t.volver('', { despues: 1200 })
    await t.mostrar('lbl=Cotización que aparece escrita', 'La cotización del dólar que aparece al cargar.')
    await t.mostrar('css=#mis-cargas', 'Mis Cargas, la app de los camiones: se conecta con la dirección y el código que da Mis Cargas.')
    await t.mostrar('css=#avisos', 'Los avisos al celular: se prenden en cada iPhone.')
    await t.lamina('avisos')
    await t.paso(1, 300)
    await t.tocar('css=#casilla', 'Prendé "Avisos en este dispositivo"…')
    await t.paso(2, 300)
    await t.tocar('css=#permitir', '…y "Permitir".')
    await t.paso(3, 300)
    await t.mostrar('css=#notificacion', 'Avisan a la mañana lo que vence en los próximos días.')
  },
}

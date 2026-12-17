// Parte 4: avisos al celular y cerrar la guía. Activar los avisos no se puede
// grabar en la demostración (pide permiso al iPhone): va con láminas.
export default {
  id: '04g-guia-avisos',
  parte: 4,
  titulo: 'Primeros pasos: avisos y fin de la guía',
  desde: '04f-guia-mis-cargas',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.mostrar('css=ol > li:nth-child(10)', 'Último paso: los avisos al celular. Avisan lo que vence: resúmenes, cheques y gastos fijos.')
    await t.abrirPaso(10)
    await t.tocar('Activar los avisos', 'Tocá "Activar los avisos".', { despues: 2200 })
    await t.elegir('css=#avisos select', '3 días', 'Con cuántos días de anticipación avisar. Esto vale para los dos.')
    await t.lamina('avisos')
    await t.paso(1)
    await t.cartel('En el iPhone, en esta misma parte, aparece un interruptor. Se activa en cada celular.')
    await t.tocar('css=#casilla', 'Prendé "Avisos en este dispositivo".')
    await t.paso(2)
    await t.tocar('css=#permitir', 'El iPhone pregunta si la app puede mandar avisos: tocá "Permitir".')
    await t.paso(1)
    await t.page.evaluate(() => window.marcarAvisos())
    await t.esperar(600)
    await t.tocar('css=#ver-aviso', 'Listo. Con "Ver cómo se ve un aviso" llega uno de prueba.')
    await t.paso(3)
    await t.mostrar('css=#notificacion', 'Así llegan: a la mañana, con lo que vence en los próximos días.')
    await t.ir('/primeros-pasos')
    await t.abrirPaso(10, 'De vuelta en la guía, abrí el paso de los avisos.')
    await t.tocar('Ya los activamos', 'Tocá "Ya los activamos".')
    await t.mostrar('css=main div.tarjeta.p-5', 'Guía completa.')
    await t.tocar('Listo, a usar la app', 'Tocá "Listo, a usar la app". La guía siempre queda en Ajustes → Primeros pasos.', { despues: 2200 })
    await t.mostrar('css=main', 'Este es el Resumen. Ya pueden usar la app.', { ms: 2600 })
  },
}

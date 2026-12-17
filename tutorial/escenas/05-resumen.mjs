// Parte 5: el Resumen. Desde acá se usan los datos de ejemplo: la app con
// unas semanas de uso.
export default {
  id: '05-resumen',
  parte: 5,
  titulo: 'El Resumen',
  desde: 'base-ejemplo',
  async correr(t) {
    await t.lamina('semanas')
    await t.comenzar()
    await t.esperar(3500)
    await t.ir('/')
    await t.mostrar('css=main div.panel.grid', 'Arriba de todo: cuánto les quedó este mes, sumando la casa, el estudio y los camiones.')
    await t.mostrar('css=main a[aria-label="Entró: ver el detalle"]', 'Lo que entró…')
    await t.mostrar('css=main a[aria-label="Salió: ver el detalle"]', '…y lo que salió. Tocando cualquiera de los dos se ve el detalle.')
    await t.mostrar('css=main p:has-text("que en noviembre")', 'La comparación con el mes anterior.')
    await t.mostrar('css=main li:has-text("En 2 días")', 'Y lo que vence en los próximos siete días, para que no se pase.')
    await t.tocar('css=main a[aria-label="Salió: ver el detalle"]', 'Tocá "Salió".', { despues: 2000 })
    await t.mostrar('css=main', 'Son todos los gastos del mes. Lo vemos en la parte de Movimientos.', { ms: 2600 })
    await t.pestana('Inicio', 'Para volver al Resumen: Inicio, en la barra de abajo.', { despues: 2000 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área"))', 'Las demás partes vienen plegadas, con un resumen de una línea.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área")) button[aria-expanded]', 'Tocá "Por área" para abrirla.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área"))', 'Cada área con lo suyo. La app recuerda si la dejaron abierta.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área")) a[href="/area/casa"]', 'Tocá Casa.', { despues: 2000 })
    await t.mostrar('css=main section.panel.space-y-3', 'El detalle del área: cuánto gastó la casa este mes.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por categoría"))', 'En qué se fue la plata, por categoría.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Gastos fijos"))', 'Los gastos fijos del área y cuándo vencen.')
    await t.mostrar('css=main a:has-text("Sueldos de la casa")', 'El acceso a los sueldos de la casa.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Movimientos de diciembre"))', 'Y todos los movimientos del área en el mes. Tocando uno se abre su ficha.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por categoría")) a:has-text("Supermercado")', 'Tocando una categoría se ven solo sus movimientos.', { despues: 2000 })
    await t.mostrar('css=main', 'Se abren en Movimientos, ya filtrados.', { ms: 2400 })
    await t.pestana('Inicio', 'Volvemos al Resumen con Inicio.', { despues: 2000 })
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Tienen hoy")) button[aria-expanded]', '"Tienen hoy": la plata en cada cuenta y lo que deben las tarjetas.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Tienen hoy"))', 'Con "Ver cuentas" se va al detalle.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Lo que viene")) button[aria-expanded]', '"Lo que viene": los próximos vencimientos.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Lo que viene"))', '"Ver todo" lleva a Vencimientos.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Últimos movimientos")) button[aria-expanded]', '"Últimos movimientos": lo último que cargaron.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Últimos movimientos"))', 'Con "Ver todos" se ve la lista completa.')
    await t.arriba()
    await t.tocar('css=header [aria-label="Mes anterior"], [aria-label="Mes anterior"]', 'Para ver otro mes, las flechitas de arriba.', { despues: 2000 })
    await t.mostrar('css=main div.panel.grid', 'Ahora muestra noviembre.')
    await t.tocar('css=[aria-label^="Cambiar de mes"]', 'Tocando el nombre del mes se elige cualquiera.')
    await t.mostrar('css=[role=dialog]', 'Todos los meses, para ir directo.')
    await t.tocar('css=[role=dialog] button:has-text("Diciembre")', 'Volvemos a diciembre.', { despues: 1800 })
    await t.mostrar('css=nav[aria-label="Secciones"]', 'El mes elegido queda igual en todas las pantallas. Abajo, la barra para moverse por la app.')
  },
}

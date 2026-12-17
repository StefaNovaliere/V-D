// Parte 5: el Resumen. Desde acá se usan los datos de ejemplo: la app con
// unas semanas de uso.
const SEC = (h) => `css=main :is(section,.tarjeta,.panel):has(h2:has-text("${h}"))`
export default {
  id: '05-resumen',
  parte: 5,
  titulo: 'El Resumen',
  desde: 'base-ejemplo',
  async correr(t) {
    await t.lamina('semanas')
    await t.comenzar()
    await t.esperar(2200)
    await t.ir('/')
    await t.mostrar('css=main div.panel.grid', 'Cuánto les quedó este mes: lo que entró y lo que salió, sumando todo.')
    await t.mostrar('css=main li:has-text("En 2 días")', 'Abajo, lo que vence esta semana.')
    await t.tocar(`${SEC('Por área')} button[aria-expanded]`, 'Las demás partes se abren tocándolas. Por ejemplo, "Por área".')
    await t.tocar(`${SEC('Por área')} a[href="/area/casa"]`, 'Tocá Casa…', { despues: 1500 })
    await t.mostrar(SEC('Por categoría'), '…y ves en qué se fue la plata de la casa.')
    await t.pestana('Inicio', 'Inicio vuelve al Resumen.', { despues: 1200 })
    await t.arriba()
    await t.tocar('css=header [aria-label="Mes anterior"], [aria-label="Mes anterior"]', 'Las flechitas de arriba cambian de mes, en todas las pantallas.', { despues: 1200 })
    await t.tocar('css=header [aria-label="Mes siguiente"], [aria-label="Mes siguiente"]', '')
  },
}

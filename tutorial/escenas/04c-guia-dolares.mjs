// Parte 4: dólares y categorías.
export default {
  id: '04c-guia-dolares',
  parte: 4,
  titulo: 'Primeros pasos: dólares y categorías',
  desde: '04b-guia-tarjetas',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.mostrar('css=ol > li:nth-child(5)', 'Paso: dólares. Si guardan, cobran o pagan en dólares.')
    await t.escribir('lbl=A cuánto toman el dólar hoy', '1200', 'Poné a cuánto toman el dólar hoy. Se puede cambiar en cada movimiento.')
    await t.tocar('Sí, usamos dólares', 'Tocá "Sí, usamos dólares".')
    await t.mostrar('css=ol > li:nth-child(5)', 'Listo: el paso queda con su tilde verde.')
    await t.tocar('css=ol > li:nth-child(6) button[aria-expanded]', 'Paso 6: las categorías. Tocá para abrirlo.')
    await t.mostrar('css=ol > li:nth-child(6)', 'Vienen armadas. Con "Revisar las categorías" se cambian; lo vemos en la parte de Ajustes.')
    await t.tocar('Están bien así', 'Si están bien así, se marca y listo.')
  },
}

// Parte 11: sueldos. Pagar y aguinaldo.
const ficha = (nombre) => `css=main div.tarjeta:has-text("${nombre}") >> nth=0`
export default {
  id: '11-sueldos',
  parte: 11,
  titulo: 'Sueldos',
  desde: '10-vencimientos',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Más', 'Los sueldos están en "Más".')
    await t.tocar('css=[role=dialog] a:has-text("Sueldos")', '', { despues: 1500 })
    await t.tocar(`${ficha('Graciela')} >> button:text-is("Pagar sueldo")`, 'Una ficha por persona. El día de pago: "Pagar sueldo".')
    await t.tocar('css=[role=dialog] button[aria-pressed]:text-is("Galicia")', 'De dónde salió.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Cargar el pago.', { despues: 1500 })
    await t.mostrar(`${ficha('Graciela')} >> button:text-is("Aguinaldo")`, '"Aguinaldo" lo calcula solo. "Editar" cambia el sueldo; "Agregar", arriba, suma a alguien.')
  },
}

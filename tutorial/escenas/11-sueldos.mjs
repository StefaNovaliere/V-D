// Parte 11: sueldos. Pagar, aguinaldo, historial, editar y quién sigue trabajando.
const DLG = 'css=[role=dialog]'
const CERRAR = 'css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]'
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
    await t.tocar('css=[role=dialog] a:has-text("Sueldos")', 'Tocá Sueldos.', { despues: 2000 })
    await t.mostrar(ficha('Graciela'), 'Una ficha por persona: sueldo, lo pagado en el año y el próximo pago.')
    await t.tocar(`${ficha('Graciela')} >> button:text-is("Pagar sueldo")`, 'El día de pago: "Pagar sueldo".')
    await t.mostrar('lbl=Monto pagado', 'Viene con el sueldo. Si hubo extras, se cambia.')
    await t.tocar('css=[role=dialog] button[aria-pressed]:text-is("Galicia")', 'De dónde salió.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Cargar el pago.', { despues: 2200 })
    await t.mostrar(`${ficha('Graciela')} >> text=Historial`, 'Queda en su historial.')
    await t.tocar(`${ficha('Graciela')} >> button:text-is("Aguinaldo")`, 'Para el aguinaldo: "Aguinaldo".')
    await t.mostrar('css=[role=dialog] p >> nth=0', 'La app calcula cuánto le toca con lo que se le pagó en el semestre.')
    await t.mostrar('lbl=Monto', 'Se puede corregir, por ejemplo si entró a mitad de semestre.')
    await t.tocar('css=[role=dialog] button[type=submit]', '"Cargar aguinaldo".', { despues: 2200 })
    await t.tocar(`${ficha('Rosa')} >> button:text-is("Editar")`, 'Para cambiar el sueldo u otros datos: "Editar".')
    await t.escribir('lbl=Sueldo mensual', '560000', 'Por ejemplo, un aumento. Desde el próximo pago se usa el nuevo.')
    await t.mostrar('lbl=Sigue trabajando', 'Si deja de trabajar, se apaga esto: su historia queda.')
    await t.mostrar('css=[role=dialog] button:has-text("Borrar a")', 'Borrarla no borra los pagos ya cargados.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2000 })
    await t.arriba()
    await t.tocar('css=main button:text-is("Todas")', 'Arriba: "Trabajando" muestra a las que siguen; "Todas", también a las que ya no.')
    await t.tocar('css=main button:text-is("Trabajando")', 'Volvemos.')
    await t.mostrar('css=header button:has-text("Agregar"), button:has-text("Agregar") >> nth=0', 'Y con "Agregar" se suma otra persona, como en la guía.')
  },
}

// Parte 4: personas a las que les pagan sueldo.
export default {
  id: '04e-guia-sueldos',
  parte: 4,
  titulo: 'Primeros pasos: sueldos',
  desde: '04d-guia-fijos',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.mostrar('css=ol > li:nth-child(8)', 'Paso 8: las personas a las que les pagan un sueldo.')
    await t.tocar('Agregar personas', 'Tocá "Agregar personas".', { despues: 2400 })
    await t.tocar('rol=button:Agregar', 'Arriba a la derecha: "Agregar".')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Casa")', 'De qué área es: la niñera es de la casa; la secretaria, del estudio.')
    await t.escribir('css=[role=dialog] input[placeholder="Rosa"]', 'Marta', 'El nombre.')
    await t.mostrar('lbl=Qué hace', 'Qué hace: se completa solo según el área. Se puede cambiar.')
    await t.escribir('lbl=Sueldo mensual', '520000', 'El sueldo de cada mes.')
    await t.fecha('lbl=Próximo pago', '2027-01-05', 'Cuándo le pagan la próxima vez.')
    await t.fecha('lbl=Fecha de ingreso', '2024-03-01', 'Desde cuándo trabaja: sirve para calcular el aguinaldo.')
    await t.tocar('lbl=El sueldo se carga solo el día de pago', 'Si lo prenden, el día de pago el sueldo se carga solo como gasto.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2000 })
    await t.mostrar('css=main div.tarjeta:has-text("Marta")', 'Queda su ficha: sueldo, próximo pago y lo pagado en el año. Los pagos se ven en la parte de Sueldos.')
  },
}

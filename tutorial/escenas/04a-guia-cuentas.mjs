// Parte 4: la guía de primeros pasos. Paso 1: el efectivo y las cuentas de banco.
export default {
  id: '04a-guia-cuentas',
  parte: 4,
  titulo: 'Primeros pasos: efectivo y bancos',
  desde: '03-quien-sos',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.tocar('css=main p a', 'Arriba de todo está la guía de primeros pasos. Tocá acá para empezar.')
    await t.mostrar('css=main div.tarjeta.p-5', 'La guía marca lo que falta. Nada es obligatorio: se puede usar la app aunque falten pasos.')
    await t.mostrar('css=ol > li:nth-child(1)', 'Paso 1: el efectivo y las cuentas de banco.')
    await t.mostrar('css=ol > li:nth-child(1) ul', 'El efectivo ya viene creado, en cero.')
    await t.tocar('Poner cuánto hay', 'Tocá "Poner cuánto hay".')
    await t.escribir('lbl=Saldo real', '85000', 'Contá la plata que tienen hoy y escribila.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Tocá "Corregir".')
    await t.tocar('Agregar otra', 'Ahora cada cuenta de banco: "Agregar otra".')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Banco Nación"]', 'Banco Nación', 'El banco.')
    await t.escribir('css=[role=dialog] input[placeholder="Ej.: Nación sueldos"]', 'Nación', 'Un nombre corto para reconocerla al cargar.')
    await t.elegir('css=[role=dialog] select', 'Cuenta corriente', 'El tipo de cuenta: caja de ahorro o cuenta corriente.')
    await t.escribir('lbl=Saldo de hoy', '1250000', 'El saldo que tiene hoy. Desde ahí la app suma y resta sola.')
    await t.mostrar('css=[role=dialog] [role=switch]', 'Si hoy la cuenta está en negativo, se prende esto.')
    await t.escribir('lbl=Cuánto les deja el banco quedar en negativo', '500000', 'En cuenta corriente: el descubierto acordado. Sirve para avisar si un cheque no se cubre.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.')
    await t.mostrar('css=ol > li:nth-child(1) ul', 'Quedan con su saldo. Si no coincide con el banco, "Corregir" lo acomoda sin inventar un gasto.')
  },
}

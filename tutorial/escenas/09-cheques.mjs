// Parte 9: cheques, los que dimos y los que nos dieron. Cargar, cobrar,
// debitar, entregar a un tercero, rechazado, anular y corregir.
const DLG = 'css=[role=dialog]'
const CERRAR = 'css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]'
const fila = (texto) => `css=main li:has-text("${texto}") >> nth=0`
export default {
  id: '09-cheques',
  parte: 9,
  titulo: 'Cheques',
  desde: '08-tarjetas',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Más', 'Los cheques están en "Más", abajo a la derecha.')
    await t.tocar('css=[role=dialog] a:has-text("Cheques")', 'Tocá Cheques.', { despues: 2000 })
    await t.mostrar('css=main [role=radiogroup]', 'Arriba se elige: los cheques que dimos o los que nos dieron.')
    // Uno que nos dieron
    await t.tocar('css=main [role=radio]:has-text("nos dieron")', '"Los que nos dieron".')
    await t.mostrar('css=main div.tarjeta >> nth=0', 'Cuánto falta cobrar. El ingreso cuenta en el mes en que se cobra.')
    await t.tocar('css=main a:has-text("Me pagaron con un cheque")', 'Para cargar uno: "Me pagaron con un cheque".', { despues: 2000 })
    await t.escribir('css=form input[inputmode=decimal]', '400000', 'El monto.')
    await t.categoria('Honorarios', 'La categoría.')
    await t.escribir('css=form input[placeholder="Ej.: Banco Macro"]', 'Banco Credicoop', 'El banco del cheque.')
    await t.escribir('css=form label:has-text("Número") input', '7731', 'El número.')
    await t.fecha('css=form label:has-text("Se cobra desde") input', '2027-01-15', 'Desde cuándo se puede cobrar.')
    await t.escribir('css=form label:has-text("Quién lo entregó") input', 'Cliente de ejemplo', 'Quién lo dio.')
    await t.tocar('css=form button[type=submit]', 'Guardar. Queda en cartera hasta que lo cobren.', { despues: 2200 })
    // Uno que dimos
    await t.tocar('css=main [role=radio]:has-text("dimos")', 'Ahora "Los que dimos": cheques de nuestra chequera.')
    await t.tocar('css=main a:has-text("Pagué con un cheque")', '"Pagué con un cheque".', { despues: 2000 })
    await t.escribir('css=form input[inputmode=decimal]', '150000', 'El monto.')
    await t.tocar('css=form [role=radio]:has-text("Casa")', 'De qué área es el gasto.')
    await t.categoria('Servicios', 'La categoría.')
    await t.elegir('css=form label:has-text("Cuenta del cheque") select', 'Galicia', 'De qué cuenta es la chequera.')
    await t.escribir('css=form label:has-text("Número") input', '00413', 'El número.')
    await t.fecha('css=form label:has-text("Para qué fecha") input', '2027-01-20', 'Para qué fecha es el cheque.')
    await t.escribir('css=form label:has-text("A quién se lo dieron") input', 'Carpintería', 'A quién se lo dieron.')
    await t.mostrar('css=form p:has-text("Queda anotado desde hoy")', 'El saldo del banco baja recién cuando lo marcan como debitado.')
    await t.tocar('css=form button[type=submit]', 'Guardar.', { despues: 2200 })
    // Debitado
    await t.tocar(fila('Herrería Sosa'), 'Tocá un cheque para ver qué se puede hacer.')
    await t.mostrar(DLG, 'Todo lo que le puede pasar a un cheque, en un solo lugar.')
    await t.tocar('css=[role=dialog] button:text-is("Ya se debitó")', 'Cuando sale del banco: "Ya se debitó".')
    await t.mostrar('lbl=Se debitó el', 'El día en que se debitó.')
    await t.tocar('css=[role=dialog] button:text-is("Marcar como debitado")', '"Marcar como debitado". Ahí baja el saldo.', { despues: 2000 })
    // Anulado
    await t.tocar(fila('Carpintería'), 'Si un cheque nuestro no se usa…')
    await t.tocar('css=[role=dialog] button:text-is("Anularlo")', '…"Anularlo".')
    await t.mostrar(DLG, 'Se borra el gasto y el cheque queda como anulado.')
    await t.tocar('css=[role=dialog] button:text-is("Sí, anular")', 'Sí, anular.', { despues: 2000 })
    await t.mostrar('css=main div.tarjeta:has-text("Los que ya pasaron")', 'Los que ya pasaron quedan abajo, con lo que pasó con cada uno.')
    // Cobrado
    await t.tocar('css=main [role=radio]:has-text("nos dieron")', 'Volvamos a los que nos dieron.')
    await t.tocar(fila('Sucesión Ramírez'), 'Tocá el cheque.')
    await t.tocar('css=[role=dialog] button:text-is("Ya lo cobramos o depositamos")', 'Cuando lo depositan o lo cobran: "Ya lo cobramos o depositamos".')
    await t.elegir('lbl=Dónde entró la plata', 'Galicia', 'Dónde entró la plata. Si lo cambiaron por efectivo, Efectivo.')
    await t.tocar('css=[role=dialog] button:text-is("Marcar como cobrado")', '"Marcar como cobrado".', { despues: 2000 })
    await t.tocar('css=main div.tarjeta:has-text("Los que ya pasaron") li:has-text("Sucesión Ramírez") >> nth=0', 'Si se equivocaron, se abre de nuevo…')
    await t.mostrar('css=[role=dialog] button:has-text("Me equivoqué")', '…y "Me equivoqué: todavía no se cobró" lo vuelve a pendiente.')
    await t.tocar(CERRAR, 'Lo dejamos así.')
    // Endosado
    await t.tocar(fila('Cliente de ejemplo'), 'Si lo usaron para pagarle a otro…')
    await t.tocar('css=[role=dialog] button:text-is("Lo entregamos a un tercero")', '…"Lo entregamos a un tercero".')
    await t.mostrar(DLG, 'La plata no pasa por sus cuentas. Lo que pagaron con él se carga como gasto.')
    await t.tocar('css=[role=dialog] button:text-is("Sí, lo entregamos")', 'Sí, lo entregamos.', { despues: 2000 })
    // Rechazado y corregir datos
    await t.tocar(fila('Transportes del Sur'), 'Este es de los camiones.')
    await t.tocar('css=[role=dialog] button:text-is("Vino rechazado")', 'Si el banco lo rechaza: "Vino rechazado".')
    await t.mostrar(DLG, 'Queda como rechazado y deja de contar. Si después les pagan, se anota aparte.')
    await t.tocar('css=[role=dialog] button:text-is("No")', 'Este no vino rechazado: "No".')
    await t.tocar('css=[role=dialog] button:has-text("Cambiar monto, fecha o datos")', 'Para corregir la fecha o los datos: "Cambiar…".')
    await t.fecha('css=[role=dialog] input[type=date]', '2027-01-22', 'Por ejemplo, la fecha de cobro.')
    await t.mostrar('css=[role=dialog] button:text-is("Borrar"), [role=dialog] button[type=submit]', 'Abajo, "Borrar" lo borra como si nunca se hubiera cargado.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar.', { despues: 2000 })
  },
}

// Parte 7: cuentas, pases de plata (transferencia, extracción, compra de
// dólares), corregir el saldo, editar o dejar de usar una cuenta.
const DLG = 'css=[role=dialog]'
const CERRAR = 'css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]'
async function pase(t, { sale, entra, monto, montoEntra, nota, intro }) {
  await t.tocar('css=main button:text-is("Pasar plata")', intro)
  await t.elegir('css=[role=dialog] select >> nth=0', sale, 'De qué cuenta sale.')
  await t.elegir('css=[role=dialog] select >> nth=1', entra, 'A cuál entra.')
  if (montoEntra) {
    await t.escribir('lbl=Cuánto sale', monto, 'Cuántos pesos salieron…')
    await t.escribir('lbl=Cuánto entra', montoEntra, '…y cuántos dólares entraron.')
    await t.mostrar('css=[role=dialog] :text-matches("Quedó a .* por dólar")', 'La app calcula a cuánto quedó el dólar.')
  } else {
    await t.escribir('lbl=Monto', monto, 'Cuánto.')
  }
  if (nota) await t.escribir('css=[role=dialog] input[placeholder="Opcional"]', nota, 'Una nota, si quieren.')
  await t.tocar('css=[role=dialog] button[type=submit]', 'Guardar. No cuenta como gasto ni como ingreso: solo mueve la plata.', { despues: 2000 })
}
export default {
  id: '07-cuentas',
  parte: 7,
  titulo: 'Cuentas y pases de plata',
  desde: '06c-buscar-corregir',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    await t.pestana('Cuentas', 'La pestaña Cuentas: cuánta plata hay en cada lado.', { despues: 2000 })
    await t.mostrar('css=main div.panel:has-text("Tienen en pesos")', 'Arriba, el total en pesos y en dólares, los cheques por debitarse y lo que deben las tarjetas.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Efectivo y bancos"))', 'Cada cuenta con su saldo de hoy. "Agregar" suma otra cuenta.')
    await pase(t, { sale: 'Galicia', entra: 'Nación', monto: '200000', nota: 'Para el alquiler', intro: 'Para mover plata entre cuentas propias: "Pasar plata". Por ejemplo, una transferencia.' })
    await pase(t, { sale: 'Galicia', entra: 'Efectivo', monto: '100000', intro: 'Una extracción del cajero es lo mismo: del banco al efectivo.' })
    await pase(t, { sale: 'Nación', entra: 'Dólares', monto: '1200000', montoEntra: '1000', intro: 'Y una compra de dólares: de pesos a dólares.' })
    await t.tocar('css=main a:has-text("Banco Galicia · Cuenta corriente")', 'Tocá una cuenta para ver su detalle.', { despues: 2000 })
    await t.mostrar('css=main section.panel.space-y-3', 'El saldo de hoy, y cuánto quedaría cuando se debiten los cheques.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Cheques por debitarse"))', 'Los cheques nuestros que todavía no se debitaron de esta cuenta.')
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Movimientos")) li:has-text("Pase a Nación"), main :is(section,.tarjeta,.panel):has(h2:has-text("Movimientos")) :is(li,div):has(> * [aria-label^="Borrar"]) >> nth=0', 'Los movimientos de la cuenta, con los pases que acaban de hacer.')
    await t.tocar('css=main [aria-label^="Borrar: Pase"] >> nth=0', 'Un pase mal cargado se borra con el tachito.')
    await t.mostrar(DLG, 'Pide confirmar.')
    await t.tocar('css=[role=dialog] button:text-is("No")', 'Esta vez no.')
    await t.tocar('css=main button:text-is("Corregir saldo")', 'Si el saldo no coincide con el del banco: "Corregir saldo".')
    await t.escribir('lbl=Saldo real', '4700000', 'Escribí el saldo que muestra el banco.')
    await t.mostrar('lbl=El saldo real es negativo', 'Si la cuenta está en rojo, se prende esto.')
    await t.tocar('css=[role=dialog] button[type=submit]', 'Corregir. La app se acomoda sin inventar un gasto.', { despues: 2000 })
    await t.tocar('css=main button:text-is("Editar")', '"Editar" cambia los datos de la cuenta.')
    await t.mostrar('lbl=En uso', 'Si dejan de usar una cuenta, se apaga "En uso": deja de aparecer al cargar, pero queda su historia.')
    await t.mostrar('css=[role=dialog] button:has-text("Borrar")', 'Borrarla solo se puede si no tiene movimientos.')
    await t.tocar(CERRAR, 'Cerramos sin cambiar nada.')
  },
}

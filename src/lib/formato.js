// Plata en pesos: '$ 1.234.567'. Los montos se guardan con centavos pero se
// muestran redondeados al peso, que es como los piensa la familia.

const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export const MENOS = '−'

/**
 * plata(1665000)            → '$ 1.665.000'
 * plata(-650000)            → '− $ 650.000'
 * plata(255000, {signo})    → '+ $ 255.000'
 */
export function plata(valor, { signo = false, moneda = 'ARS' } = {}) {
  const exacto = Number(valor) || 0
  // Los dólares se muestran con sus centavos, y también lo que no llega a un peso.
  if ((moneda === 'USD' || Math.abs(exacto) < 1) && Math.round(Math.abs(exacto) * 100) % 100 !== 0) {
    const texto = plataExacta(Math.abs(exacto), { moneda })
    return exacto < 0 ? `${MENOS} ${texto}` : signo ? `+ ${texto}` : texto
  }
  const n = Math.round(exacto)
  const texto = `${moneda === 'USD' ? 'US$' : '$'} ${miles(Math.abs(n))}`
  if (n < 0) return `${MENOS} ${texto}`
  if (signo && n > 0) return `+ ${texto}`
  return texto
}

/** Con centavos, para cuando importan (el detalle de un movimiento). */
export function plataExacta(valor, { moneda = 'ARS' } = {}) {
  const n = Number(valor) || 0
  const centavos = Math.round(Math.abs(n) * 100)
  const enteros = Math.floor(centavos / 100)
  const resto = centavos % 100
  const texto = `${moneda === 'USD' ? 'US$' : '$'} ${miles(enteros)}${resto ? `,${String(resto).padStart(2, '0')}` : ''}`
  return n < 0 ? `${MENOS} ${texto}` : texto
}

/**
 * El punto en un campo de monto puede ser dos cosas: el separador de miles
 * de Argentina ("65.000") o los decimales de un teclado o de un resumen del
 * banco ("1500.50", "1,500.50"). Se decide por lo que viene después del
 * último punto:
 *   · tres cifras: son miles ("65.000", "1.500.000");
 *   · una o dos cifras, o ninguna todavía: son centavos ("12.50"), o alguien
 *     que está a mitad de escribir los miles ("65.0" camino a "65.000").
 * Mientras se escribe, ese punto dudoso se deja a la vista tal cual
 * (ver formatearEntrada) y recién se decide con la tercera cifra.
 */
function conComaDecimal(texto) {
  const t = String(texto ?? '').trim()
  const corte = t.lastIndexOf('.')
  if (corte === -1 || t.indexOf(',', corte) !== -1) return t
  const antes = t.slice(0, corte)
  const despues = t.slice(corte + 1)
  return /^\d{0,2}$/.test(despues) ? `${antes.replace(/[.,]/g, '')},${despues}` : t
}

/**
 * Lo que se escribe en el campo de monto: '1.234.567,5' → 1234567.5.
 * El punto es separador de miles y la coma de decimales, como en Argentina.
 * Devuelve null si no hay un número válido.
 */
export function leerMonto(texto) {
  if (texto === null || texto === undefined) return null
  const limpio = conComaDecimal(texto).replace(/[^\d,]/g, '')
  if (!limpio) return null
  const [enteros, decimales = ''] = limpio.split(',')
  const n = Number(`${enteros || '0'}.${decimales.slice(0, 2) || '0'}`)
  return Number.isFinite(n) ? n : null
}

// Doce cifras alcanzan para cualquier monto real y evitan números que ya no se pueden sumar bien.
const enteros = (cifras) => cifras.replace(/^0+(?=\d)/, '').slice(0, 12)
// Un punto seguido de menos de tres cifras al final, sin coma: todavía no se sabe qué es.
const DUDOSO = /^[\d.]*\.\d{0,2}$/

/**
 * Reescribe lo tipeado con puntos de miles mientras se escribe.
 * `anterior` es lo que había en el campo antes de esta tecla: hace falta para
 * distinguir "1.50" recién escrito (queda a la espera de la tercera cifra) de
 * "1.50" que quedó al borrar una cifra de "1.500" (es ciento cincuenta).
 */
export function formatearEntrada(texto, anterior = '') {
  const t = String(texto ?? '').trim().replace(/[^\d.,]/g, '')
  if (!t) return ''
  if (!t.includes(',') && DUDOSO.test(t)) {
    const corte = t.lastIndexOf('.')
    const antes = t.slice(0, corte).replace(/\D/g, '')
    const despues = t.slice(corte + 1)
    const borrando = t.length < String(anterior ?? '').length && !DUDOSO.test(String(anterior))
    // "1500.50" pegado o un punto sin nada adelante no pueden ser miles.
    const sinDuda = !t.slice(0, corte).includes('.') && antes.length > 3
    if (borrando) return miles(enteros(antes + despues))
    if (!antes) return `0,${despues}`
    if (sinDuda) return `${miles(enteros(antes))},${despues}`
    return `${miles(enteros(antes))}.${despues}`
  }
  // Con coma, o con el último punto seguido de tres cifras o más.
  const ultimaComa = t.lastIndexOf(',')
  const ultimoPunto = t.lastIndexOf('.')
  // "1,500.50": la coma eran los miles.
  const limpio = (ultimaComa !== -1 && ultimoPunto > ultimaComa ? conComaDecimal(t) : t).replace(/[^\d,]/g, '')
  if (!limpio) return ''
  const coma = limpio.indexOf(',')
  if (coma === -1) return miles(enteros(limpio))
  const decimales = limpio.slice(coma + 1).replace(/,/g, '').slice(0, 2)
  return `${miles(enteros(limpio.slice(0, coma)) || '0')},${decimales}`
}

/** Para poner un monto guardado en el campo de edición. */
export function montoAEntrada(valor) {
  // Siempre el valor sin signo: los campos no escriben negativos, el signo
  // lo maneja cada formulario ("está en rojo").
  const centavos = Math.round(Math.abs(Number(valor) || 0) * 100)
  const enteros = Math.floor(centavos / 100)
  const resto = centavos % 100
  return resto ? `${miles(enteros)},${String(resto).padStart(2, '0')}` : miles(enteros)
}

export function porcentaje(valor) {
  return `${Math.round(valor)} %`
}

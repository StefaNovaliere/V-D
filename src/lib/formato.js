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
 * Algunos teclados y los resúmenes del banco usan el punto para los decimales
 * ("1500.50", "1,500.50"). Acá se pasa a la forma de Argentina, con coma,
 * para que no se lea cien veces más grande. Solo cuando no hay duda:
 *   · un punto al final: alguien empezando a escribir los centavos;
 *   · una coma antes del último punto: formato "1,500.50";
 *   · un solo punto con más de tres cifras adelante ("1500.50"): no puede
 *     ser separador de miles.
 * "1.50" se deja como está: es lo que queda al borrar una cifra de "1.500".
 */
function conComaDecimal(texto) {
  const t = String(texto ?? '').trim()
  const corte = t.lastIndexOf('.')
  if (corte === -1 || t.indexOf(',', corte) !== -1) return t
  const antes = t.slice(0, corte)
  const despues = t.slice(corte + 1)
  const esDecimal = despues === ''
    || (antes.includes(',') && /^\d{1,2}$/.test(despues))
    || (!antes.includes('.') && antes.replace(/\D/g, '').length > 3 && /^\d{1,2}$/.test(despues))
  return esDecimal ? `${antes.replace(/[.,]/g, '')},${despues}` : t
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

/** Reescribe lo tipeado con puntos de miles mientras se escribe. */
export function formatearEntrada(texto) {
  const limpio = conComaDecimal(texto).replace(/[^\d,]/g, '')
  if (!limpio) return ''
  const coma = limpio.indexOf(',')
  // Doce cifras alcanzan para cualquier monto real y evitan números que ya no se pueden sumar bien.
  const enteros = (coma === -1 ? limpio : limpio.slice(0, coma)).replace(/^0+(?=\d)/, '').slice(0, 12)
  if (coma === -1) return miles(enteros)
  const decimales = limpio.slice(coma + 1).replace(/,/g, '').slice(0, 2)
  return `${miles(enteros || '0')},${decimales}`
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

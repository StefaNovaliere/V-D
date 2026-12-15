// Entrada simple: una contraseña y después "¿quién sos?".
//
// Por debajo cada persona sigue teniendo su propia cuenta de Supabase (así
// cada movimiento queda a nombre de quien lo cargó y la base sigue protegida),
// pero nadie tiene que escribir un email: las cuentas se crean con direcciones
// internas inventadas y la app las conoce por la variable VITE_PERFILES.
//
//   VITE_PERFILES="Laura:laura@cuentas.familia,Joel:joel@cuentas.familia"
//
// Si la variable no está, la app pide email y contraseña como antes.

export function leerPerfiles(texto) {
  return (texto ?? '')
    .split(',')
    .map((parte) => {
      const corte = parte.indexOf(':')
      if (corte < 1) return null
      const nombre = parte.slice(0, corte).trim()
      const email = parte.slice(corte + 1).trim().toLowerCase()
      return nombre && /^\S+@\S+$/.test(email) ? { nombre, email } : null
    })
    .filter(Boolean)
}

export const PERFILES = leerPerfiles(import.meta.env?.VITE_PERFILES)

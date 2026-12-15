// Lo último que eligió cada persona al cargar: el área y con qué pagó. Queda
// en el celular, para que la próxima carga arranque con eso ya marcado.

const clave = (usuarioId) => `cuentas-familia-ultimos-${usuarioId ?? 'nadie'}`

export function leerUltimos(usuarioId) {
  try {
    return JSON.parse(localStorage.getItem(clave(usuarioId))) ?? {}
  } catch {
    return {}
  }
}

export function guardarUltimos(usuarioId, { area, tipo, cuentaId }) {
  try {
    const previos = leerUltimos(usuarioId)
    localStorage.setItem(clave(usuarioId), JSON.stringify({ ...previos, area, [tipo]: cuentaId ?? null }))
  } catch {
    // Sin lugar o en modo privado: no pasa nada, la próxima vez elige de nuevo.
  }
}

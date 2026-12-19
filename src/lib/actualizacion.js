// Que la app se actualice sola. Es una PWA: el service worker guarda la app
// en el teléfono para que abra rápido y sin señal, y por eso seguía mostrando
// la versión vieja hasta que alguien borrara la caché a mano. Ahora, cada vez
// que se abre la app (o se vuelve a ella), se fija si hay una versión nueva;
// si la hay, la instala y recarga la página sola.
//
// Lo único que no se interrumpe es una carga a medio hacer: si están en el
// formulario de un gasto o con una hoja abierta (una cuenta, un cheque),
// recarga recién cuando salen de ahí.

let hayVersionNueva = false

/** Si en esta pantalla recargar haría perder lo que están escribiendo. */
const estanEscribiendo = () => /^\/(nuevo|movimiento\/)/.test(window.location.pathname)
  || Boolean(document.querySelector('[role="dialog"], dialog[open]'))

function recargar() {
  if (estanEscribiendo()) {
    hayVersionNueva = true
    return
  }
  window.location.reload()
}

/** Para el cambio de pantalla: si quedó una versión nueva esperando, recarga ahora. */
export function recargarSiHayVersionNueva() {
  if (hayVersionNueva && !estanEscribiendo()) window.location.reload()
}

export function vigilarActualizaciones() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
  // La primera vez que se instala no hay versión vieja que reemplazar.
  const habiaVersion = Boolean(navigator.serviceWorker.controller)
  let recargando = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersion || recargando) return
    recargando = true
    recargar()
  })

  navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((registro) => {
    const buscar = () => registro.update().catch(() => {})
    // En el iPhone la app instalada no se recarga al volver a ella: se busca
    // la versión nueva cada vez que vuelve a primer plano.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return
      if (hayVersionNueva) recargarSiHayVersionNueva()
      else buscar()
    })
  }).catch(() => {
    // Sin service worker la app anda igual, solo no funciona sin señal.
  })
}

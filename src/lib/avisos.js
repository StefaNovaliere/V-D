// Avisos al celular (Web Push). El navegador da una "suscripción" que se
// guarda en push_suscripciones; la Edge Function recordatorios-diarios la usa
// para mandar los avisos. Acá solo está lo del navegador; guardar o borrar la
// suscripción en la base lo hace el store (activarAvisos / desactivarAvisos).

import { usaCamiones } from './areas.js'

const CLAVE_PUBLICA = import.meta.env.VITE_VAPID_PUBLIC_KEY

export function estadoSoporte(demo = false) {
  if (demo) return { ok: false, motivo: 'En la demostración no hay avisos.' }
  if (!CLAVE_PUBLICA) return { ok: false, motivo: 'Los avisos todavía no están habilitados. Los habilita quien administra la app; no hay que hacer nada en este celular.' }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    return {
      ok: false,
      motivo: esIos
        ? 'En iPhone los avisos funcionan solo con la app instalada: Safari → Compartir → "Agregar a inicio", y abrila desde el ícono.'
        : 'Este navegador no permite avisos.',
    }
  }
  if (Notification.permission === 'denied') {
    return { ok: false, motivo: 'Los avisos están bloqueados para esta app en la configuración del navegador.' }
  }
  return { ok: true }
}

function claveABytes(base64) {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + relleno).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

async function registro() {
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) throw new Error('La app todavía no terminó de instalarse. Recargá la página y probá de nuevo.')
  return reg
}

export async function suscripcionActual(demo = false) {
  if (!estadoSoporte(demo).ok) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

/** Pide permiso y la suscripción de este navegador: { endpoint, p256dh, auth, dispositivo }. */
export async function pedirSuscripcion() {
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') throw new Error('Sin permiso no se pueden mandar avisos.')
  const reg = await registro()
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(CLAVE_PUBLICA) })
  const { endpoint, keys } = sub.toJSON()
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth, dispositivo: navigator.userAgent.slice(0, 120) }
}

/** Muestra un aviso de prueba desde el propio teléfono. */
export async function avisoDePrueba() {
  const reg = await registro()
  await reg.showNotification('Así se ven los avisos', {
    body: usaCamiones() ? 'Vence mañana: Seguro de los camiones. $ 540.000.' : 'Vence mañana: Alquiler. $ 540.000.',
    icon: '/icons/icon-192.png',
    lang: 'es-AR',
  })
}

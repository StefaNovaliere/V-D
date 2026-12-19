// Pagar en partes: lo que arma y revisa el formulario (src/components/PagoEnPartes.jsx).

import { esTarjeta } from './cuentas.js'

let siguiente = 0

/** Una parte vacía (o con el medio que ya estaba elegido en el formulario). */
export function parteNueva(medio = { cuentaId: null, cheque: false }) {
  siguiente += 1
  return { clave: siguiente, medio, montoTexto: '', cuotasTexto: '1', cheque: { numero: '', fecha_pago: '' } }
}

/** Lo que el formulario manda a guardarEnPartes, con los montos ya completos. */
export function partesParaGuardar(partes, montos, cuentas) {
  return partes.map((p, i) => {
    const cuenta = cuentas.find((c) => c.id === p.medio.cuentaId)
    return {
      monto: montos[i],
      cuenta_id: p.medio.cuentaId,
      cuotas: !p.medio.cheque && esTarjeta(cuenta) ? Math.min(120, Math.max(1, parseInt(p.cuotasTexto, 10) || 1)) : 1,
      cheque: p.medio.cheque ? { numero: p.cheque.numero, fecha_pago: p.cheque.fecha_pago, contraparte: '', banco: '' } : null,
    }
  })
}

/** Lo que falta en alguna parte para poder guardar, o null. */
export function faltaEnPartes(partes, cuentas) {
  for (const [i, p] of partes.entries()) {
    const cuenta = cuentas.find((c) => c.id === p.medio.cuentaId)
    if (p.medio.cheque) {
      if (!cuenta || cuenta.tipo !== 'banco') return `Parte ${i + 1}: elegí de qué cuenta de banco es el cheque.`
      if (!p.cheque.fecha_pago) return `Parte ${i + 1}: poné para qué fecha es el cheque.`
    } else if (!p.medio.cuentaId) {
      return `Parte ${i + 1}: elegí con qué se pagó.`
    }
  }
  return null
}


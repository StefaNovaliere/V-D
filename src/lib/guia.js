// La guía de primeros pasos: qué falta configurar, mirando lo que ya cargaron.
// Un paso está listo si los datos lo muestran o si lo marcaron a mano
// ("listo" o "no lo usamos"), que se guarda en configuracion.pasos_omitidos.

import { esTarjeta } from './cuentas.js'
import { esEstudio, negocio, usaCamiones } from './areas.js'

export function pasosDeLaGuia({ cuentas, cheques, gastosFijos, personas, configuracion, misCargas }) {
  const guardados = configuracion?.pasos_omitidos
  const marcados = new Set(Array.isArray(guardados) ? guardados : [])
  const tarjetas = cuentas.filter(esTarjeta)
  const pasos = [
    {
      clave: 'cuentas',
      titulo: 'Efectivo y cuentas de banco',
      texto: 'Cada cuenta de banco con el saldo de hoy, y cuánto efectivo tienen. Desde ahí la app suma y resta sola, y ustedes ven cuánto hay en cada una.',
      // El efectivo viene creado en cero: el paso está hecho cuando cargan un banco o le ponen saldo.
      listo: cuentas.some((c) => c.tipo === 'banco' || (c.tipo === 'efectivo' && Number(c.saldo_inicial) !== 0)),
      manual: 'Ya está todo cargado',
    },
    {
      clave: 'tarjetas',
      titulo: 'Tarjetas de crédito',
      texto: 'Con el límite y los días de cierre y vencimiento, para ver cuánto queda disponible y cuánto viene en cada resumen.',
      listo: tarjetas.length > 0,
      omitir: 'No usamos tarjeta',
    },
    tarjetas.length > 0 && {
      clave: 'cuotas',
      titulo: 'Cuotas que ya vienen pagando',
      texto: 'Las compras en cuotas hechas antes de empezar: se carga la compra, cuántas cuotas eran y cuántas ya pagaron. Así los próximos resúmenes dan bien.',
      listo: false,
      manual: 'Ya las cargamos',
      omitir: 'No tenemos cuotas',
    },
    {
      clave: 'cheques',
      titulo: 'Cheques dando vueltas',
      texto: 'Los que dieron y todavía no se debitaron, y los que recibieron y falta cobrar.',
      listo: cheques.length > 0,
      omitir: 'No hay ninguno',
    },
    {
      clave: 'dolares',
      titulo: 'Dólares',
      texto: 'Si guardan, cobran o pagan en dólares, la app lleva el saldo en dólares aparte y convierte cada movimiento a pesos con la cotización que ustedes pongan.',
      listo: Boolean(configuracion?.usa_dolares),
      omitir: 'No manejamos dólares',
    },
    {
      clave: 'categorias',
      titulo: 'Categorías',
      texto: `Los rubros de gastos e ingresos de ${usaCamiones() ? `la casa, ${negocio()} y los camiones` : `la casa y ${negocio()}`}. Vienen los más comunes: agreguen los que falten y escondan los que no usen.`,
      listo: false,
      manual: 'Están bien así',
    },
    {
      clave: 'fijos',
      titulo: 'Gastos fijos y vencimientos',
      texto: `Alquiler, expensas, servicios, seguros, impuestos. La app avisa antes de que venzan. Los que comparten la casa y ${negocio()} se reparten en porcentajes.`,
      listo: gastosFijos.length > 0,
      omitir: 'Más adelante',
    },
    {
      clave: 'sueldos',
      titulo: 'Sueldos',
      texto: `Las personas a las que les pagan sueldo (${esEstudio() ? 'la secretaria, la niñera' : 'una empleada, la niñera'}), para llevar los pagos y el aguinaldo.`,
      listo: personas.length > 0,
      omitir: 'No pagamos sueldos',
    },
    // Mis Cargas es solo para los camiones.
    usaCamiones() && {
      clave: 'mis_cargas',
      titulo: 'Conectar Mis Cargas',
      texto: 'Para que el ingreso de los camiones llegue solo todos los meses, sin cargarlo a mano.',
      listo: Boolean(misCargas?.conectado),
      omitir: 'Más adelante',
    },
    {
      clave: 'avisos',
      titulo: 'Avisos en el celular',
      texto: 'Para que avise cuando vence un resumen, un cheque o un gasto fijo. Se activa en cada celular.',
      listo: false,
      manual: 'Ya los activamos',
      omitir: 'No queremos avisos',
    },
  ].filter(Boolean)
  return pasos.map((p) => ({ ...p, marcado: marcados.has(p.clave), hecho: p.listo || marcados.has(p.clave) }))
}

export function avanceDeLaGuia(pasos) {
  const hechos = pasos.filter((p) => p.hecho).length
  return { hechos, total: pasos.length, completa: hechos === pasos.length, siguiente: pasos.find((p) => !p.hecho) ?? null }
}

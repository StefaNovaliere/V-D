import { Plus, X } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { SelectorMedio } from './Medios.jsx'
import { Rotulo } from './ui.jsx'
import { esTarjeta, montosDelPago, planDeCuotas, resumenDe } from '../lib/cuentas.js'
import { parteNueva } from '../lib/pagoEnPartes.js'
import { nombreMes } from '../lib/fechas.js'
import { formatearEntrada, leerMonto, plata } from '../lib/formato.js'

const CUOTAS = [1, 3, 6, 12]
/**
 * Un gasto pagado con varios medios: cada parte con su medio y su monto. Una
 * sola parte puede quedar sin monto: se completa con lo que falta.
 */
export default function PagoEnPartes({ total, fecha, partes, onCambio }) {
  const cuentas = useStore((s) => s.cuentas)
  const cambiar = (clave, cambios) => onCambio(partes.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))
  const { falta } = montosDelPago(total, partes.map((p) => leerMonto(p.montoTexto)))
  const vacias = partes.filter((p) => !(leerMonto(p.montoTexto) > 0))

  return (
    <div className="space-y-3">
      <Rotulo>¿Con qué se pagó? · en partes</Rotulo>
      {partes.map((p, i) => {
        const cuenta = cuentas.find((c) => c.id === p.medio.cuentaId)
        const tarjeta = !p.medio.cheque && esTarjeta(cuenta) ? cuenta : null
        const cuotas = Math.min(120, Math.max(1, parseInt(p.cuotasTexto, 10) || 1))
        const monto = leerMonto(p.montoTexto) ?? (vacias.length === 1 && vacias[0].clave === p.clave && falta > 0 ? falta : null)
        const resumen = tarjeta && fecha ? resumenDe(fecha, tarjeta) : null
        const plan = tarjeta && monto && resumen ? planDeCuotas({ monto, cuotas, pagadas: 0, primerResumen: resumen, tarjeta }) : null
        return (
          <section key={p.clave} className="space-y-3 rounded-xl border border-borde p-3" aria-label={`Parte ${i + 1}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">Parte {i + 1}</span>
              {partes.length > 2 && (
                <button type="button" className="boton-fantasma px-2" onClick={() => onCambio(partes.filter((x) => x.clave !== p.clave))}>
                  <X size={16} /> Sacar
                </button>
              )}
            </div>
            <label className="flex items-baseline gap-2 border-b border-control pb-1">
              <span className="sr-only">Monto de la parte {i + 1}</span>
              <span className="text-titulo font-semibold text-suave">$</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder={vacias.length === 1 && vacias[0].clave === p.clave && falta > 0 ? `${plata(falta).replace(/^\$\s?/, '')} (lo que falta)` : '0'}
                value={p.montoTexto}
                onChange={(e) => cambiar(p.clave, { montoTexto: formatearEntrada(e.target.value, p.montoTexto) })}
                className="num min-w-0 flex-1 bg-transparent text-titulo font-semibold text-tinta placeholder:text-control focus:outline-none"
              />
            </label>
            <SelectorMedio
              tipo="gasto"
              valor={p.medio}
              titulo=""
              conMedioObligatorio
              onCambio={(medio) => cambiar(p.clave, { medio, cuotasTexto: '1' })}
            />
            {tarjeta && (
              <div className="space-y-2 border-l border-control pl-3">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Cuotas de la parte ${i + 1}`}>
                  {CUOTAS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={cuotas === n}
                      onClick={() => cambiar(p.clave, { cuotasTexto: String(n) })}
                      className={`chip min-w-[3rem] ${cuotas === n ? 'elegido' : 'sin-elegir'}`}
                    >
                      {n === 1 ? '1 pago' : n}
                    </button>
                  ))}
                  <input
                    className="campo num w-20 py-1.5 text-center"
                    inputMode="numeric"
                    aria-label={`Cantidad de cuotas de la parte ${i + 1}`}
                    value={p.cuotasTexto}
                    onChange={(e) => { const n = e.target.value.replace(/\D/g, '').slice(0, 3); cambiar(p.clave, { cuotasTexto: n && Number(n) > 120 ? '120' : n }) }}
                  />
                </div>
                {resumen && (
                  <p className="text-chico text-suave">
                    {plan && plan.length > 1
                      ? `${plan.length} cuotas de ${plata(plan.at(-1).monto)}, desde el resumen de ${nombreMes(resumen)}.`
                      : `Entra en el resumen de ${nombreMes(resumen)}.`}
                  </p>
                )}
              </div>
            )}
            {p.medio.cheque && (
              <div className="space-y-3 border-l border-control pl-3">
                <label className="block">
                  <Rotulo className="mb-2">Cuenta del cheque</Rotulo>
                  <select className="campo" value={cuenta?.tipo === 'banco' ? cuenta.id : ''} onChange={(e) => cambiar(p.clave, { medio: { cuentaId: e.target.value || null, cheque: true } })}>
                    <option value="">Elegí la cuenta…</option>
                    {cuentas.filter((c) => c.tipo === 'banco' && c.moneda === 'ARS' && c.activa).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <Rotulo className="mb-2">Número</Rotulo>
                    <input className="campo num" inputMode="numeric" value={p.cheque.numero} onChange={(e) => cambiar(p.clave, { cheque: { ...p.cheque, numero: e.target.value } })} placeholder="Opcional" maxLength={20} />
                  </label>
                  <label className="block">
                    <Rotulo className="mb-2">Fecha del cheque</Rotulo>
                    <input type="date" min="2020-01-01" max="2040-12-31" className="campo" value={p.cheque.fecha_pago} onChange={(e) => cambiar(p.clave, { cheque: { ...p.cheque, fecha_pago: e.target.value } })} />
                  </label>
                </div>
              </div>
            )}
          </section>
        )
      })}
      <button type="button" className="boton-fantasma" onClick={() => onCambio([...partes, parteNueva()])}>
        <Plus size={18} /> Agregar otra parte
      </button>
      {total > 0 && (
        <p className={`text-chico ${falta < 0 || (falta > 0 && vacias.length !== 1) ? 'text-aviso' : 'text-suave'}`} aria-live="polite">
          {falta === 0
            ? `Las partes suman el total: ${plata(total)}.`
            : falta < 0
              ? `Las partes se pasan por ${plata(-falta)} del total.`
              : vacias.length === 1
                ? `La parte sin monto se completa con ${plata(falta)}.`
                : `Faltan ${plata(falta)} para llegar al total.`}
        </p>
      )}
      <p className="text-chico text-suave">
        Cada parte mueve su cuenta, su tarjeta o su cheque. En las listas se ve un renglón por parte, porque la de tarjeta
        o la de cheque puede contar en otro mes.
      </p>
    </div>
  )
}

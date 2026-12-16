import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { siguienteVencimiento } from '../lib/calculos.js'
import { AREA, AREAS_DE_CARGA, FRECUENCIAS } from '../lib/areas.js'
import { fechaLarga, hoy } from '../lib/fechas.js'
import { formatearEntrada, leerMonto, montoAEntrada } from '../lib/formato.js'
import { Campo, Hoja, Interruptor, Segmentado } from './ui.jsx'
import { Reparto, SelectCategoria, SelectorMedio } from './Medios.jsx'
import { partesDeReparto, repartoAFormulario, repartoValido } from '../lib/cuentas.js'

function CampoMonto({ valor, onCambio, etiqueta = 'Monto', moneda = 'ARS', ayuda }) {
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-suave">{moneda === 'USD' ? 'US$' : '$'}</span>
        <input
          className={`campo num ${moneda === 'USD' ? 'pl-14' : 'pl-8'}`}
          inputMode="decimal"
          value={valor}
          onChange={(e) => onCambio(formatearEntrada(e.target.value, valor))}
          placeholder="0"
        />
      </div>
    </Campo>
  )
}

/**
 * Pagar un gasto fijo: carga el gasto y corre el vencimiento. Se puede
 * cambiar el monto (el seguro aumenta) y la fecha (se pagó otro día).
 */
export function HojaPagar({ fijo, onCerrar }) {
  const pagarGastoFijo = useStore((s) => s.pagarGastoFijo)
  const avisar = useStore((s) => s.avisar)
  const [monto, setMonto] = useState(fijo ? montoAEntrada(fijo.monto) : '')
  const [fecha, setFecha] = useState(hoy())
  const [medio, setMedio] = useState({ cuentaId: fijo?.cuenta_id ?? null, cheque: false })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  async function pagar(e) {
    e.preventDefault()
    const n = leerMonto(monto)
    if (!n) return setError('Escribí el monto que pagaron.')
    setGuardando(true)
    try {
      await pagarGastoFijo(fijo, { fecha, monto: n, cuenta_id: medio.cuentaId ?? null })
      avisar(`${fijo.concepto}: pago cargado`)
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <Hoja abierta={Boolean(fijo)} onCerrar={onCerrar} titulo={`Pagar ${fijo?.concepto ?? ''}`}>
      {fijo && (
        <form onSubmit={pagar} className="space-y-4">
          <p className="text-base text-suave">
            Vence el {fechaLarga(fijo.proximo_vencimiento)}. Al pagarlo se carga el gasto en {AREA[fijo.area].nombre} y
            el próximo vencimiento pasa al {fechaLarga(siguienteVencimiento(fijo.proximo_vencimiento, fijo.frecuencia, fijo.dia_del_mes), true)}.
            {repartoValido(fijo.reparto) && ` Se reparte: ${fijo.reparto.map((p) => `${AREA[p.area].nombre} ${p.pct} %`).join(', ')}.`}
          </p>
          <CampoMonto valor={monto} onCambio={setMonto} etiqueta="Monto pagado" />
          <Campo etiqueta="Fecha de pago">
            <input type="date" className="campo" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </Campo>
          <SelectorMedio tipo="gasto" valor={medio} onCambio={setMedio} sinCheque titulo="¿Con qué lo pagaron? (si no eligen nada, no baja el saldo de ninguna cuenta)" />
          {error && <p role="alert" className="text-base text-negativo">{error}</p>}
          <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Cargar el pago'}
          </button>
        </form>
      )}
    </Hoja>
  )
}

const opcionDeArea = (a) => ({ valor: a, nombre: AREA[a].nombre, area: a })

/** Alta o edición de un gasto fijo con vencimiento. */
export function HojaGastoFijo({ abierta, fijo, inicial, onCerrar }) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={fijo ? 'Editar vencimiento' : 'Nuevo vencimiento'}>
      {abierta && <FormGastoFijo key={fijo?.id ?? 'nuevo'} fijo={fijo} inicial={inicial} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormGastoFijo({ fijo, inicial, onCerrar }) {
  const categorias = useStore((s) => s.categorias)
  const guardarGastoFijo = useStore((s) => s.guardarGastoFijo)
  const borrarGastoFijo = useStore((s) => s.borrarGastoFijo)
  const avisar = useStore((s) => s.avisar)
  const base = fijo ?? inicial ?? {}
  const [area, setArea] = useState(base.area ?? 'casa')
  const [categoriaId, setCategoriaId] = useState(
    base.categoria_id ?? categorias.find((c) => c.area === (base.area ?? 'casa') && c.tipo === 'gasto' && c.clave === base.clave)?.id ?? '',
  )
  const [concepto, setConcepto] = useState(base.concepto ?? '')
  const [detalle, setDetalle] = useState(base.detalle ?? '')
  const [patente, setPatente] = useState(base.patente ?? '')
  const [monto, setMonto] = useState(base.monto ? montoAEntrada(base.monto) : '')
  const [frecuencia, setFrecuencia] = useState(base.frecuencia ?? 'mensual')
  const [vence, setVence] = useState(base.proximo_vencimiento ?? '')
  const [impositivo, setImpositivo] = useState(base.es_impositivo ?? false)
  const [automatico, setAutomatico] = useState(base.automatico ?? false)
  const [activo, setActivo] = useState(base.activo ?? true)
  const [medio, setMedio] = useState({ cuentaId: base.cuenta_id ?? null, cheque: false })
  const [reparto, setReparto] = useState(() => repartoAFormulario(base.reparto, base.area ?? 'casa'))
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const esSueldo = Boolean(fijo?.persona_id)


  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (!concepto.trim()) return setError('Poné un nombre, por ejemplo "Seguro".')
    if (!categoriaId) return setError('Elegí la categoría.')
    if (!vence) return setError('Elegí la fecha del próximo vencimiento.')
    const partes = partesDeReparto({ area, categoriaId, reparto })
    if (reparto.activo) {
      if (!partes) return setError('Para repartir, poné qué porcentaje va a otra área (o apagá "Repartir").')
      if (!repartoValido(partes)) return setError('Revisá el reparto: cada área necesita su categoría, y el área principal tiene que quedarse con una parte (las otras no pueden sumar 100 % o más).')
    }
    setGuardando(true)
    try {
      await guardarGastoFijo({
        area, categoria_id: categoriaId, concepto, detalle, patente,
        monto: leerMonto(monto) ?? 0, frecuencia, proximo_vencimiento: vence,
        es_impositivo: impositivo, automatico, activo,
        cuenta_id: medio.cuentaId ?? null,
        reparto: partes,
      }, fijo?.id)
      avisar('Vencimiento guardado')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarGastoFijo(fijo.id)
      avisar('Vencimiento borrado. Los pagos ya cargados quedan.')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {esSueldo ? (
        <p className="border-l border-control pl-3 text-base text-suave">
          Es el sueldo de {fijo.detalle}. El monto se cambia desde Sueldos; acá podés mover la fecha del próximo pago.
        </p>
      ) : (
        <>
          <Segmentado opciones={[...AREAS_DE_CARGA, ...(fijo?.area === 'camiones' ? ['camiones'] : [])].map(opcionDeArea)} valor={area} onCambio={(a) => { setArea(a); setCategoriaId(''); setReparto({ activo: false, areas: {} }) }} etiqueta="Área" />
          <Campo etiqueta="Nombre">
            <input className="campo" value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej.: Seguro del auto" />
          </Campo>
          <div>
            <span className="rotulo mb-1.5 block">Categoría</span>
            <SelectCategoria area={area} valor={categoriaId} onCambio={setCategoriaId} />
          </div>
          <CampoMonto valor={monto} onCambio={setMonto} etiqueta="Monto de cada pago" />
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Próximo vencimiento">
          <input type="date" className="campo" value={vence} onChange={(e) => setVence(e.target.value)} />
        </Campo>
        <Campo etiqueta="Se repite">
          <select className="campo" value={frecuencia} onChange={(e) => setFrecuencia(e.target.value)} disabled={esSueldo}>
            {FRECUENCIAS.map((f) => <option key={f.valor} value={f.valor}>{f.nombre}</option>)}
          </select>
        </Campo>
      </div>
      {!esSueldo && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Detalle">
            <input className="campo" value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Ej.: póliza del auto" />
          </Campo>
          {area === 'camiones' && (
            <Campo etiqueta="Patente">
              <input className="campo uppercase" value={patente} onChange={(e) => setPatente(e.target.value.toUpperCase())} placeholder="AE 412 KT" />
            </Campo>
          )}
        </div>
      )}
      {!esSueldo && categoriaId && (
        <Reparto area={area} categoriaId={categoriaId} monto={leerMonto(monto) ?? 0} valor={reparto} onCambio={setReparto} />
      )}
      <SelectorMedio tipo="gasto" valor={medio} onCambio={setMedio} sinCheque titulo="Con qué se paga siempre (opcional)" />
      {!esSueldo && (
        <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
          <span className="text-base">Es un vencimiento impositivo</span>
          <Interruptor activo={impositivo} onCambio={setImpositivo} etiqueta="Es un vencimiento impositivo" />
        </div>
      )}
      <div className="py-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-base">Que se cargue solo cuando vence</span>
          <Interruptor activo={automatico} onCambio={setAutomatico} etiqueta="Que se cargue solo cuando vence" />
        </div>
        {automatico && (
          <p className="mt-1.5 text-chico text-suave">
            El día del vencimiento se carga el gasto por el monto de arriba. Si ese mes cambió, lo corrigen en Movimientos.
          </p>
        )}
      </div>
      {fijo && !esSueldo && (
        <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
          <span className="text-base">Activo</span>
          <Interruptor activo={activo} onCambio={setActivo} etiqueta="Activo" />
        </div>
      )}
      {error && <p role="alert" className="text-base text-negativo">{error}</p>}
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>Guardar</button>
      {fijo && !esSueldo && (
        confirmar ? (
          <div className="flex gap-3">
            <button type="button" className="boton-secundario flex-1" onClick={() => setConfirmar(false)}>No</button>
            <button type="button" className="boton-peligro flex-1" onClick={borrar} disabled={guardando}>Sí, borrar</button>
          </div>
        ) : (
          <button type="button" className="boton-peligro w-full" onClick={() => setConfirmar(true)}>Borrar vencimiento</button>
        )
      )}
    </form>
  )
}

export { CampoMonto }

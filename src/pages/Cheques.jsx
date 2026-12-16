import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { Campo, Hoja, Monto, Segmentado, Tarjeta, Vacio } from '../components/ui.jsx'
import { ESTADOS_CHEQUE, esTarjeta } from '../lib/cuentas.js'
import { textoDias } from '../lib/calculos.js'
import { diasEntre, fechaLarga, hoy, mesActual, sumarMeses, tituloMes } from '../lib/fechas.js'
import { leerMonto, montoAEntrada } from '../lib/formato.js'
import { CampoMonto } from '../components/Pagos.jsx'

const TIPOS = [
  { valor: 'emitido', nombre: 'Los que dimos' },
  { valor: 'recibido', nombre: 'Los que nos dieron' },
]

function Etiqueta({ cheque }) {
  const texto = ESTADOS_CHEQUE[cheque.tipo][cheque.estado]
  if (cheque.estado !== 'pendiente') {
    const mal = cheque.estado === 'rechazado' || cheque.estado === 'anulado'
    return <span className={`text-chico ${mal ? 'text-negativo' : 'text-suave'}`}>{texto}</span>
  }
  const dias = diasEntre(hoy(), cheque.fecha_pago)
  const clase = dias < 0 ? 'text-negativo' : dias <= 7 ? 'text-aviso' : 'text-suave'
  return <span className={`text-chico ${clase}`}>{textoDias(dias)}</span>
}

function FilaCheque({ cheque, cuentas, onElegir }) {
  const cuenta = cuentas.find((c) => c.id === cheque.cuenta_id)
  const detalle = [
    cheque.de_camiones && 'Camiones',
    cheque.numero && `N.º ${cheque.numero}`,
    cheque.tipo === 'emitido' ? cuenta?.nombre : cheque.banco,
    cheque.tipo === 'recibido' && cheque.estado === 'cobrado' && cuenta && `entró en ${cuenta.nombre}`,
  ].filter(Boolean).join(' · ')
  return (
    <button type="button" onClick={() => onElegir(cheque)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-fondo/60 md:-mx-2 md:rounded-lg md:px-2">
      <div className="min-w-0 flex-1">
        <div className="break-words text-base">{cheque.contraparte || (cheque.tipo === 'emitido' ? 'Cheque propio' : 'Cheque recibido')}</div>
        <div className="break-words text-chico text-suave">{fechaLarga(cheque.fecha_pago)}{detalle ? ` · ${detalle}` : ''}</div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <Monto valor={cheque.monto} className="text-base font-semibold" />
        <Etiqueta cheque={cheque} />
      </div>
    </button>
  )
}

function ErrorForm({ children }) {
  return children ? <p role="alert" className="text-base text-negativo">{children}</p> : null
}

function AccionesCheque({ cheque, onCerrar }) {
  const cuentas = useStore((s) => s.cuentas)
  const cobrarCheque = useStore((s) => s.cobrarCheque)
  const reabrirCheque = useStore((s) => s.reabrirCheque)
  const cerrarCheque = useStore((s) => s.cerrarCheque)
  const guardarCheque = useStore((s) => s.guardarCheque)
  const borrarCheque = useStore((s) => s.borrarCheque)
  const avisar = useStore((s) => s.avisar)
  const emitido = cheque.tipo === 'emitido'
  const destinos = cuentas.filter((c) => !esTarjeta(c) && c.moneda === 'ARS' && c.activa)
  const [paso, setPaso] = useState('menu') // menu | cobrar | editar | confirmar:<estado> | borrar
  const [fecha, setFecha] = useState(hoy())
  const [destino, setDestino] = useState(destinos.find((c) => c.tipo === 'banco')?.id ?? destinos[0]?.id ?? '')
  const [numero, setNumero] = useState(cheque.numero ?? '')
  const [banco, setBanco] = useState(cheque.banco ?? '')
  const [contraparte, setContraparte] = useState(cheque.contraparte ?? '')
  const [fechaPago, setFechaPago] = useState(cheque.fecha_pago)
  const [montoTexto, setMontoTexto] = useState(montoAEntrada(cheque.monto))
  const [mesViajes, setMesViajes] = useState(cheque.mes_camiones ?? String(cheque.fecha_emision ?? cheque.fecha_pago).slice(0, 7))
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(null)
  const cuenta = cuentas.find((c) => c.id === cheque.cuenta_id)

  async function hacer(accion, aviso) {
    setOcupado(true)
    setError(null)
    try {
      await accion()
      avisar(aviso)
      onCerrar()
    } catch (e) {
      setError(e.message)
      setOcupado(false)
    }
  }

  const cabecera = (
    <div className="border-l border-control pl-3 text-base text-suave">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{cheque.contraparte || (emitido ? 'Cheque propio' : 'Cheque recibido')}</span>
        <Monto valor={cheque.monto} className="font-semibold" />
      </div>
      <div className="mt-0.5 text-suave">
        {emitido ? 'Se debita' : 'Se cobra'} el {fechaLarga(cheque.fecha_pago, true)}
        {cheque.numero ? ` · N.º ${cheque.numero}` : ''}
        {emitido && cuenta ? ` · ${cuenta.nombre}` : ''}{!emitido && cheque.banco ? ` · ${cheque.banco}` : ''}
      </div>
      <div className="mt-0.5 text-suave">
        {ESTADOS_CHEQUE[cheque.tipo][cheque.estado]}{cheque.fecha_estado ? ` el ${fechaLarga(cheque.fecha_estado)}` : ''}
      </div>
    </div>
  )

  if (paso === 'cobrar') {
    return (
      <div className="space-y-4">
        {cabecera}
        <Campo etiqueta={emitido ? 'Se debitó el' : 'Entró el'}>
          <input type="date" className="campo" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        {!emitido && (
          <Campo etiqueta="Dónde entró la plata" ayuda="Depositado en una cuenta, cobrado por ventanilla o cambiado por efectivo: elijan Efectivo.">
            <select className="campo" value={destino} onChange={(e) => setDestino(e.target.value)}>
              <option value="">Sin anotar la cuenta</option>
              {destinos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
        )}
        <ErrorForm>{error}</ErrorForm>
        <button
          type="button"
          className="boton-primario w-full py-3.5"
          disabled={ocupado || !fecha}
          onClick={() => hacer(() => cobrarCheque(cheque, { fecha, cuenta_id: destino || null }), emitido ? 'Cheque debitado' : 'Cheque cobrado')}
        >
          {emitido ? 'Marcar como debitado' : 'Marcar como cobrado'}
        </button>
        <button type="button" className="boton-fantasma w-full" onClick={() => setPaso('menu')}>Volver</button>
      </div>
    )
  }

  if (paso === 'editar') {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); hacer(() => guardarCheque(cheque, {
          numero, banco, contraparte, fecha_pago: fechaPago,
          ...(cheque.de_camiones ? { monto: leerMonto(montoTexto) ?? 0, mes_camiones: mesViajes } : {}),
        }), 'Cambios guardados') }}
      >
        {cheque.de_camiones && (
          <div className="grid grid-cols-2 gap-3">
            <CampoMonto valor={montoTexto} onCambio={setMontoTexto} etiqueta="Monto" />
            <Campo etiqueta="De los viajes de">
              <select className="campo" value={mesViajes} onChange={(e) => setMesViajes(e.target.value)}>
                {[...new Set([mesViajes, ...Array.from({ length: 6 }, (_, i) => sumarMeses(mesActual(), -i))])].sort().reverse()
                  .map((m) => <option key={m} value={m}>{tituloMes(m)}</option>)}
              </select>
            </Campo>
          </div>
        )}
        <Campo etiqueta={emitido ? 'A quién se lo dieron' : 'Quién se lo dio'}>
          <input className="campo" value={contraparte} onChange={(e) => setContraparte(e.target.value)} maxLength={80} />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Número">
            <input className="campo" inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={20} />
          </Campo>
          <Campo etiqueta={emitido ? 'Fecha de pago' : 'Fecha de cobro'}>
            <input type="date" className="campo" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} required disabled={cheque.estado !== 'pendiente'} />
          </Campo>
        </div>
        {!emitido && (
          <Campo etiqueta="Banco del cheque">
            <input className="campo" value={banco} onChange={(e) => setBanco(e.target.value)} maxLength={60} />
          </Campo>
        )}
        <p className="text-chico text-suave">{cheque.de_camiones ? 'Es de los camiones: no es un gasto ni un ingreso, solo dice dónde quedó la plata.' : 'El monto se cambia desde el gasto o el ingreso del cheque, en Movimientos.'}</p>
        <ErrorForm>{error}</ErrorForm>
        <button type="submit" className="boton-primario w-full py-3.5" disabled={ocupado}>Guardar</button>
        <button type="button" className="boton-fantasma w-full" onClick={() => setPaso('menu')}>Volver</button>
      </form>
    )
  }

  if (paso.startsWith('confirmar:') || paso === 'borrar') {
    const estado = paso.split(':')[1]
    // Los de los camiones no tienen gasto ni ingreso atado: lo que dejaron los camiones viene de Mis Cargas.
    const textos = cheque.de_camiones ? {
      anulado: ['¿Anular el cheque?', 'Queda en la lista como anulado y deja de contar en lo anotado de los camiones.', 'Sí, anular', 'Cheque anulado'],
      rechazado: ['¿Vino rechazado?', 'Queda en la lista como rechazado y deja de contar en lo anotado de los camiones. Si después les pagan de otra forma, anótenlo en Camiones.', 'Sí, fue rechazado', 'Cheque rechazado'],
      endosado: ['¿Lo entregaron a un tercero?', 'La plata no pasa por sus cuentas. Si con él pagaron algo de la casa o del estudio, cárguenlo como un gasto sin medio de pago.', 'Sí, lo entregamos', 'Cheque entregado'],
      borrar: ['¿Borrar el cheque?', 'Se borra como si nunca se hubiera anotado.', 'Sí, borrar', 'Cheque borrado'],
    }[estado ?? 'borrar'] : {
      anulado: ['¿Anular el cheque?', `El ${emitido ? 'gasto' : 'ingreso'} que se había anotado con este cheque se borra. El cheque queda en la lista como anulado.`, 'Sí, anular', 'Cheque anulado'],
      rechazado: ['¿Vino rechazado?', `El ${emitido ? 'gasto' : 'ingreso'} se borra, porque la plata no se movió. Si después lo cobran de otra forma, cárguenlo como un ${emitido ? 'gasto' : 'ingreso'} nuevo.`, 'Sí, fue rechazado', 'Cheque rechazado'],
      endosado: ['¿Lo entregaron a un tercero?', 'El ingreso queda anotado (el cheque se cobró, aunque no pasó por sus cuentas). Lo que pagaron con él cárguenlo como un gasto, sin medio de pago.', 'Sí, lo entregamos', 'Cheque entregado'],
      borrar: ['¿Borrar el cheque?', `Se borra el cheque y el ${emitido ? 'gasto' : 'ingreso'} que tenía anotado, como si nunca se hubiera cargado.`, 'Sí, borrar', 'Cheque borrado'],
    }[estado ?? 'borrar']
    return (
      <div className="space-y-4">
        {cabecera}
        <div>
          <div className="text-base font-semibold">{textos[0]}</div>
          <p className="mt-1 text-base text-suave">{textos[1]}</p>
        </div>
        <ErrorForm>{error}</ErrorForm>
        <div className="flex gap-3">
          <button type="button" className="boton-secundario flex-1" onClick={() => setPaso('menu')}>No</button>
          <button
            type="button"
            className="boton-peligro flex-1"
            disabled={ocupado}
            onClick={() => hacer(() => (estado ? cerrarCheque(cheque, estado) : borrarCheque(cheque.id)), textos[3])}
          >
            {textos[2]}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {cabecera}
      <ErrorForm>{error}</ErrorForm>
      {cheque.estado === 'pendiente' ? (
        <>
          <button type="button" className="boton-primario w-full py-3.5" onClick={() => setPaso('cobrar')}>
            {emitido ? 'Ya se debitó' : 'Ya lo cobramos o depositamos'}
          </button>
          {!emitido && <button type="button" className="boton-secundario w-full" onClick={() => setPaso('confirmar:endosado')}>Lo entregamos a un tercero</button>}
          <button type="button" className="boton-secundario w-full" onClick={() => setPaso('editar')}>{cheque.de_camiones ? 'Cambiar monto, fecha o datos' : 'Cambiar fecha o datos'}</button>
          <button type="button" className="boton-secundario w-full" onClick={() => setPaso('confirmar:rechazado')}>Vino rechazado</button>
          <button type="button" className="boton-secundario w-full" onClick={() => setPaso('confirmar:anulado')}>Anularlo</button>
        </>
      ) : (
        <>
          {cheque.estado === 'cobrado' && (
            <button type="button" className="boton-secundario w-full" disabled={ocupado} onClick={() => hacer(() => reabrirCheque(cheque), 'Volvió a pendiente')}>
              Me equivoqué: todavía no se {emitido ? 'debitó' : 'cobró'}
            </button>
          )}
          <button type="button" className="boton-secundario w-full" onClick={() => setPaso('editar')}>{cheque.de_camiones ? 'Cambiar monto o datos' : 'Cambiar datos'}</button>
        </>
      )}
      <button type="button" className="boton-peligro w-full" onClick={() => setPaso('borrar')}>Borrar</button>
    </div>
  )
}

export default function Cheques() {
  const cheques = useStore((s) => s.cheques)
  const cuentas = useStore((s) => s.cuentas)
  // Desde Vencimientos se llega con el cheque ya abierto (?abrir=<id>).
  const [params] = useSearchParams()
  const pedido = cheques.find((q) => q.id === params.get('abrir')) ?? null
  const [tipo, setTipo] = useState(pedido?.tipo ?? 'emitido')
  const [elegido, setElegido] = useState(pedido)
  const [verTodos, setVerTodos] = useState(false)

  const delTipo = cheques.filter((q) => q.tipo === tipo)
  const pendientes = delTipo.filter((q) => q.estado === 'pendiente')
  const cerrados = delTipo.filter((q) => q.estado !== 'pendiente').sort((a, b) => ((a.fecha_estado ?? a.fecha_pago) < (b.fecha_estado ?? b.fecha_pago) ? 1 : -1))
  const total = pendientes.reduce((t, q) => t + Math.round(Number(q.monto) * 100), 0) / 100
  const hrefNuevo = `/nuevo?cheque=1&tipo=${tipo === 'emitido' ? 'gasto' : 'ingreso'}`
  const sinCuentaBanco = tipo === 'emitido' && !cuentas.some((c) => c.tipo === 'banco' && c.moneda === 'ARS' && c.activa)

  return (
    <>
      <Encabezado titulo="Cheques" volver="/cuentas" conMes={false} nuevoHref={hrefNuevo} />
      <div className="space-y-4 px-4 py-4 md:px-10 md:py-0">
        <div className="md:max-w-md">
          <Segmentado opciones={TIPOS} valor={tipo} onCambio={(v) => { setTipo(v); setVerTodos(false) }} etiqueta="Qué cheques ver" />
        </div>
        <Tarjeta className="p-5">
          <div className="rotulo">{tipo === 'emitido' ? 'Falta que se debiten' : 'Falta cobrar'}</div>
          <Monto valor={total} className="mt-1 block text-cifra font-semibold" />
          <div className="text-chico text-suave">
            {pendientes.length === 0 ? 'Ninguno pendiente' : pendientes.length === 1 ? '1 cheque' : `${pendientes.length} cheques`}
            {tipo === 'emitido' ? ' · el gasto cuenta en el mes en que se debita' : ' · el ingreso cuenta en el mes en que se cobra'}
          </div>
          {sinCuentaBanco ? (
            <p className="mt-3 text-chico text-suave">
              Para cargar un cheque propio primero hace falta la cuenta de banco de la chequera. <Link to="/cuentas" className="text-acento">Agregarla</Link>
            </p>
          ) : (
            <Link to={hrefNuevo} className="boton-primario mt-4 w-full md:w-auto">
              <Plus size={18} /> {tipo === 'emitido' ? 'Pagué con un cheque' : 'Me pagaron con un cheque'}
            </Link>
          )}
        </Tarjeta>

        <Tarjeta className="px-5 py-2 md:px-6">
          {pendientes.length ? (
            <ul className="divide-y divide-borde">
              {pendientes.map((q) => <li key={q.id}><FilaCheque cheque={q} cuentas={cuentas} onElegir={setElegido} /></li>)}
            </ul>
          ) : <Vacio>{tipo === 'emitido' ? 'No hay cheques propios dando vueltas.' : 'No tienen cheques por cobrar.'}</Vacio>}
        </Tarjeta>

        {cerrados.length > 0 && (
          <Tarjeta className="px-5 py-4 md:px-6">
            <h2 className="text-base font-semibold">Los que ya pasaron</h2>
            <ul className="mt-1 divide-y divide-borde">
              {(verTodos ? cerrados : cerrados.slice(0, 8)).map((q) => <li key={q.id}><FilaCheque cheque={q} cuentas={cuentas} onElegir={setElegido} /></li>)}
            </ul>
            {!verTodos && cerrados.length > 8 && (
              <button type="button" className="boton-fantasma mt-1 w-full" onClick={() => setVerTodos(true)}>Ver los {cerrados.length}</button>
            )}
          </Tarjeta>
        )}
      </div>

      <Hoja abierta={Boolean(elegido)} onCerrar={() => setElegido(null)} titulo={elegido?.tipo === 'emitido' ? 'Cheque que dimos' : 'Cheque que nos dieron'}>
        {elegido && <AccionesCheque key={elegido.id} cheque={elegido} onCerrar={() => setElegido(null)} />}
      </Hoja>
    </>
  )
}

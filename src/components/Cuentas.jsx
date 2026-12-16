import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { AREA, AREAS_DE_CARGA } from '../lib/areas.js'
import { CLASES_CUENTA, esTarjeta, estadoTarjeta } from '../lib/cuentas.js'
import { fechaLarga, hoy, tituloMes } from '../lib/fechas.js'
import { leerMonto, montoAEntrada, plata } from '../lib/formato.js'
import { Campo, Hoja, Interruptor, Monto, Segmentado } from './ui.jsx'
import { CampoMonto } from './Pagos.jsx'

const TIPOS = [
  { valor: 'banco', nombre: 'Banco' },
  { valor: 'efectivo', nombre: 'Efectivo' },
  { valor: 'tarjeta', nombre: 'Tarjeta' },
]
const MONEDAS = [
  { valor: 'ARS', nombre: 'Pesos' },
  { valor: 'USD', nombre: 'Dólares' },
]
const DIAS = Array.from({ length: 31 }, (_, i) => i + 1)

function ErrorForm({ children }) {
  return children ? <p role="alert" className="text-base text-negativo">{children}</p> : null
}

/** Alta o edición de una cuenta de banco, una caja de efectivo o una tarjeta. */
export function HojaCuenta({ abierta, cuenta, tipoInicial = 'banco', onCerrar }) {
  const titulo = cuenta
    ? `Editar ${cuenta.nombre}`
    : tipoInicial === 'tarjeta' ? 'Nueva tarjeta' : 'Nueva cuenta'
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={titulo}>
      {abierta && <FormCuenta key={cuenta?.id ?? tipoInicial} cuenta={cuenta} tipoInicial={tipoInicial} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormCuenta({ cuenta, tipoInicial, onCerrar }) {
  const cuentas = useStore((s) => s.cuentas)
  const guardarCuenta = useStore((s) => s.guardarCuenta)
  const borrarCuenta = useStore((s) => s.borrarCuenta)
  const avisar = useStore((s) => s.avisar)
  const [tipo, setTipo] = useState(cuenta?.tipo ?? tipoInicial)
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [banco, setBanco] = useState(cuenta?.banco ?? '')
  const [clase, setClase] = useState(cuenta?.clase ?? 'caja_ahorro')
  const [moneda, setMoneda] = useState(cuenta?.moneda ?? 'ARS')
  const [saldo, setSaldo] = useState(cuenta ? montoAEntrada(cuenta.saldo_inicial) : '')
  const [enRojo, setEnRojo] = useState(cuenta ? Number(cuenta.saldo_inicial) < 0 : false)
  const [fecha, setFecha] = useState(cuenta?.fecha_inicial ?? hoy())
  const [descubierto, setDescubierto] = useState(cuenta?.descubierto ? montoAEntrada(cuenta.descubierto) : '')
  const [limite, setLimite] = useState(cuenta?.limite ? montoAEntrada(cuenta.limite) : '')
  const [cierre, setCierre] = useState(cuenta?.dia_cierre ?? '')
  const [vence, setVence] = useState(cuenta?.dia_vencimiento ?? '')
  const [pagaCon, setPagaCon] = useState(cuenta?.cuenta_pago_id ?? '')
  const [activa, setActiva] = useState(cuenta?.activa ?? true)
  const [guardando, setGuardando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState(null)

  const tarjeta = tipo === 'tarjeta'
  // El efectivo en pesos tiene que estar siempre: si es el único, no se apaga ni se borra.
  const esEfectivoPesos = (c) => c.tipo === 'efectivo' && c.moneda === 'ARS' && c.activa
  const unicoEfectivo = Boolean(cuenta) && esEfectivoPesos(cuenta) && !cuentas.some((c) => c.id !== cuenta.id && esEfectivoPesos(c))
  // Elegir entre banco y efectivo solo al crear: después cambiaría el sentido del saldo.
  const tiposPosibles = cuenta ? null : tipoInicial === 'tarjeta' ? null : TIPOS.filter((t) => t.valor !== 'tarjeta')

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    const nombreFinal = nombre.trim() || (tipo === 'efectivo' ? (moneda === 'USD' ? 'Dólares' : 'Efectivo') : banco.trim())
    if (!nombreFinal) return setError(tarjeta ? 'Poné un nombre, por ejemplo "Visa Galicia".' : 'Poné un nombre, por ejemplo "Galicia".')
    const monto = leerMonto(saldo) ?? 0
    setGuardando(true)
    try {
      await guardarCuenta({
        tipo, nombre: nombreFinal, banco, clase, moneda,
        // En una tarjeta el saldo inicial puede haber quedado negativo por una
        // corrección: si no lo tocaron, se conserva tal cual.
        saldo_inicial: tarjeta
          ? (cuenta && monto === Math.abs(Number(cuenta.saldo_inicial)) ? Number(cuenta.saldo_inicial) : monto)
          : (enRojo ? -monto : monto),
        fecha_inicial: fecha,
        descubierto: leerMonto(descubierto),
        limite: leerMonto(limite),
        dia_cierre: Number(cierre) || null,
        dia_vencimiento: Number(vence) || null,
        cuenta_pago_id: pagaCon || null,
        activa,
      }, cuenta?.id)
      avisar(cuenta ? 'Cambios guardados' : tarjeta ? 'Tarjeta agregada' : 'Cuenta agregada')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarCuenta(cuenta.id)
      avisar('Borrada')
      onCerrar(true)
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {tiposPosibles && <Segmentado opciones={tiposPosibles} valor={tipo} onCambio={setTipo} etiqueta="Tipo de cuenta" />}
      {tipo !== 'efectivo' && (
        <Campo etiqueta={tarjeta ? 'Banco o emisor' : 'Banco'}>
          <input className="campo" value={banco} onChange={(e) => setBanco(e.target.value)} placeholder={tarjeta ? 'Ej.: Banco Galicia' : 'Ej.: Banco Nación'} maxLength={60} />
        </Campo>
      )}
      <Campo etiqueta="Nombre para reconocerla" ayuda="Es el que van a ver al cargar un gasto. Cortito.">
        <input
          className="campo"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder={tarjeta ? 'Ej.: Visa Galicia' : tipo === 'efectivo' ? 'Ej.: Efectivo' : 'Ej.: Nación sueldos'}
          maxLength={40}
        />
      </Campo>
      {tipo === 'banco' && (
        <Campo etiqueta="Tipo de cuenta">
          <select className="campo" value={clase} onChange={(e) => setClase(e.target.value)}>
            {CLASES_CUENTA.map((c) => <option key={c.valor} value={c.valor}>{c.nombre}</option>)}
          </select>
        </Campo>
      )}
      {!tarjeta && !cuenta && <Segmentado opciones={MONEDAS} valor={moneda} onCambio={setMoneda} etiqueta="Moneda" />}

      {tarjeta ? (
        <>
          <CampoMonto valor={limite} onCambio={setLimite} etiqueta="Límite de compra" ayuda="Para ver cuánto les queda disponible. Si no lo saben, déjenlo vacío." />
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Cierra el día">
              <select className="campo" value={cierre} onChange={(e) => setCierre(e.target.value)}>
                <option value="">No sé</option>
                {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Vence el día">
              <select className="campo" value={vence} onChange={(e) => setVence(e.target.value)}>
                <option value="">No sé</option>
                {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Campo>
          </div>
          <p className="-mt-2 text-chico text-suave">
            Está en cualquier resumen. Con esos dos días la app sabe en qué mes entra cada compra; las fechas se corren
            un poco todos los meses, así que al cargar un gasto se puede corregir.
          </p>
          <Campo etiqueta="El resumen se paga desde">
            <select className="campo" value={pagaCon} onChange={(e) => setPagaCon(e.target.value)}>
              <option value="">Depende</option>
              {cuentas.filter((c) => !esTarjeta(c) && c.moneda === 'ARS').map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
          <CampoMonto
            valor={saldo}
            onCambio={setSaldo}
            etiqueta="Deuda que ya tiene (opcional)"
            ayuda='Solo si deben algo que no van a cargar compra por compra. Las cuotas que vienen pagando se cargan una por una, como "compra de antes".'
          />
        </>
      ) : (
        <>
          <CampoMonto
            valor={saldo}
            onCambio={setSaldo}
            moneda={moneda}
            etiqueta={cuenta ? 'Saldo inicial' : tipo === 'efectivo' ? 'Cuánto hay hoy' : 'Saldo de hoy'}
            ayuda="Desde ese saldo, la app suma lo que entra y resta lo que sale."
          />
          {tipo === 'banco' && (
            <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
              <span className="min-w-0 text-base">La cuenta está en negativo (hoy le debemos esa plata al banco)</span>
              <Interruptor activo={enRojo} onCambio={setEnRojo} etiqueta="El saldo es negativo" />
            </div>
          )}
          {cuenta && (
            <Campo etiqueta="Saldo inicial al día" ayuda="Lo anterior a esa fecha no toca el saldo.">
              <input type="date" className="campo" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </Campo>
          )}
          {tipo === 'banco' && clase === 'cuenta_corriente' && moneda === 'ARS' && (
            <CampoMonto valor={descubierto} onCambio={setDescubierto} etiqueta="Cuánto les deja el banco quedar en negativo (opcional)" ayuda="Es el descubierto que tienen acordado. Sirve para avisar si un cheque no llega a cubrirse." />
          )}
        </>
      )}

      {unicoEfectivo && <p className="text-chico text-suave">El efectivo está siempre disponible para cargar gastos: no se puede apagar ni borrar.</p>}
      {cuenta && !unicoEfectivo && (
        <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
          <span className="text-base">En uso</span>
          <Interruptor activo={activa} onCambio={setActiva} etiqueta="En uso" />
        </div>
      )}
      <ErrorForm>{error}</ErrorForm>
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      {cuenta && !unicoEfectivo && (
        confirmar ? (
          <div className="space-y-2">
            <p className="text-chico text-suave">
              Los gastos e ingresos que la usaban no se borran: quedan sin medio de pago.
              Si solo dejaron de usarla, mejor apagá "En uso".
            </p>
            <div className="flex gap-3">
              <button type="button" className="boton-secundario flex-1" onClick={() => setConfirmar(false)}>No</button>
              <button type="button" className="boton-peligro flex-1" onClick={borrar} disabled={guardando}>Sí, borrar</button>
            </div>
          </div>
        ) : (
          <button type="button" className="boton-peligro w-full" onClick={() => setConfirmar(true)}>Borrar</button>
        )
      )}
    </form>
  )
}

/** Pasar plata de una cuenta a otra: transferencia, extracción, depósito o cambio de dólares. */
export function HojaPase({ abierta, origenInicial, onCerrar }) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Pasar plata entre cuentas">
      {abierta && <FormPase origenInicial={origenInicial} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormPase({ origenInicial, onCerrar }) {
  const cuentas = useStore((s) => s.cuentas).filter((c) => !esTarjeta(c) && c.activa)
  const saldos = useStore((s) => s.saldos)
  const guardarTransferencia = useStore((s) => s.guardarTransferencia)
  const avisar = useStore((s) => s.avisar)
  const [origenId, setOrigenId] = useState(origenInicial ?? cuentas[0]?.id ?? '')
  const [destinoId, setDestinoId] = useState(cuentas.find((c) => c.id !== (origenInicial ?? cuentas[0]?.id))?.id ?? '')
  const [monto, setMonto] = useState('')
  const [montoDestino, setMontoDestino] = useState('')
  const [fecha, setFecha] = useState(hoy())
  const [nota, setNota] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  const origen = cuentas.find((c) => c.id === origenId)
  const destino = cuentas.find((c) => c.id === destinoId)
  const cambio = origen && destino && origen.moneda !== destino.moneda
  const sale = leerMonto(monto)
  const entra = leerMonto(montoDestino)
  const cotizacion = cambio && sale && entra
    ? (origen.moneda === 'ARS' ? sale / entra : entra / sale) : null

  if (cuentas.length < 2) {
    return <p className="text-base text-suave">Para pasar plata hacen falta al menos dos cuentas (por ejemplo, un banco y el efectivo).</p>
  }

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (!origen || !destino) return setError('Elegí las dos cuentas.')
    if (origen.id === destino.id) return setError('Elegí dos cuentas distintas.')
    if (!sale) return setError('Escribí cuánto sale.')
    if (cambio && !entra) return setError('Escribí cuánto entra en la otra moneda.')
    setGuardando(true)
    try {
      await guardarTransferencia({
        fecha, origen_id: origen.id, destino_id: destino.id, monto: sale, monto_destino: cambio ? entra : sale, nota,
      })
      avisar('Pase guardado')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  const opcion = (c) => (
    <option key={c.id} value={c.id}>{c.nombre} ({plata(saldos[c.id]?.saldo ?? 0, { moneda: c.moneda })})</option>
  )

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-chico text-suave">
        Para una extracción, un depósito, una transferencia entre cuentas propias o la compra o venta de dólares.
        No cuenta como gasto ni como ingreso.
      </p>
      <Campo etiqueta="Sale de">
        <select
          className="campo"
          value={origenId}
          onChange={(e) => {
            setOrigenId(e.target.value)
            // El destino no puede ser la misma cuenta: pasa a la primera de las otras.
            if (e.target.value === destinoId) setDestinoId(cuentas.find((c) => c.id !== e.target.value)?.id ?? '')
          }}
        >
          {cuentas.map(opcion)}
        </select>
      </Campo>
      <Campo etiqueta="Entra en">
        <select className="campo" value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
          {cuentas.filter((c) => c.id !== origenId).map(opcion)}
        </select>
      </Campo>
      <CampoMonto
        valor={monto}
        onCambio={setMonto}
        moneda={origen?.moneda}
        etiqueta={cambio ? 'Cuánto sale' : 'Monto'}
        ayuda={origen && sale > (saldos[origen.id]?.saldo ?? 0) + (Number(origen.descubierto) || 0) ? `En ${origen.nombre} hay ${plata(saldos[origen.id]?.saldo ?? 0, { moneda: origen.moneda })}: con este pase queda en negativo.` : undefined}
      />
      {cambio && (
        <CampoMonto
          valor={montoDestino}
          onCambio={setMontoDestino}
          moneda={destino.moneda}
          etiqueta="Cuánto entra"
          ayuda={cotizacion ? `Quedó a ${plata(cotizacion)} por dólar.` : undefined}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha">
          <input type="date" className="campo" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Nota">
          <input className="campo" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" maxLength={80} />
        </Campo>
      </div>
      <ErrorForm>{error}</ErrorForm>
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar el pase'}</button>
    </form>
  )
}

/** "En el banco dice otra cosa": corrige el saldo sin inventar un gasto. */
export function HojaCorregirSaldo({ cuenta, onCerrar }) {
  return (
    <Hoja abierta={Boolean(cuenta)} onCerrar={onCerrar} titulo="Corregir el saldo">
      {cuenta && <FormCorregir key={cuenta.id} cuenta={cuenta} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormCorregir({ cuenta, onCerrar }) {
  const saldo = useStore((s) => s.saldos[cuenta.id]?.saldo ?? 0)
  const corregirSaldo = useStore((s) => s.corregirSaldo)
  const avisar = useStore((s) => s.avisar)
  const [real, setReal] = useState('')
  const [enRojo, setEnRojo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const tarjeta = esTarjeta(cuenta)

  async function guardar(e) {
    e.preventDefault()
    const n = leerMonto(real)
    if (n === null) return setError('Escribí el saldo que ven.')
    setGuardando(true)
    try {
      await corregirSaldo(cuenta, enRojo ? -n : n)
      avisar('Saldo corregido')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-base text-suave">
        Según la app, {tarjeta ? 'en' : 'en'} {cuenta.nombre} {tarjeta ? 'deben' : 'hay'}{' '}
        <Monto valor={saldo} moneda={cuenta.moneda} className="font-semibold text-tinta" />.
        Si {tarjeta ? 'el resumen' : cuenta.tipo === 'efectivo' ? 'la plata que contaron' : 'el banco'} dice otra cosa,
        escribí el número correcto: la app se acomoda sin cargar ningún gasto. Si la diferencia es un gasto que no
        anotaron, mejor cargalo.
      </p>
      <CampoMonto valor={real} onCambio={setReal} moneda={cuenta.moneda} etiqueta={tarjeta ? 'Deuda real' : 'Saldo real'} />
      {cuenta.tipo === 'banco' && (
        <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
          <span className="min-w-0 text-base">La cuenta está en negativo (le debemos plata al banco)</span>
          <Interruptor activo={enRojo} onCambio={setEnRojo} etiqueta="El saldo real es negativo" />
        </div>
      )}
      <ErrorForm>{error}</ErrorForm>
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>Corregir</button>
    </form>
  )
}

const OPCIONES_AREA = AREAS_DE_CARGA.map((a) => ({ valor: a, nombre: AREA[a].nombre, area: a }))
const FORMAS = [
  { valor: 'total', nombre: 'Todo' },
  { valor: 'otro', nombre: 'Otro monto' },
  { valor: 'nada', nombre: 'Nada' },
]

/**
 * Pagar el resumen de una tarjeta: todo, el mínimo u otro monto. Lo que no
 * se paga queda para el resumen siguiente. Los intereses y cargos que trajo
 * el resumen se cargan acá como un gasto más.
 */
export function HojaPagarTarjeta({ tarjeta, resumen, onCerrar }) {
  return (
    <Hoja abierta={Boolean(tarjeta)} onCerrar={onCerrar} titulo={tarjeta ? `Pagar ${tarjeta.nombre}` : ''}>
      {tarjeta && <FormPagarTarjeta key={`${tarjeta.id}-${resumen ?? ''}`} tarjeta={tarjeta} resumenInicial={resumen} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function FormPagarTarjeta({ tarjeta, resumenInicial, onCerrar }) {
  const cuentas = useStore((s) => s.cuentas).filter((c) => !esTarjeta(c) && c.moneda === 'ARS' && c.activa)
  const categorias = useStore((s) => s.categorias)
  const deuda = useStore((s) => s.saldos[tarjeta.id]?.saldo ?? 0)
  const todos = useStore((s) => s.resumenes)
  const pagarTarjeta = useStore((s) => s.pagarTarjeta)
  const avisar = useStore((s) => s.avisar)
  const e0 = estadoTarjeta(tarjeta, deuda, todos.filter((r) => r.cuenta_id === tarjeta.id), hoy())
  const resumen = resumenInicial ?? e0.resumen

  const [forma, setForma] = useState(e0.aPagar > 0 ? 'total' : 'nada')
  const [monto, setMonto] = useState('')
  const [origenId, setOrigenId] = useState(tarjeta.cuenta_pago_id && cuentas.some((c) => c.id === tarjeta.cuenta_pago_id) ? tarjeta.cuenta_pago_id : cuentas[0]?.id ?? '')
  const [fecha, setFecha] = useState(hoy())
  const [conCargos, setConCargos] = useState(!(e0.aPagar > 0))
  const [cargos, setCargos] = useState('')
  const [areaCargos, setAreaCargos] = useState('casa')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  const montoCargos = conCargos ? leerMonto(cargos) ?? 0 : 0
  const total = Math.round((e0.aPagar + montoCargos) * 100) / 100
  const pago = forma === 'total' ? total : forma === 'otro' ? leerMonto(monto) ?? 0 : 0
  const queda = Math.round((total - pago) * 100) / 100
  const catCargos = categorias.find((c) => c.area === areaCargos && c.tipo === 'gasto' && c.clave === 'cargos_tarjeta')
    ?? categorias.find((c) => c.area === areaCargos && c.tipo === 'gasto' && c.clave === 'otros')

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (forma === 'otro' && !(pago > 0)) return setError('Escribí cuánto pagaron.')
    if (pago > 0 && !origenId) return setError('Elegí de qué cuenta salió la plata.')
    if (conCargos && montoCargos > 0 && !catCargos) return setError('No hay una categoría para los cargos en esa área.')
    if (!(pago > 0) && !(montoCargos > 0)) return setError('No hay nada para guardar.')
    setGuardando(true)
    try {
      await pagarTarjeta(tarjeta, {
        resumen, fecha, monto: pago, origen_id: origenId,
        cargos: montoCargos > 0 ? { monto: montoCargos, area: areaCargos, categoria_id: catCargos.id } : null,
      })
      avisar(pago > 0 ? (queda > 0 ? `Pago guardado. Quedan ${plata(queda)} para el próximo resumen` : 'Resumen pagado') : 'Cargos guardados')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="border-l border-control pl-3 text-base text-suave">
        <div className="flex justify-between gap-3">
          <span className="text-suave">Resumen de {tituloMes(resumen).toLowerCase()}</span>
          <Monto valor={e0.total} className="font-semibold" />
        </div>
        {Math.abs(e0.arrastre) >= 1 && (
          <div className="mt-1 flex justify-between gap-3">
            <span className="text-suave">{e0.arrastre > 0 ? 'Quedó sin pagar de antes' : 'Ya adelantaron'}</span>
            <Monto valor={Math.abs(e0.arrastre)} />
          </div>
        )}
        {montoCargos > 0 && (
          <div className="mt-1 flex justify-between gap-3">
            <span className="text-suave">Intereses y cargos</span>
            <Monto valor={montoCargos} />
          </div>
        )}
        {total !== e0.total && (
          <div className="mt-2 flex justify-between gap-3 border-t border-borde pt-2">
            <span className="font-semibold">Para quedar al día</span>
            <Monto valor={total} className="font-semibold" />
          </div>
        )}
        <div className="mt-1 text-chico text-suave">Vence el {fechaLarga(e0.vence)}.</div>
      </div>

      <div className="py-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-base">El resumen trajo intereses, impuestos o cargos</span>
          <Interruptor activo={conCargos} onCambio={setConCargos} etiqueta="El resumen trajo intereses o cargos" />
        </div>
        {conCargos && (
          <div className="mt-3 space-y-3">
            <CampoMonto valor={cargos} onCambio={setCargos} etiqueta="Cuánto, en total" ayuda="Intereses, sellos, IVA, mantenimiento, seguro de la tarjeta… Lo que no era una compra." />
            <Segmentado opciones={OPCIONES_AREA} valor={areaCargos} onCambio={setAreaCargos} etiqueta="A qué área va ese gasto" />
          </div>
        )}
      </div>

      <div>
        <div className="rotulo mb-2">Cuánto pagaron</div>
        <Segmentado opciones={FORMAS} valor={forma} onCambio={setForma} etiqueta="Cuánto pagaron" />
      </div>
      {forma === 'otro' && (
        <CampoMonto
          valor={monto}
          onCambio={setMonto}
          etiqueta="Monto pagado"
          ayuda={queda > 0 ? `Quedan ${plata(queda)} para el resumen que viene. Si la tarjeta cobra intereses por eso, los cargan cuando lleguen.` : queda < 0 ? `Pagan ${plata(-queda)} de más: queda a favor.` : undefined}
        />
      )}
      {forma === 'nada' && (
        <p className="text-chico text-suave">No se anota ningún pago. Sirve para cargar solo los intereses y cargos del resumen.</p>
      )}
      {forma !== 'nada' && (
        <>
          {cuentas.length ? (
            <Campo etiqueta="De qué cuenta salió">
              <select className="campo" value={origenId} onChange={(e) => setOrigenId(e.target.value)}>
                {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </Campo>
          ) : (
            <p className="border-l border-control pl-3 text-chico text-suave">
              Para anotar el pago hace falta cargar la cuenta de banco o la caja de efectivo de donde sale la plata.
            </p>
          )}
          <Campo etiqueta="Fecha del pago">
            <input type="date" className="campo" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} required />
          </Campo>
        </>
      )}
      <ErrorForm>{error}</ErrorForm>
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>
        {guardando ? 'Guardando…' : forma === 'nada' ? 'Guardar los cargos' : `Anotar el pago${pago > 0 ? ` de ${plata(pago)}` : ''}`}
      </button>
    </form>
  )
}

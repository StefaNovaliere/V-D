import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { Campo, Hoja, Monto, Renglon, Segmentado, Seccion } from './ui.jsx'
import { CampoMonto } from './Pagos.jsx'
import { esTarjeta, inicioDeSaldos, mesDeAnotacion, plataDeCamiones } from '../lib/cuentas.js'
import { leerMonto, montoAEntrada, plata } from '../lib/formato.js'
import { diaMes, hoy, mesActual, mesDe, nombreMes, sumarMeses, tituloMes } from '../lib/fechas.js'

const enlace = 'text-acento hover:text-acento-oscuro'

const MEDIOS = {
  entro: [
    { valor: 'cuenta', nombre: 'Transferencia o efectivo' },
    { valor: 'cheque', nombre: 'Nos dieron un cheque' },
  ],
  salio: [
    { valor: 'cuenta', nombre: 'De una cuenta o efectivo' },
    { valor: 'cheque', nombre: 'Con un cheque nuestro' },
  ],
}

function ErrorForm({ children }) {
  return children ? <p role="alert" className="text-base text-negativo">{children}</p> : null
}

/**
 * Anotar plata de los camiones que entró a una cuenta o salió de una. También
 * se usa al cargar un ingreso (NuevoMovimiento), que trae lo ya elegido ahí.
 */
export function FormPlata({ sentido, mes: mesVisto, pase = null, medioInicial, cuentaInicial, montoInicial = '', onCerrar }) {
  const cuentas = useStore((s) => s.cuentas)
  const anotar = useStore((s) => s.anotarPlataCamiones)
  const editar = useStore((s) => s.editarPlataCamiones)
  const avisar = useStore((s) => s.avisar)
  const [medio, setMedio] = useState(pase ? 'cuenta' : medioInicial ?? (sentido === 'entro' ? 'cheque' : 'cuenta'))
  const [monto, setMonto] = useState(pase ? montoAEntrada(pase.monto) : montoInicial)
  const [fecha, setFecha] = useState(pase?.fecha ?? hoy())
  const [nota, setNota] = useState(pase?.nota ?? '')
  const [numero, setNumero] = useState('')
  const [banco, setBanco] = useState('')
  const [contraparte, setContraparte] = useState('')
  const [fechaPago, setFechaPago] = useState('')
  const [mes, setMes] = useState(pase ? mesDeAnotacion(pase) : mesVisto)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  // Los viajes pueden ser del mes que miran o de alguno anterior (un cheque a 45 días).
  const meses = [...new Set([mes, mesVisto, ...Array.from({ length: 6 }, (_, i) => sumarMeses(mesActual(), -i))])].sort().reverse()

  const conCheque = medio === 'cheque'
  // Un cheque propio sale de una cuenta de banco; lo demás, de cualquier cuenta en pesos.
  const opciones = cuentas.filter((c) => !esTarjeta(c) && c.moneda === 'ARS' && c.activa && (!conCheque || c.tipo === 'banco'))
  const [elegida, setCuentaId] = useState((pase && (sentido === 'entro' ? pase.destino_id : pase.origen_id)) ?? cuentaInicial ?? opciones.find((c) => c.tipo === 'banco')?.id ?? opciones[0]?.id ?? '')
  // Al pasar a "cheque nuestro" solo sirven los bancos: si la elegida era el efectivo, se toma el primer banco.
  const cuentaId = opciones.some((c) => c.id === elegida) ? elegida : (opciones.find((c) => c.tipo === 'banco')?.id ?? opciones[0]?.id ?? '')
  const pideCuenta = !(conCheque && sentido === 'entro')

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    try {
      if (pase) {
        await editar(pase, { cuenta_id: cuentaId || null, monto: leerMonto(monto) ?? 0, fecha, nota, mes })
        avisar('Cambios guardados')
        onCerrar()
        return
      }
      await anotar({
        sentido, medio, mes, monto: leerMonto(monto) ?? 0, fecha, nota,
        cuenta_id: pideCuenta ? cuentaId || null : null,
        cheque: conCheque ? { numero, banco, contraparte, fecha_pago: fechaPago } : null,
      })
      avisar(conCheque ? (sentido === 'entro' ? 'Cheque anotado. Cuando lo depositen o lo cambien, márquenlo en Cheques.' : 'Cheque anotado') : 'Anotado')
      onCerrar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {!pase && <Segmentado opciones={MEDIOS[sentido]} valor={medio} onCambio={setMedio} etiqueta="Cómo" />}
      <CampoMonto valor={monto} onCambio={setMonto} etiqueta="Cuánto" />
      <Campo etiqueta={sentido === 'entro' ? 'Es plata de los viajes de' : 'Es por los viajes de'}>
        <select className="campo" value={mes} onChange={(e) => setMes(e.target.value)}>
          {meses.map((m) => <option key={m} value={m}>{tituloMes(m)}</option>)}
        </select>
      </Campo>
      {pideCuenta && (
        <Campo etiqueta={conCheque ? 'De qué cuenta es el cheque' : sentido === 'entro' ? 'A dónde entró' : 'De dónde salió'}>
          <select className="campo" value={cuentaId} onChange={(e) => setCuentaId(e.target.value)}>
            {!opciones.length && <option value="">Primero carguen una cuenta en Cuentas</option>}
            {opciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
      )}
      {conCheque ? (
        <>
          <Campo etiqueta={sentido === 'entro' ? 'Quién se lo dio' : 'A quién se lo dieron'}>
            <input className="campo" value={contraparte} onChange={(e) => setContraparte(e.target.value)} maxLength={80} placeholder={sentido === 'entro' ? 'Ej.: Transportes del Sur' : 'Ej.: Gomería Ruta 5'} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta={sentido === 'entro' ? 'Se cobra desde' : 'Para qué fecha es'}>
              <input type="date" className="campo" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} required />
            </Campo>
            <Campo etiqueta="Número (opcional)">
              <input className="campo" inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={20} />
            </Campo>
          </div>
          {sentido === 'entro' && (
            <Campo etiqueta="Banco del cheque (opcional)">
              <input className="campo" value={banco} onChange={(e) => setBanco(e.target.value)} maxLength={60} />
            </Campo>
          )}
          <p className="text-chico text-suave">
            {sentido === 'entro'
              ? 'Queda en Cheques, en "Los que nos dieron". Cuando lo depositen, lo cambien por efectivo o lo entreguen a otro, márquenlo ahí y la plata va a la cuenta que elijan.'
              : 'Queda en Cheques, en "Los que dimos". El saldo del banco baja cuando lo marquen como debitado.'}
          </p>
        </>
      ) : (
        <Campo etiqueta="Fecha">
          <input type="date" className="campo" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} required />
        </Campo>
      )}
      <Campo etiqueta="Nota (opcional)">
        <input className="campo" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={140} placeholder={sentido === 'entro' ? 'Ej.: viajes de enero' : 'Ej.: service del AE 412 KT'} />
      </Campo>
      {!pase && <p className="text-chico text-suave">
        No es un {sentido === 'entro' ? 'ingreso' : 'gasto'} nuevo: lo que dejaron los camiones ya viene de Mis Cargas. Esto solo dice dónde quedó la plata.
      </p>}
      <ErrorForm>{error}</ErrorForm>
      <button type="submit" className="boton-primario w-full py-3.5" disabled={guardando}>{guardando ? 'Guardando…' : pase ? 'Guardar cambios' : 'Anotar'}</button>
    </form>
  )
}

function FilaPase({ pase, cuentas, onBorrar, onEditar }) {
  const entra = pase.tipo === 'cobro_camiones'
  const cuenta = cuentas.find((c) => c.id === (entra ? pase.destino_id : pase.origen_id))
  return (
    <li className="flex items-center gap-3 py-2.5">
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onEditar(pase)} aria-label={`Corregir: ${entra ? 'entró a' : 'salió de'} ${cuenta?.nombre ?? 'una cuenta'}`}>
        <div className="break-words">{entra ? `Entró a ${cuenta?.nombre ?? 'una cuenta'}` : `Salió de ${cuenta?.nombre ?? 'una cuenta'}`}</div>
        <div className="break-words text-chico text-suave">{diaMes(pase.fecha)}{pase.nota ? ` · ${pase.nota}` : ''}</div>
      </button>
      <button type="button" className="shrink-0" onClick={() => onEditar(pase)} tabIndex={-1} aria-hidden="true">
        <Monto valor={pase.monto} tipo={entra ? 'ingreso' : 'gasto'} />
      </button>
      <button type="button" className="rounded-lg p-1.5 text-suave hover:bg-fondo" aria-label="Borrar lo anotado" onClick={() => onBorrar(pase)}>
        <Trash2 size={17} />
      </button>
    </li>
  )
}

function FilaCheque({ cheque, cuentas }) {
  const entra = cheque.tipo === 'recibido'
  const cuenta = cuentas.find((c) => c.id === cheque.cuenta_id)
  const estado = {
    pendiente: entra ? 'en cartera' : 'sin debitar',
    cobrado: entra ? `cobrado${cuenta ? `, entró a ${cuenta.nombre}` : ''}` : 'debitado',
    endosado: 'entregado a otro',
    rechazado: 'rechazado',
    anulado: 'anulado',
  }[cheque.estado]
  return (
    <li>
      <Link to={`/cheques?abrir=${cheque.id}`} className="flex items-center gap-3 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="break-words">{entra ? 'Cheque que nos dieron' : 'Cheque nuestro'}{cheque.contraparte ? `: ${cheque.contraparte}` : ''}</div>
          <div className="break-words text-chico text-suave">Para el {diaMes(cheque.fecha_pago)} · {estado}</div>
        </div>
        <Monto valor={cheque.monto} tipo={entra ? 'ingreso' : 'gasto'} className={cheque.estado === 'anulado' || cheque.estado === 'rechazado' ? 'line-through text-suave' : ''} />
      </Link>
    </li>
  )
}

/**
 * Dónde está la plata de los camiones. Lo que dejaron ya cuenta en el
 * balance (viene de Mis Cargas); acá se anota a qué cuenta entró o de cuál
 * salió, para que los saldos de los bancos y del efectivo den bien.
 */
export default function PlataCamiones() {
  const cuentas = useStore((s) => s.cuentas)
  const cheques = useStore((s) => s.cheques)
  const saldos = useStore((s) => s.saldos)
  const mes = useStore((s) => s.mes)
  const setMes = useStore((s) => s.setMes)
  const consultar = useStore((s) => s.consultarPlataCamiones)
  const borrarTransferencia = useStore((s) => s.borrarTransferencia)
  const avisar = useStore((s) => s.avisar)
  const [datos, setDatos] = useState(null)
  const [anotando, setAnotando] = useState(null) // 'entro' | 'salio' | null
  const [aBorrar, setABorrar] = useState(null)
  const [corrigiendo, setCorrigiendo] = useState(null)
  const [verTodo, setVerTodo] = useState(false)

  const recargar = useCallback(() => {
    consultar().then(setDatos).catch((e) => avisar(e.message, 'error'))
  }, [consultar, avisar])
  // Se vuelve a pedir cuando cambian los saldos: después de anotar, de cobrar un cheque o de sincronizar.
  useEffect(() => { recargar() }, [recargar, saldos])

  if (!datos) return null
  const deCamiones = cheques.filter((q) => q.de_camiones)
  // Sin viajes de ese mes no hay contra qué comparar: se puede anotar igual (les
  // pagan antes de que llegue lo de Mis Cargas), pero no se dice que sobra ni que falta.
  const hayViajes = (m) => datos.movs.some((x) => mesDe(x.fecha) === m)
  const conViajes = hayViajes(mes)
  const r = plataDeCamiones(datos.movs, datos.pases, deCamiones, mes)
  // Meses anteriores (desde que cargaron los saldos) en los que todavía falta ubicar plata.
  const inicio = inicioDeSaldos(cuentas)?.slice(0, 7) ?? mes
  const pendientes = []
  for (let m = sumarMeses(mes, -1), i = 0; m >= inicio && i < 6; m = sumarMeses(m, -1), i++) {
    const x = plataDeCamiones(datos.movs, datos.pases, deCamiones, m)
    if (hayViajes(m) && Math.abs(x.falta) >= 1) pendientes.push({ mes: m, falta: x.falta })
  }

  const filas = [
    ...datos.pases.filter((p) => mesDeAnotacion(p) === mes).map((p) => ({ clase: 'pase', fecha: p.fecha, p })),
    ...deCamiones.filter((q) => mesDeAnotacion(q) === mes).map((q) => ({ clase: 'cheque', fecha: q.fecha_emision ?? q.fecha_pago, q })),
  ].sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
  const visibles = verTodo ? filas : filas.slice(0, 6)

  async function borrar() {
    try {
      await borrarTransferencia(aBorrar.id)
      avisar('Borrado')
      setABorrar(null)
      recargar()
    } catch (e) {
      avisar(e.message, 'error')
    }
  }

  return (
    <Seccion titulo={`Dónde está la plata de ${nombreMes(mes)}`}>
      <div className="space-y-3 py-3">
        <p className="text-chico text-suave">
          Lo que dejaron los camiones en {nombreMes(mes)} ya suma en el balance. Acá anotan cómo se los pagaron y a qué cuenta entró
          (o de cuál salió algo del camión), así el saldo de cada banco y del efectivo da igual que en la realidad.
        </p>
        <div className="max-w-md border-t border-borde">
          {conViajes ? (
            <Renglon nombre={`Les quedó en ${nombreMes(mes)}`} detalle="Según Mis Cargas: fletes menos gastos">
              <Monto valor={r.dejaron} />
            </Renglon>
          ) : (
            <p className="py-2.5 text-chico text-suave">Todavía no llegaron viajes de {nombreMes(mes)} desde Mis Cargas. Pueden anotar igual lo que les pagaron.</p>
          )}
          <Renglon nombre="Anotaron que entró" detalle="Transferencias, efectivo y cheques que les dieron" className="border-t border-borde">
            <Monto valor={r.entro} />
          </Renglon>
          {r.salio > 0 && (
            <Renglon nombre="Anotaron que salió" detalle="Lo que pagaron del camión con sus cuentas o cheques" className="border-t border-borde">
              <Monto valor={r.salio} />
            </Renglon>
          )}
          {conViajes && (
            <Renglon
              nombre={r.falta >= 0 ? 'Falta anotar' : 'Anotaron de más'}
              detalle={r.falta > 0 ? 'Plata que todavía no les pagaron, o que no anotaron' : r.falta < 0 ? `Anotaron más de lo que dejaron los viajes de ${nombreMes(mes)}: revisen si algo es de otro mes o quedó dos veces` : 'Está todo ubicado'}
              fuerte
              className="border-t border-borde"
            >
              <Monto valor={Math.abs(r.falta)} className={r.falta < 0 ? 'text-aviso' : ''} />
            </Renglon>
          )}
        </div>
        {pendientes.length > 0 && (
          <p className="text-chico text-suave">
            {pendientes.map((p, i) => (
              <span key={p.mes}>
                {i > 0 && ' · '}
                <button type="button" className={enlace} onClick={() => setMes(p.mes)}>
                  {p.falta > 0 ? 'Falta anotar' : 'Anotaron de más'} en {nombreMes(p.mes)}: {plata(Math.abs(p.falta))}
                </button>
              </span>
            ))}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="boton-primario" onClick={() => setAnotando('entro')}>Entró plata</button>
          <button type="button" className="boton-secundario" onClick={() => setAnotando('salio')}>Salió plata</button>
        </div>
        {filas.length > 0 && (
          <>
            <ul className="divide-y divide-borde border-t border-borde">
              {visibles.map((f) => (f.clase === 'pase'
                ? <FilaPase key={`p-${f.p.id}`} pase={f.p} cuentas={cuentas} onBorrar={setABorrar} onEditar={setCorrigiendo} />
                : <FilaCheque key={`q-${f.q.id}`} cheque={f.q} cuentas={cuentas} />))}
            </ul>
            {filas.length > visibles.length && (
              <button type="button" className={enlace} onClick={() => setVerTodo(true)}>Ver todo lo de {nombreMes(mes)} ({filas.length})</button>
            )}
          </>
        )}
      </div>

      <Hoja abierta={Boolean(anotando)} onCerrar={() => setAnotando(null)} titulo={anotando === 'entro' ? 'Entró plata de los camiones' : 'Salió plata por los camiones'}>
        {anotando && <FormPlata key={anotando} sentido={anotando} mes={mes} onCerrar={() => { setAnotando(null); recargar() }} />}
      </Hoja>
      <Hoja abierta={Boolean(corrigiendo)} onCerrar={() => setCorrigiendo(null)} titulo="Corregir lo anotado">
        {corrigiendo && (
          <FormPlata
            key={corrigiendo.id}
            sentido={corrigiendo.tipo === 'cobro_camiones' ? 'entro' : 'salio'}
            mes={mes}
            pase={corrigiendo}
            onCerrar={() => { setCorrigiendo(null); recargar() }}
          />
        )}
      </Hoja>
      <Hoja abierta={Boolean(aBorrar)} onCerrar={() => setABorrar(null)} titulo="¿Borrar lo anotado?">
        {aBorrar && (
          <div className="space-y-4">
            <p className="text-base text-suave">El saldo de la cuenta vuelve a como estaba. Lo que dejaron los camiones no cambia.</p>
            <div className="flex gap-3">
              <button type="button" className="boton-secundario flex-1" onClick={() => setABorrar(null)}>No</button>
              <button type="button" className="boton-peligro flex-1" onClick={borrar}>Sí, borrar</button>
            </div>
          </div>
        )}
      </Hoja>
    </Seccion>
  )
}

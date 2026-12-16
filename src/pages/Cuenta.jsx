import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { HojaCorregirSaldo, HojaCuenta, HojaPagarTarjeta, HojaPase } from '../components/Cuentas.jsx'
import { Hoja, Monto, Renglon, Rotulo, Tarjeta, Vacio } from '../components/ui.jsx'
import { plata } from '../lib/formato.js'
import { detalleCuenta, esTarjeta, estadoTarjeta, notaDeNegativo, vencimientoDeResumen } from '../lib/cuentas.js'
import { textoDias } from '../lib/calculos.js'
import { diaMes, fechaLarga, hoy, sumarMeses, tituloMes, primerDia } from '../lib/fechas.js'
import { tituloMovimiento } from '../lib/textos.js'
import { AREA } from '../lib/areas.js'

/** Los pases de una cuenta y sus movimientos de los últimos meses, juntos y por fecha. */
function useHistoria(cuenta, version) {
  const consultarMovimientos = useStore((s) => s.consultarMovimientos)
  const consultarTransferencias = useStore((s) => s.consultarTransferencias)
  const avisar = useStore((s) => s.avisar)
  const [datos, setDatos] = useState(null)
  const id = cuenta?.id
  const tarjeta = esTarjeta(cuenta)
  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    // De una tarjeta interesan también las cuotas que vienen.
    const filtros = { eq: { cuenta_id: id }, gte: { fecha: primerDia(sumarMeses(hoy().slice(0, 7), tarjeta ? -3 : -6)) } }
    Promise.all([consultarMovimientos(filtros), consultarTransferencias(id)])
      .then(([movs, pases]) => { if (vigente) setDatos({ id, movs, pases }) })
      .catch((e) => avisar(e.message, 'error'))
    return () => { vigente = false }
  }, [id, tarjeta, version, consultarMovimientos, consultarTransferencias, avisar])
  return datos?.id === id ? datos : null
}

/**
 * Por qué una fila de la lista no mueve el saldo que se ve arriba: lo
 * anterior al saldo inicial ya estaba contado en él, y lo fechado más
 * adelante se cuenta recién ese día.
 */
function notaDeSaldo(fecha, cuenta) {
  if (esTarjeta(cuenta)) return null
  if (fecha < cuenta.fecha_inicial) return 'Anterior al saldo inicial: ya está contado en él.'
  if (fecha > hoy()) return 'Todavía no pasó: se cuenta ese día.'
  return null
}

function FilaMov({ mov, cuenta, categorias, comoCompra = false }) {
  const entra = mov.tipo === 'ingreso'
  const valor = cuenta.moneda === 'USD' ? mov.monto_original : mov.monto
  return (
    <Link to={`/movimiento/${mov.id}`} className="flex items-center gap-3 py-3 hover:bg-fondo/60 md:-mx-2 md:rounded-lg md:px-2">
      <div className="min-w-0 flex-1">
        <div className="break-words text-base">{tituloMovimiento(mov, categorias)}</div>
        <div className="break-words text-chico text-suave">
          {diaMes(mov.fecha_compra ?? mov.fecha)} · {AREA[mov.area].nombre}
          {mov.cuotas_total > 1 && (comoCompra ? `, en ${mov.cuotas_total} cuotas (cada una)` : `, cuota ${mov.cuota_numero} de ${mov.cuotas_total}`)}
          {mov.cheque_id && ', con cheque'}
        </div>
        {!mov.cheque_id && notaDeSaldo(mov.fecha, cuenta) && <div className="break-words text-chico text-aviso">{notaDeSaldo(mov.fecha, cuenta)}</div>}
      </div>
      <Monto valor={valor} tipo={entra ? 'ingreso' : 'gasto'} moneda={cuenta.moneda} className="text-base" />
    </Link>
  )
}

function FilaPase({ pase, cuenta, cuentas, onBorrar }) {
  const sale = pase.origen_id === cuenta.id
  const otra = cuentas.find((c) => c.id === (sale ? pase.destino_id : pase.origen_id))
  const titulo = pase.tipo === 'cobro_camiones' ? 'Entró de los camiones'
    : pase.tipo === 'pago_camiones' ? 'Salió por los camiones'
    : pase.tipo === 'pago_tarjeta'
    ? (sale ? `Pago de ${otra?.nombre ?? 'tarjeta'}` : `Pago desde ${otra?.nombre ?? 'otra cuenta'}`)
    : (sale ? `Pase a ${otra?.nombre ?? 'otra cuenta'}` : `Pase desde ${otra?.nombre ?? 'otra cuenta'}`)
  const tarjeta = esTarjeta(cuenta)
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="break-words text-base">{titulo}</div>
        <div className="break-words text-chico text-suave">
          {diaMes(pase.fecha)}{pase.resumen ? ` · resumen de ${tituloMes(pase.resumen).toLowerCase()}` : ''}{pase.nota ? ` · ${pase.nota}` : ''}
        </div>
        {notaDeSaldo(pase.fecha, cuenta) && <div className="break-words text-chico text-aviso">{notaDeSaldo(pase.fecha, cuenta)}</div>}
      </div>
      <Monto
        valor={sale ? pase.monto : pase.monto_destino}
        tipo={tarjeta ? 'ingreso' : sale ? 'gasto' : 'ingreso'}
        moneda={cuenta.moneda}
        className="text-base"
      />
      <button type="button" className="rounded-lg p-1.5 text-suave hover:bg-fondo" aria-label={`Borrar: ${titulo}`} onClick={() => onBorrar(pase)}>
        <Trash2 size={17} />
      </button>
    </div>
  )
}

export default function Cuenta() {
  const { id } = useParams()
  const navegar = useNavigate()
  const cuentas = useStore((s) => s.cuentas)
  const categorias = useStore((s) => s.categorias)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  const cheques = useStore((s) => s.cheques)
  const borrarTransferencia = useStore((s) => s.borrarTransferencia)
  const avisar = useStore((s) => s.avisar)
  const cuenta = cuentas.find((c) => c.id === id)
  const [version, setVersion] = useState(0)
  const [editar, setEditar] = useState(false)
  const [corregir, setCorregir] = useState(null)
  const [pase, setPase] = useState(false)
  const [pagar, setPagar] = useState(null) // resumen 'aaaa-mm'
  const [verResumen, setVerResumen] = useState(null)
  const [aBorrar, setABorrar] = useState(null)
  const historia = useHistoria(cuenta, version)
  const recargar = useCallback(() => setVersion((v) => v + 1), [])

  if (!cuenta) return <Navigate to="/cuentas" replace />
  const tarjeta = esTarjeta(cuenta)
  const saldo = saldos[cuenta.id]?.saldo ?? 0
  const pendientes = cheques.filter((q) => q.estado === 'pendiente' && q.tipo === 'emitido' && q.cuenta_id === cuenta.id)
  const totalPendiente = saldos[cuenta.id]?.cheques_pendientes ?? 0

  const misResumenes = resumenes.filter((r) => r.cuenta_id === cuenta.id)
  const e = tarjeta ? estadoTarjeta(cuenta, saldo, misResumenes, hoy()) : null
  const proximos = tarjeta ? misResumenes.filter((r) => r.resumen >= e.resumen).sort((a, b) => (a.resumen < b.resumen ? -1 : 1)) : []
  const anteriores = tarjeta ? misResumenes.filter((r) => r.resumen < e.resumen).sort((a, b) => (a.resumen < b.resumen ? 1 : -1)).slice(0, 6) : []

  // Historia: gastos, ingresos y pases, lo más nuevo arriba.
  const filas = historia ? [
    ...historia.movs
      .filter((m) => tarjeta || !m.cheque_id || cheques.find((q) => q.id === m.cheque_id)?.estado === 'cobrado')
      .filter((m) => tarjeta || m.fecha <= hoy())
      .map((m) => ({ clase: 'mov', fecha: m.fecha_compra && tarjeta ? m.fecha_compra : m.fecha, mov: m })),
    ...historia.pases.map((p) => ({ clase: 'pase', fecha: p.fecha, pase: p })),
    // Los cheques de los camiones no tienen movimiento: se muestran solos, el día que se movió la plata.
    ...(tarjeta ? [] : cheques
      .filter((q) => q.de_camiones && q.cuenta_id === cuenta.id && q.estado === 'cobrado')
      .map((q) => ({ clase: 'cheque', fecha: q.fecha_estado ?? q.fecha_pago, cheque: q }))),
  ].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)) : []
  // En una tarjeta, la historia muestra cada compra una sola vez (la cuota más cercana).
  const vistas = new Set()
  const filasUnicas = tarjeta ? filas.filter((f) => {
    if (f.clase !== 'mov' || !f.mov.compra_id) return true
    if (vistas.has(f.mov.compra_id)) return false
    vistas.add(f.mov.compra_id)
    return true
  }) : filas

  async function borrarPase() {
    try {
      await borrarTransferencia(aBorrar.id)
      avisar('Borrado')
      setABorrar(null)
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    }
  }

  const movsDelResumen = verResumen && historia
    ? historia.movs.filter((m) => m.resumen === verResumen).sort((a, b) => ((a.fecha_compra ?? a.fecha) < (b.fecha_compra ?? b.fecha) ? -1 : 1))
    : []

  return (
    <>
      <Encabezado titulo={cuenta.nombre} volver="/cuentas" conMes={false} nuevoHref={`/nuevo?cuenta=${cuenta.id}`} />
      <div className="space-y-4 px-3 py-3 md:max-w-4xl md:px-10 md:py-0">
        <section className="panel space-y-3 p-4">
          <p className="text-chico text-suave">{detalleCuenta(cuenta)}</p>
          {tarjeta ? (
            <div className="max-w-md divide-y divide-borde border-y border-borde">
              {e.limite === null
                ? <Renglon nombre="Disponible" detalle="Falta cargar el límite"><button type="button" className="text-acento" onClick={() => setEditar(true)}>Cargarlo</button></Renglon>
                : <Renglon nombre="Disponible" detalle={<>de <Monto valor={e.limite} /> de límite</>} fuerte><Monto valor={e.disponible} className={e.disponible < 0 ? 'text-negativo' : ''} /></Renglon>}
              <Renglon nombre="Deben en total" detalle="Con las cuotas que faltan"><Monto valor={e.deuda} /></Renglon>
              {e.aFavor > 0 && <Renglon nombre="Ya adelantaron" detalle="De los resúmenes que vienen"><Monto valor={e.aFavor} /></Renglon>}
            </div>
          ) : (
            <div>
              <div className="text-chico text-suave">Saldo de hoy</div>
              <Monto valor={saldo} moneda={cuenta.moneda} className={`block text-cifra font-semibold ${saldo < 0 ? 'text-negativo' : ''}`} />
              {notaDeNegativo(cuenta, saldo, plata) && <p className="break-words text-chico text-negativo">{notaDeNegativo(cuenta, saldo, plata)}</p>}
              {totalPendiente > 0 && (
                <p className="text-chico text-suave">
                  Con los cheques que faltan debitarse quedarían <Monto valor={saldo - totalPendiente} className={saldo - totalPendiente < 0 ? 'text-negativo' : 'text-tinta'} />.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-x-5">
            {!tarjeta && cuentas.filter((c) => !esTarjeta(c)).length > 1 && (
              <button type="button" className="boton-fantasma" onClick={() => setPase(true)}>Pasar plata</button>
            )}
            {tarjeta && <Link to={`/nuevo?cuenta=${cuenta.id}&anterior=1`} className="boton-fantasma">Cargar cuotas que ya venían</Link>}
            {tarjeta && <button type="button" className="boton-fantasma" onClick={() => setPagar(e.resumen)}>{e.aPagar > 0 ? 'Pagar o cargar intereses' : 'Cargar intereses o cargos'}</button>}
            <button type="button" className="boton-fantasma" onClick={() => setCorregir(cuenta)}>Corregir saldo</button>
            <button type="button" className="boton-fantasma" onClick={() => setEditar(true)}>Editar</button>
          </div>
        </section>

        {tarjeta && (
          <Tarjeta className="px-5 py-4 md:px-6">
            <h2 className="text-base font-semibold">Resúmenes</h2>
            {!cuenta.dia_cierre && (
              <p className="mt-1 text-chico text-suave">
                Sin los días de cierre y vencimiento, cada compra se anota para el mes siguiente.{' '}
                <button type="button" className="text-acento" onClick={() => setEditar(true)}>Cargarlos</button>
              </p>
            )}
            {proximos.length === 0 && anteriores.length === 0 && <Vacio>Todavía no hay compras con esta tarjeta.</Vacio>}
            <ul className="mt-1 divide-y divide-borde">
              {proximos.map((r) => {
                const vigente = r.resumen === e.resumen
                const vence = vencimientoDeResumen(r.resumen, cuenta)
                return (
                  <li key={r.resumen} className="flex items-center gap-3 py-3">
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setVerResumen(r.resumen)}>
                      <div className="text-base">{tituloMes(r.resumen)}{vigente && ' (el próximo)'}</div>
                      <div className="text-chico text-suave">
                        Vence el {diaMes(vence)}{vigente ? ` · ${textoDias(e.dias)}` : ''}
                        {vigente && Math.abs(e.arrastre) >= 1 && (e.arrastre > 0 ? ' · más lo que quedó sin pagar' : e.aPagar > 0 ? ' · ya pagaron una parte' : ' · ya está pago')}
                      </div>
                    </button>
                    <Monto valor={vigente ? e.aPagar : r.total} className="text-base font-semibold" />
                    {vigente && e.aPagar > 0 && <button type="button" className="boton-primario px-3 py-2 text-base" onClick={() => setPagar(r.resumen)}>Pagar</button>}
                  </li>
                )
              })}
              {proximos.every((r) => r.resumen !== e.resumen) && e.aPagar > 0 && (
                <li className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-base">Quedó sin pagar</div>
                    <div className="text-chico text-suave">De resúmenes anteriores</div>
                  </div>
                  <Monto valor={e.aPagar} className="text-base font-semibold" />
                  <button type="button" className="boton-primario px-3 py-2 text-base" onClick={() => setPagar(e.resumen)}>Pagar</button>
                </li>
              )}
            </ul>
            {anteriores.length > 0 && (
              <>
                <Rotulo className="mt-4">Anteriores</Rotulo>
                <ul className="divide-y divide-borde">
                  {anteriores.map((r) => (
                    <li key={r.resumen}>
                      <button type="button" className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-base" onClick={() => setVerResumen(r.resumen)}>
                        <span>{tituloMes(r.resumen)}</span>
                        <Monto valor={r.total} className="text-suave" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Tarjeta>
        )}

        {!tarjeta && pendientes.length > 0 && (
          <Tarjeta className="px-5 py-4 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Cheques por debitarse</h2>
              <Link to="/cheques" className="text-base text-acento">Ver todos</Link>
            </div>
            <ul className="mt-1 divide-y divide-borde">
              {pendientes.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2.5 text-base">
                  <span className="min-w-0 break-words">{fechaLarga(q.fecha_pago)}{q.contraparte ? ` · ${q.contraparte}` : ''}{q.numero ? ` · N.º ${q.numero}` : ''}</span>
                  <Monto valor={q.monto} />
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        <Tarjeta className="px-5 py-4 md:px-6">
          <h2 className="text-base font-semibold">{tarjeta ? 'Compras y pagos' : 'Movimientos'}</h2>
          <p className="text-chico text-suave">{tarjeta ? 'Los últimos meses y lo que viene.' : 'Los últimos seis meses.'}</p>
          {!historia ? <Vacio>Cargando…</Vacio> : filasUnicas.length === 0 ? <Vacio>Todavía no hay nada cargado con esta cuenta.</Vacio> : (
            <ul className="mt-1 divide-y divide-borde">
              {filasUnicas.map((f) => (
                <li key={f.clase === 'mov' ? f.mov.id : f.clase === 'cheque' ? `q-${f.cheque.id}` : `p-${f.pase.id}`}>
                  {f.clase === 'cheque' ? (
                    <Link to={`/cheques?abrir=${f.cheque.id}`} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="break-words text-base">{f.cheque.tipo === 'recibido' ? 'Cheque de los camiones' : 'Cheque por los camiones'}{f.cheque.contraparte ? `: ${f.cheque.contraparte}` : ''}</div>
                        <div className="break-words text-chico text-suave">{diaMes(f.fecha)} · {f.cheque.tipo === 'recibido' ? 'cobrado' : 'debitado'}</div>
                      </div>
                      <Monto valor={f.cheque.monto} tipo={f.cheque.tipo === 'recibido' ? 'ingreso' : 'gasto'} moneda={cuenta.moneda} className="text-base" />
                    </Link>
                  ) : f.clase === 'mov'
                    ? <FilaMov mov={f.mov} cuenta={cuenta} categorias={categorias} comoCompra={tarjeta} />
                    : <FilaPase pase={f.pase} cuenta={cuenta} cuentas={cuentas} onBorrar={setABorrar} />}
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      <HojaCuenta abierta={editar} cuenta={cuenta} onCerrar={(borrada) => { setEditar(false); if (borrada === true) navegar('/cuentas') }} />
      <HojaCorregirSaldo cuenta={corregir} onCerrar={() => setCorregir(null)} />
      <HojaPase abierta={pase} origenInicial={cuenta.id} onCerrar={() => { setPase(false); recargar() }} />
      <HojaPagarTarjeta tarjeta={pagar ? cuenta : null} resumen={pagar} onCerrar={() => { setPagar(null); recargar() }} />

      <Hoja abierta={Boolean(verResumen)} onCerrar={() => setVerResumen(null)} titulo={verResumen ? `Resumen de ${tituloMes(verResumen).toLowerCase()}` : ''}>
        {verResumen && (
          movsDelResumen.length ? (
            <>
              <ul className="divide-y divide-borde">
                {movsDelResumen.map((m) => <li key={m.id}><FilaMov mov={m} cuenta={cuenta} categorias={categorias} /></li>)}
              </ul>
              <div className="mt-3 flex justify-between border-t border-borde pt-3 text-base font-semibold">
                <span>Total</span>
                <Monto valor={misResumenes.find((r) => r.resumen === verResumen)?.total ?? 0} />
              </div>
            </>
          ) : <Vacio>No hay detalle guardado de ese resumen.</Vacio>
        )}
      </Hoja>

      <Hoja abierta={Boolean(aBorrar)} onCerrar={() => setABorrar(null)} titulo={aBorrar?.tipo === 'pago_tarjeta' ? '¿Borrar este pago?' : '¿Borrar este pase?'}>
        <p className="text-base text-suave">{aBorrar?.tipo === 'pago_tarjeta' ? 'La plata vuelve a la cuenta y la deuda de la tarjeta, a como estaba.' : 'Los saldos de las dos cuentas vuelven a como estaban antes.'}</p>
        <div className="mt-4 flex gap-3">
          <button type="button" className="boton-secundario flex-1" onClick={() => setABorrar(null)}>No</button>
          <button type="button" className="boton-peligro flex-1" onClick={borrarPase}>Sí, borrar</button>
        </div>
      </Hoja>
    </>
  )
}

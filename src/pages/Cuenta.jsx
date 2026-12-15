import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRight, Pencil, Plus, Scale, Trash2 } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { HojaCorregirSaldo, HojaCuenta, HojaPagarTarjeta, HojaPase } from '../components/Cuentas.jsx'
import { Hoja, Monto, Rotulo, Tarjeta, Vacio } from '../components/ui.jsx'
import { detalleCuenta, esTarjeta, estadoTarjeta, vencimientoDeResumen } from '../lib/cuentas.js'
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

function FilaMov({ mov, cuenta, categorias, comoCompra = false }) {
  const entra = mov.tipo === 'ingreso'
  const valor = cuenta.moneda === 'USD' ? mov.monto_original : mov.monto
  return (
    <Link to={`/movimiento/${mov.id}`} className="flex items-center gap-3 py-3 hover:bg-fondo/60 md:-mx-2 md:rounded-lg md:px-2">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px]">{tituloMovimiento(mov, categorias)}</div>
        <div className="truncate text-[14px] text-suave">
          {diaMes(mov.fecha_compra ?? mov.fecha)} · {AREA[mov.area].nombre}
          {mov.cuotas_total > 1 && (comoCompra ? ` · ${mov.cuotas_total} cuotas de` : ` · cuota ${mov.cuota_numero}/${mov.cuotas_total}`)}
          {mov.cheque_id && ' · cheque'}
        </div>
      </div>
      <Monto valor={valor} tipo={entra ? 'ingreso' : 'gasto'} moneda={cuenta.moneda} className="text-[16px]" />
    </Link>
  )
}

function FilaPase({ pase, cuenta, cuentas, onBorrar }) {
  const sale = pase.origen_id === cuenta.id
  const otra = cuentas.find((c) => c.id === (sale ? pase.destino_id : pase.origen_id))
  const titulo = pase.tipo === 'pago_tarjeta'
    ? (sale ? `Pago de ${otra?.nombre ?? 'tarjeta'}` : `Pago desde ${otra?.nombre ?? 'otra cuenta'}`)
    : (sale ? `Pase a ${otra?.nombre ?? 'otra cuenta'}` : `Pase desde ${otra?.nombre ?? 'otra cuenta'}`)
  const tarjeta = esTarjeta(cuenta)
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px]">{titulo}</div>
        <div className="truncate text-[14px] text-suave">
          {diaMes(pase.fecha)}{pase.resumen ? ` · resumen de ${tituloMes(pase.resumen).toLowerCase()}` : ''}{pase.nota ? ` · ${pase.nota}` : ''}
        </div>
      </div>
      <Monto
        valor={sale ? pase.monto : pase.monto_destino}
        tipo={tarjeta ? 'ingreso' : sale ? 'gasto' : 'ingreso'}
        moneda={cuenta.moneda}
        className="text-[16px]"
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
      <div className="space-y-4 px-4 py-4 md:px-10 md:py-0">
        <Tarjeta className="p-5">
          <div className="text-[14px] text-suave">{detalleCuenta(cuenta)}</div>
          {tarjeta ? (
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <Rotulo>Disponible</Rotulo>
                {e.limite === null
                  ? <button type="button" className="mt-1 text-[15px] text-acento" onClick={() => setEditar(true)}>Cargar el límite</button>
                  : <Monto valor={e.disponible} saldo={e.disponible < 0} className="mt-1 block text-[24px] font-semibold" />}
                {e.limite !== null && <div className="text-[13px] text-suave">de <Monto valor={e.limite} /> de límite</div>}
              </div>
              <div>
                <Rotulo>Deben en total</Rotulo>
                <Monto valor={e.deuda} className="mt-1 block text-[24px] font-semibold" />
                <div className="text-[13px] text-suave">con las cuotas que faltan</div>
              </div>
            </div>
          ) : (
            <>
              <Rotulo className="mt-3">Saldo de hoy</Rotulo>
              <Monto valor={saldo} moneda={cuenta.moneda} saldo={saldo < 0} className="mt-1 block text-[28px] font-semibold" />
              {totalPendiente > 0 && (
                <div className="mt-1 text-[14px] text-suave">
                  Con los cheques que faltan debitarse quedarían <Monto valor={saldo - totalPendiente} saldo={saldo - totalPendiente < 0} className="font-semibold" />
                </div>
              )}
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={`/nuevo?cuenta=${cuenta.id}`} className="boton-secundario px-3 py-2 text-[15px] md:hidden"><Plus size={16} /> Cargar</Link>
            {!tarjeta && cuentas.filter((c) => !esTarjeta(c)).length > 1 && (
              <button type="button" className="boton-secundario px-3 py-2 text-[15px]" onClick={() => setPase(true)}><ArrowLeftRight size={16} /> Pasar plata</button>
            )}
            {tarjeta && (
              <Link to={`/nuevo?cuenta=${cuenta.id}&anterior=1`} className="boton-secundario px-3 py-2 text-[15px]"><Plus size={16} /> Cuotas que ya venían</Link>
            )}
            <button type="button" className="boton-secundario px-3 py-2 text-[15px]" onClick={() => setCorregir(cuenta)}><Scale size={16} /> Corregir saldo</button>
            <button type="button" className="boton-secundario px-3 py-2 text-[15px]" onClick={() => setEditar(true)}><Pencil size={16} /> Editar</button>
          </div>
        </Tarjeta>

        {tarjeta && (
          <Tarjeta className="px-5 py-4 md:px-6">
            <h2 className="text-[17px] font-semibold">Resúmenes</h2>
            {!cuenta.dia_cierre && (
              <p className="mt-1 text-[14px] text-suave">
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
                      <div className="text-[16px]">{tituloMes(r.resumen)}{vigente && <span className="ml-2 rounded-full bg-acento-claro px-2 py-0.5 text-[12px] font-semibold text-acento">el próximo</span>}</div>
                      <div className="text-[14px] text-suave">
                        Vence el {diaMes(vence)}{vigente ? ` · ${textoDias(e.dias)}` : ''}
                        {vigente && Math.abs(e.arrastre) >= 1 && (e.arrastre > 0 ? ' · más lo que quedó sin pagar' : ' · ya pagaron una parte')}
                      </div>
                    </button>
                    <Monto valor={vigente ? e.aPagar : r.total} className="text-[16px] font-semibold" />
                    {vigente && e.aPagar > 0 && <button type="button" className="boton-primario px-3 py-2 text-[15px]" onClick={() => setPagar(r.resumen)}>Pagar</button>}
                  </li>
                )
              })}
              {proximos.every((r) => r.resumen !== e.resumen) && e.aPagar > 0 && (
                <li className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px]">Quedó sin pagar</div>
                    <div className="text-[14px] text-suave">De resúmenes anteriores</div>
                  </div>
                  <Monto valor={e.aPagar} className="text-[16px] font-semibold" />
                  <button type="button" className="boton-primario px-3 py-2 text-[15px]" onClick={() => setPagar(e.resumen)}>Pagar</button>
                </li>
              )}
            </ul>
            {anteriores.length > 0 && (
              <>
                <Rotulo className="mt-4">Anteriores</Rotulo>
                <ul className="divide-y divide-borde">
                  {anteriores.map((r) => (
                    <li key={r.resumen}>
                      <button type="button" className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[15px]" onClick={() => setVerResumen(r.resumen)}>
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
              <h2 className="text-[17px] font-semibold">Cheques por debitarse</h2>
              <Link to="/cheques" className="text-[15px] text-acento">Ver todos</Link>
            </div>
            <ul className="mt-1 divide-y divide-borde">
              {pendientes.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
                  <span className="min-w-0 truncate">{fechaLarga(q.fecha_pago)}{q.contraparte ? ` · ${q.contraparte}` : ''}{q.numero ? ` · N.º ${q.numero}` : ''}</span>
                  <Monto valor={q.monto} />
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        <Tarjeta className="px-5 py-4 md:px-6">
          <h2 className="text-[17px] font-semibold">{tarjeta ? 'Compras y pagos' : 'Movimientos'}</h2>
          <p className="text-[13px] text-suave">{tarjeta ? 'Los últimos meses y lo que viene.' : 'Los últimos seis meses.'}</p>
          {!historia ? <Vacio>Cargando…</Vacio> : filasUnicas.length === 0 ? <Vacio>Todavía no hay nada cargado con esta cuenta.</Vacio> : (
            <ul className="mt-1 divide-y divide-borde">
              {filasUnicas.map((f) => (
                <li key={f.clase === 'mov' ? f.mov.id : `p-${f.pase.id}`}>
                  {f.clase === 'mov'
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
              <div className="mt-3 flex justify-between border-t border-borde pt-3 text-[16px] font-semibold">
                <span>Total</span>
                <Monto valor={misResumenes.find((r) => r.resumen === verResumen)?.total ?? 0} />
              </div>
            </>
          ) : <Vacio>No hay detalle guardado de ese resumen.</Vacio>
        )}
      </Hoja>

      <Hoja abierta={Boolean(aBorrar)} onCerrar={() => setABorrar(null)} titulo="¿Borrar este pase?">
        <p className="text-[15px] text-suave">Los saldos de las dos cuentas vuelven a como estaban antes.</p>
        <div className="mt-4 flex gap-3">
          <button type="button" className="boton-secundario flex-1" onClick={() => setABorrar(null)}>No</button>
          <button type="button" className="boton-peligro flex-1" onClick={borrarPase}>Sí, borrar</button>
        </div>
      </Hoja>
    </>
  )
}

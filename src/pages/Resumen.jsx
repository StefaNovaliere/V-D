import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Plus, TriangleAlert } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { ListaMovimientos, ListaVencimientos } from '../components/Listas.jsx'
import { Monto, PuntoArea, Rotulo, Tarjeta } from '../components/ui.jsx'
import {
  desglose, delMes, proximosVencimientos, textoDias, proyeccionFinDeMes, resumenDelMes, variacionReal,
} from '../lib/calculos.js'
import { tituloMovimiento } from '../lib/textos.js'
import { AREA, AREAS } from '../lib/areas.js'
import { diasEntre, fechaLarga, hoy, mesActual, nombreMes, nombreMesCorto, sumarMeses, tituloMes } from '../lib/fechas.js'
import { plata, porcentaje } from '../lib/formato.js'
import { compromisos, compromisosComoVencimientos, esTarjeta, estadoTarjeta, mezclarVencimientos, totalDisponible } from '../lib/cuentas.js'
import { avanceDeLaGuia, pasosDeLaGuia } from '../lib/guia.js'

function useResumen() {
  const mes = useStore((s) => s.mes)
  const movimientos = useStore((s) => s.movimientos)
  const categorias = useStore((s) => s.categorias)
  return useMemo(() => {
    const actual = resumenDelMes(movimientos, mes, categorias)
    const anterior = resumenDelMes(movimientos, sumarMeses(mes, -1), categorias)
    return { mes, actual, anterior, movsMes: delMes(movimientos, mes) }
  }, [mes, movimientos, categorias])
}

function tituloQuedo(mes) {
  return mes === mesActual() ? 'Les quedó este mes' : `Les quedó en ${nombreMes(mes)}`
}

function Comparacion({ mes, actual, anterior, className = '' }) {
  const inflacion = useStore((s) => s.inflacion)
  const diferencia = actual.quedo - anterior.quedo
  if (!anterior.cantidad) return null
  const real = inflacion ? variacionReal(actual.quedo, anterior.quedo, mes, inflacion.ipc) : null
  const estimado = inflacion?.estimados.includes(mes)
  return (
    <div className={`text-[14px] text-suave ${className}`}>
      Este mes,{' '}
      <span className={`num font-semibold ${diferencia < 0 ? 'text-negativo' : 'text-positivo'}`}>
        {plata(diferencia, { signo: true })}
      </span>{' '}
      que en {nombreMes(sumarMeses(mes, -1))}
      {real && (
        <span className="block" title={estimado ? `El INDEC todavía no publicó la inflación de ${nombreMes(mes)}: se usa la del último mes publicado.` : undefined}>
          Descontando la inflación{estimado ? ' (estimada)' : ''}:{' '}
          <span className={`num font-semibold ${real.pct < 0 ? 'text-negativo' : 'text-positivo'}`}>
            {real.pct > 0 ? '+' : real.pct < 0 ? '−' : ''}{Math.abs(real.pct).toFixed(1).replace('.', ',')} %
          </span>
        </span>
      )}
    </div>
  )
}

/** "Para fin de mes": lo que falta pagar y lo que les quedaría. Solo el mes en curso. */
function Proyeccion({ mes, actual, className = '' }) {
  const gastosFijos = useStore((s) => s.gastosFijos)
  const porCobrar = useStore((s) => s.porCobrar)
  if (mes !== mesActual()) return null
  const p = proyeccionFinDeMes(actual, gastosFijos, porCobrar, mes)
  const deben = porCobrar.reduce((t, x) => t + Number(x.monto), 0)
  if (!p.pendientes.length && !p.cobros.length && !deben) return null
  return (
    <Tarjeta className={`px-5 py-4 md:px-7 ${className}`}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-8">
        <div>
          <Rotulo>Para fin de mes</Rotulo>
          {p.pendientes.length ? (
            <p className="mt-1.5 text-[15px]">
              Si pagan lo que falta vencer ({p.pendientes.length} {p.pendientes.length === 1 ? 'vencimiento' : 'vencimientos'},{' '}
              <Monto valor={p.aPagar} className="font-semibold" />), les quedan{' '}
              <Monto valor={p.quedaria} saldo className="font-semibold" />.
            </p>
          ) : (
            <p className="mt-1.5 text-[15px]">No queda nada por vencer este mes.</p>
          )}
          {p.cobros.length > 0 && (
            <p className="mt-1 text-[15px] text-suave">
              Si además cobran lo que esperan para este mes (<Monto valor={p.aCobrar} />):{' '}
              <Monto valor={p.quedariaConCobros} saldo className="font-semibold" />.
            </p>
          )}
        </div>
        {deben > 0 && (
          <Link to="/por-cobrar" className="shrink-0 rounded-xl bg-fondo px-4 py-2.5 text-[15px] md:text-right">
            <span className="text-suave">Les deben</span>{' '}
            <Monto valor={deben} className="font-semibold" />
            <span className="ml-1 text-acento">›</span>
          </Link>
        )}
      </div>
    </Tarjeta>
  )
}

/** Mientras no la cierren, la guía de primeros pasos queda arriba de todo. */
function TarjetaGuia() {
  const cuentas = useStore((s) => s.cuentas)
  const cheques = useStore((s) => s.cheques)
  const gastosFijos = useStore((s) => s.gastosFijos)
  const personas = useStore((s) => s.personas)
  const configuracion = useStore((s) => s.configuracion)
  const misCargas = useStore((s) => s.misCargas)
  if (!configuracion || configuracion.guia_cerrada) return null
  const avance = avanceDeLaGuia(pasosDeLaGuia({ cuentas, cheques, gastosFijos, personas, configuracion, misCargas }))
  return (
    <Link to="/primeros-pasos" className="block rounded-2xl border border-acento/30 bg-acento-claro px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[16px] font-semibold text-acento">
            {avance.hechos === 0 ? 'Empecemos: carguen sus cuentas y tarjetas' : avance.completa ? 'Ya está todo listo' : `Primeros pasos: van ${avance.hechos} de ${avance.total}`}
          </div>
          <div className="truncate text-[14px] text-tinta/80">
            {avance.siguiente ? `Sigue: ${avance.siguiente.titulo.toLowerCase()}` : 'Tocá para cerrar la guía.'}
          </div>
        </div>
        <ChevronRight size={20} className="shrink-0 text-acento" />
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-acento" style={{ width: `${(avance.hechos / avance.total) * 100}%` }} />
      </div>
    </Link>
  )
}

/** Cuánta plata hay, cuánto deben en tarjetas y cuánto les queda disponible. */
function TarjetaCuentas() {
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  const activas = cuentas.filter((c) => c.activa)
  if (!activas.length) return null
  const total = totalDisponible(cuentas, saldos)
  const hayDolares = activas.some((c) => c.moneda === 'USD')
  const tarjetas = activas.filter(esTarjeta).map((t) => ({
    t, e: estadoTarjeta(t, saldos[t.id]?.saldo ?? 0, resumenes.filter((r) => r.cuenta_id === t.id), hoy()),
  }))
  return (
    <Tarjeta className="px-5 py-4 md:px-7 md:py-5">
      <div className="flex items-center justify-between">
        <Rotulo>Cuentas y tarjetas</Rotulo>
        <Link to="/cuentas" className="text-[14px] text-acento">Ver todo</Link>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
        <div>
          <div className="text-[14px] text-suave">Tienen en pesos</div>
          <Monto valor={total.ARS} saldo={total.ARS < 0} className="text-[20px] font-semibold" />
        </div>
        {hayDolares && (
          <div>
            <div className="text-[14px] text-suave">En dólares</div>
            <Monto valor={total.USD} moneda="USD" className="text-[20px] font-semibold" />
          </div>
        )}
        {total.chequesPendientes > 0 && (
          <div>
            <div className="text-[14px] text-suave">Cheques por debitarse</div>
            <Monto valor={total.chequesPendientes} className="text-[20px] font-semibold" />
          </div>
        )}
        {tarjetas.length > 0 && (
          <div>
            <div className="text-[14px] text-suave">Deben en tarjetas</div>
            <Monto valor={total.deudaTarjetas} className="text-[20px] font-semibold" />
          </div>
        )}
      </div>
      {tarjetas.length > 0 && (
        <ul className="mt-3 divide-y divide-borde border-t border-borde">
          {tarjetas.map(({ t, e }) => (
            <li key={t.id}>
              <Link to={`/cuenta/${t.id}`} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{t.nombre}</span>
                  <span className="block truncate text-[13px] text-suave">
                    {e.aPagar > 0 ? <>Resumen <Monto valor={e.aPagar} /> · {textoDias(e.dias)}</> : 'Sin resumen por pagar'}
                  </span>
                </span>
                <span className="text-right">
                  {e.limite === null ? <span className="text-[13px] text-suave">sin límite cargado</span> : (
                    <>
                      <Monto valor={e.disponible} saldo={e.disponible < 0} className="block font-semibold" />
                      <span className="block text-[13px] text-suave">disponible</span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}

/** Los gastos fijos que se cargaron solos en la última semana, para revisarlos. */
function SeCargaronSolos({ className = '' }) {
  const movimientos = useStore((s) => s.movimientos)
  const categorias = useStore((s) => s.categorias)
  const hoyIso = hoy()
  const solos = movimientos.filter((m) => m.origen === 'fijo' && !m.creado_por && diasEntre(hoy(new Date(m.created_at)), hoyIso) <= 7)
  if (!solos.length) return null
  return (
    <Tarjeta className={`px-5 pt-4 md:px-6 ${className}`}>
      <Rotulo>Se cargaron solos esta semana</Rotulo>
      <ul className="divide-y divide-borde">
        {solos.map((m) => (
          <li key={m.id}>
            <Link to={`/movimiento/${m.id}`} className="flex items-center gap-3 py-3">
              <PuntoArea area={m.area} />
              <span className="min-w-0 flex-1 truncate text-[15px]">{tituloMovimiento(m, categorias)}</span>
              <Monto valor={m.monto} tipo="gasto" className="text-[15px]" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="pb-4 text-[13px] text-suave">Si algún monto cambió este mes, tocalo para corregirlo.</p>
    </Tarjeta>
  )
}

function AvisoMonotributo() {
  const mono = useStore((s) => s.monotributo)
  if (!mono || (mono.estado !== 'cerca' && mono.estado !== 'superado')) return null
  return (
    <Link to="/monotributo" className="flex items-start gap-3 rounded-2xl border border-camiones/30 bg-camiones-claro px-4 py-3.5 text-[15px]">
      <TriangleAlert size={20} className="mt-0.5 shrink-0 text-camiones" />
      <span>
        {mono.estado === 'superado'
          ? 'La facturación de los últimos 12 meses pasó el tope de la categoría del monotributo.'
          : `La facturación de los últimos 12 meses ya llegó al ${porcentaje(mono.pct)} del tope del monotributo.`}{' '}
        <span className="font-semibold text-acento">Ver detalle</span>
      </span>
    </Link>
  )
}

// ---------------------------------------------------------------------------
// Celular
// ---------------------------------------------------------------------------

function subtituloArea(r) {
  const nombres = [...r.ingresos, ...r.gastos].slice(0, 4).map((c) =>
    c.clave === 'mis_cargas' ? 'Mis Cargas' : c.nombre.replace(/\s*\(.*\)/, ''))
  if (!nombres.length) return 'Sin movimientos'
  return nombres.map((n, i) => (i === 0 ? n : n.toLowerCase())).join(', ')
}

function ResumenCelular({ mes, actual, anterior, movsMes, vencimientos }) {
  const navegar = useNavigate()
  return (
    <div className="space-y-4 px-4 py-4 md:hidden">
      <AvisoMonotributo />
      <TarjetaGuia />
      <Tarjeta className="px-5 py-5">
        <Rotulo>{tituloQuedo(mes)}</Rotulo>
        <Monto valor={actual.quedo} saldo className="mt-2 block text-[40px] font-semibold leading-tight" />
        <div className="mt-3 flex justify-between gap-3 text-[15px]">
          <span className="text-suave">Entró <Monto valor={actual.entro} className="font-semibold text-tinta" /></span>
          <span className="text-suave">Salió <Monto valor={actual.salio} className="font-semibold text-tinta" /></span>
        </div>
        <Comparacion mes={mes} actual={actual} anterior={anterior} className="mt-3 border-t border-borde pt-3" />
      </Tarjeta>

      <Proyeccion mes={mes} actual={actual} />

      <TarjetaCuentas />

      <Tarjeta className="px-5">
        <ul className="divide-y divide-borde">
          {AREAS.map((area) => {
            const r = actual.areas[area]
            return (
              <li key={area}>
                <Link to={`/area/${area}`} className="flex items-center gap-3 py-4">
                  <PuntoArea area={area} className="h-2.5 w-2.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[17px] font-medium">{AREA[area].nombre}</div>
                    <div className="text-[14px] leading-snug text-suave">{subtituloArea(r)}</div>
                  </div>
                  <Monto valor={r.quedo} saldo className="text-[17px] font-semibold" />
                </Link>
              </li>
            )
          })}
        </ul>
      </Tarjeta>

      <SeCargaronSolos />

      {vencimientos[0] && (
        <Tarjeta className="px-5 py-4">
          <Link to="/vencimientos" className="block">
            <div className="flex items-center justify-between">
              <Rotulo>Lo que viene</Rotulo>
              <span className="text-[14px] text-acento">Ver todo</span>
            </div>
            <ul className="mt-1 divide-y divide-borde">
              {vencimientos.slice(0, 3).map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[16px] font-medium">{v.concepto}</div>
                    <div className="text-[14px] text-suave">{fechaLarga(v.proximo_vencimiento)} · {textoDias(v.dias)}</div>
                  </div>
                  <Monto valor={v.monto} tipo={v.entra ? 'ingreso' : undefined} className="text-[16px]" />
                </li>
              ))}
            </ul>
          </Link>
        </Tarjeta>
      )}

      <Tarjeta className="px-5 pt-4">
        <div className="flex items-center justify-between">
          <Rotulo>Últimos movimientos</Rotulo>
          <Link to="/movimientos" className="text-[14px] text-acento">Ver todos</Link>
        </div>
        <ListaMovimientos movimientos={movsMes} limite={4} />
      </Tarjeta>

      <button
        type="button"
        onClick={() => navegar('/nuevo')}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-acento text-white"
        aria-label="Cargar un gasto o ingreso"
      >
        <Plus size={26} />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Computadora
// ---------------------------------------------------------------------------

function FilaDesglose({ fila }) {
  const esMisCargas = fila.clave === 'mis_cargas' && fila.tipo === 'ingreso'
  return (
    <li className="flex items-baseline justify-between gap-4 py-1.5 text-[16px]">
      <span className={`truncate ${fila.tipo === 'ingreso' ? 'font-medium text-tinta' : 'text-suave'}`}>
        {esMisCargas ? (
          <>
            Ingreso limpio{' '}
            <span className="ml-1 inline-flex items-center gap-1 text-[13px] text-suave">
              <span className="h-1.5 w-1.5 rounded-full bg-positivo" /> Mis Cargas
            </span>
          </>
        ) : fila.nombre}
      </span>
      <Monto valor={fila.monto} tipo={fila.tipo === 'gasto' ? 'gasto' : undefined} className="text-tinta" />
    </li>
  )
}

function TarjetaArea({ area, r }) {
  const soloGastos = r.entro === 0
  const filas = desglose(r, 5)
  return (
    <Link to={`/area/${area}`} className="tarjeta block p-6 transition-colors hover:border-tinta">
      <div className="flex items-center gap-2.5">
        <PuntoArea area={area} />
        <span className="text-[18px] font-semibold">{AREA[area].nombre}</span>
      </div>
      <div className="mt-5 flex items-baseline justify-between gap-3 border-b border-borde pb-4">
        <Rotulo>{soloGastos ? 'Gastos' : 'Saldo'}</Rotulo>
        <Monto valor={r.quedo} saldo className="text-[23px] font-semibold" />
      </div>
      {filas.length ? (
        <ul className="mt-3">
          {filas.map((f) => <FilaDesglose key={f.categoria_id ?? f.nombre} fila={f} />)}
        </ul>
      ) : (
        <p className="mt-4 text-[15px] text-suave">Sin movimientos en el mes.</p>
      )}
    </Link>
  )
}

function ResumenComputadora({ mes, actual, anterior, movsMes, vencimientos }) {
  const mesAnterior = sumarMeses(mes, -1)
  return (
    <div className="hidden space-y-6 px-10 md:block">
      <AvisoMonotributo />
      <TarjetaGuia />
      <Tarjeta className="grid grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] gap-0 px-8 py-7">
        <div className="pr-8">
          <Rotulo>{tituloQuedo(mes)}</Rotulo>
          <Monto valor={actual.quedo} saldo className="mt-2 block text-[42px] font-semibold leading-tight" />
          <div className="mt-1 text-[15px] text-suave">Casa, estudio y camiones juntos</div>
        </div>
        <div className="border-l border-borde px-6 pt-3">
          <Rotulo>Entró</Rotulo>
          <Monto valor={actual.entro} className="mt-2 block text-[21px] font-semibold" />
        </div>
        <div className="border-l border-borde px-6 pt-3">
          <Rotulo>Salió</Rotulo>
          <Monto valor={actual.salio} className="mt-2 block text-[21px] font-semibold" />
        </div>
        <div className="border-l border-borde pl-6 pt-2">
          <Rotulo>{nombreMesCorto(mesAnterior)}</Rotulo>
          {anterior.cantidad ? (
            <>
              <Monto valor={anterior.quedo} className="mt-2 block text-[21px] font-semibold text-suave" />
              <Comparacion mes={mes} actual={actual} anterior={anterior} className="mt-1" />
            </>
          ) : (
            <div className="mt-2 text-[15px] text-suave">Sin datos de {nombreMes(mesAnterior)}</div>
          )}
        </div>
      </Tarjeta>

      <Proyeccion mes={mes} actual={actual} />

      <TarjetaCuentas />

      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-6">
        {AREAS.map((area) => <TarjetaArea key={area} area={area} r={actual.areas[area]} />)}
      </div>

      <SeCargaronSolos />

      <div className="grid grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-6">
        <Tarjeta className="px-6 pb-3 pt-5">
          <div className="mb-1 flex items-center justify-between border-b border-borde pb-3">
            <h2 className="text-[17px] font-semibold">Últimos movimientos</h2>
            <Link to="/movimientos" className="text-[15px] text-suave hover:text-acento">Ver todos</Link>
          </div>
          <ListaMovimientos movimientos={movsMes} limite={6} />
        </Tarjeta>
        <Tarjeta className="px-6 pb-3 pt-5">
          <div className="mb-1 flex items-center justify-between border-b border-borde pb-3">
            <h2 className="text-[17px] font-semibold">Lo que viene</h2>
            <Link to="/vencimientos" className="flex items-center text-[15px] text-suave hover:text-acento">
              Ver todos <ChevronRight size={16} />
            </Link>
          </div>
          <ListaVencimientos vencimientos={vencimientos.slice(0, 5)} />
        </Tarjeta>
      </div>
    </div>
  )
}

export default function Resumen() {
  const datos = useResumen()
  const gastosFijos = useStore((s) => s.gastosFijos)
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  const cheques = useStore((s) => s.cheques)
  const vencimientos = useMemo(() => mezclarVencimientos(
    proximosVencimientos(gastosFijos, hoy()),
    compromisosComoVencimientos(compromisos(cuentas, saldos, resumenes, cheques, hoy())),
  ), [gastosFijos, cuentas, saldos, resumenes, cheques])
  return (
    <>
      <Encabezado titulo="Resumen de la familia" tituloCelular={tituloMes(datos.mes)} />
      <ResumenCelular {...datos} vencimientos={vencimientos} />
      <ResumenComputadora {...datos} vencimientos={vencimientos} />
    </>
  )
}

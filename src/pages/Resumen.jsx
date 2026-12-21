import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { Faltan, ListaMovimientos, ListaVencimientos } from '../components/Listas.jsx'
import { Monto, Renglon, Seccion } from '../components/ui.jsx'
import { desglose, delMes, proximosVencimientos, proyeccionFinDeMes, resumenDelMes } from '../lib/calculos.js'
import { tituloMovimiento } from '../lib/textos.js'
import { AREA, AREAS, esSoloGastos } from '../lib/areas.js'

// Clases completas (Tailwind no ve clases armadas).
const COLUMNAS = { 1: 'grid-cols-1', 2: 'grid-cols-[repeat(2,minmax(0,1fr))]', 3: 'grid-cols-[repeat(3,minmax(0,1fr))]', 4: 'grid-cols-[repeat(4,minmax(0,1fr))]' }
import { diaMes, diasEntre, hoy, mesActual, nombreMes, sumarMeses } from '../lib/fechas.js'
import { plata } from '../lib/formato.js'
import { compromisos, compromisosComoVencimientos, esTarjeta, estadoTarjeta, mezclarVencimientos, totalDisponible } from '../lib/cuentas.js'
import { avanceDeLaGuia, pasosDeLaGuia } from '../lib/guia.js'
import { FUNCIONES } from '../lib/funciones.js'

const enlace = 'text-acento hover:text-acento-oscuro'

/** Mientras no la cierren, la guía es un renglón arriba de todo. */
function RenglonGuia() {
  const cuentas = useStore((s) => s.cuentas)
  const cheques = useStore((s) => s.cheques)
  const gastosFijos = useStore((s) => s.gastosFijos)
  const personas = useStore((s) => s.personas)
  const configuracion = useStore((s) => s.configuracion)
  const misCargas = useStore((s) => s.misCargas)
  if (!configuracion || configuracion.guia_cerrada) return null
  const avance = avanceDeLaGuia(pasosDeLaGuia({ cuentas, cheques, gastosFijos, personas, configuracion, misCargas }))
  return (
    <p className="text-chico text-suave">
      {avance.hechos === 0 ? 'Para empezar, carguen sus cuentas y tarjetas. ' : `Primeros pasos: van ${avance.hechos} de ${avance.total}. `}
      <Link to="/primeros-pasos" className={enlace}>
        {avance.siguiente ? `Seguir con ${avance.siguiente.titulo.toLowerCase()}` : 'Cerrar la guía'}
      </Link>
    </p>
  )
}

/** Lo que quedó, lo que entró y lo que salió. La única cifra grande de la pantalla. */
function Principal({ mes, actual, anterior }) {
  const diferencia = actual.quedo - anterior.quedo
  return (
    <section>
      <div className="text-chico text-suave">{mes === mesActual() ? 'Les quedó este mes' : `Les quedó en ${nombreMes(mes)}`}</div>
      <Monto valor={actual.quedo} className={`block text-cifra font-semibold ${actual.quedo < 0 ? 'text-negativo' : ''}`} />
      <div className="mt-2 max-w-sm border-t border-borde">
        <Link to="/movimientos?tipo=ingreso" className="block" aria-label="Entró: ver el detalle">
          <Renglon nombre="Entró"><Monto valor={actual.entro} /><span aria-hidden="true" className="ml-2 text-suave">›</span></Renglon>
        </Link>
        <Link to="/movimientos?tipo=gasto" className="block border-t border-borde" aria-label="Salió: ver el detalle">
          <Renglon nombre="Salió"><Monto valor={actual.salio} /><span aria-hidden="true" className="ml-2 text-suave">›</span></Renglon>
        </Link>
      </div>
      {anterior.cantidad > 0 && diferencia !== 0 && (
        <p className="mt-1 text-chico text-suave">
          Les quedó {plata(Math.abs(diferencia))} {diferencia > 0 ? 'más' : 'menos'} que en {nombreMes(sumarMeses(mes, -1))}.
        </p>
      )}
    </section>
  )
}

/** Lo que vence en estos días, en un renglón cada cosa. */
function Apura({ vencimientos }) {
  const proximos = vencimientos.filter((v) => v.dias <= 7 && !v.entra).slice(0, 3)
  if (!proximos.length) return null
  return (
    <ul className="space-y-1">
      {proximos.map((v) => (
        <li key={v.id}>
          <Link to="/vencimientos" className="block break-words">
            <Faltan dias={v.dias} />: {v.concepto}{v.monto ? <>, <Monto valor={v.monto} /></> : null}. <span className={enlace}>Ver</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** "Para fin de mes": lo que falta pagar y lo que les quedaría. Solo el mes en curso. */
function Proyeccion({ mes, actual }) {
  const gastosFijos = useStore((s) => s.gastosFijos)
  const porCobrar = useStore((s) => s.porCobrar)
  if (mes !== mesActual()) return null
  const p = proyeccionFinDeMes(actual, gastosFijos, porCobrar, mes)
  if (!p.pendientes.length) return null
  return (
    <p className="max-w-2xl text-suave">
      Si pagan lo que falta vencer este mes ({p.pendientes.length} {p.pendientes.length === 1 ? 'vencimiento' : 'vencimientos'},{' '}
      <Monto valor={p.aPagar} className="text-tinta" />), les quedan <Monto valor={p.quedaria} className={`font-semibold ${p.quedaria < 0 ? 'text-negativo' : 'text-tinta'}`} />.
    </p>
  )
}

/** Las tres áreas. En el celular, una fila cada una; en la computadora, con su detalle. */
function PorArea({ actual }) {
  return (
    <Seccion
      titulo="Por área"
      plegable="por-area"
      resumen={AREAS.map((area, i) => {
        const r = actual.areas[area]
        const soloGastos = esSoloGastos(area) && r.entro === 0
        return <span key={area}>{i > 0 && ' · '}{AREA[area].nombre} <Monto valor={soloGastos ? -r.salio : r.quedo} /></span>
      })}
    >
      <ul className="divide-y divide-borde md:hidden">
        {AREAS.map((area) => {
          const r = actual.areas[area]
          const soloGastos = esSoloGastos(area) && r.entro === 0
          return (
            <li key={area}>
              <Link to={`/area/${area}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{AREA[area].nombre}</span>
                  <span className="block break-words text-chico text-suave">
                    {r.cantidad === 0 ? 'Sin movimientos' : soloGastos ? `${r.cantidad} ${r.cantidad === 1 ? 'gasto' : 'gastos'}` : <>Entró <Monto valor={r.entro} />, salió <Monto valor={r.salio} /></>}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-chico text-suave">{soloGastos ? 'Gastó' : 'Le quedó'}</span>
                  <Monto valor={soloGastos ? r.salio : r.quedo} className={!soloGastos && r.quedo < 0 ? 'text-negativo' : ''} />
                </span>
                <span className="shrink-0 text-suave" aria-hidden="true">›</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className={`hidden ${COLUMNAS[AREAS.length]} ${AREAS.length === 4 ? 'gap-6' : 'gap-10'} md:grid`}>
        {AREAS.map((area) => {
          const r = actual.areas[area]
          const soloGastos = esSoloGastos(area) && r.entro === 0
          return (
            <div key={area} className="pt-2">
              <Link to={`/area/${area}`} className="flex items-baseline justify-between gap-3 border-b border-borde pb-2">
                <span className="font-semibold">{AREA[area].nombre} <span className={`font-normal ${enlace}`}>ver</span></span>
                <span className="text-right">
                  <span className="mr-2 text-chico text-suave">{soloGastos ? 'Gastó' : 'Le quedó'}</span>
                  <Monto valor={soloGastos ? r.salio : r.quedo} className={`font-semibold ${!soloGastos && r.quedo < 0 ? 'text-negativo' : ''}`} />
                </span>
              </Link>
              {r.cantidad === 0 ? <p className="py-2 text-suave">Sin movimientos en el mes.</p> : (
                <ul>
                  {desglose(r, 6).map((f) => (
                    <li key={f.categoria_id ?? f.nombre} className="flex items-baseline justify-between gap-3 py-1">
                      <span className="min-w-0 break-words">{f.clave === 'mis_cargas' && f.tipo === 'ingreso' ? 'Mis Cargas' : f.nombre}</span>
                      <Monto valor={f.monto} tipo={f.tipo} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </Seccion>
  )
}

/** Cuánta plata hay y cuánto queda disponible en cada tarjeta. */
function TienenHoy() {
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  // Las que ya no usan siguen a la vista mientras tengan plata o deuda.
  const activas = cuentas.filter((c) => c.activa || Math.abs(saldos[c.id]?.saldo ?? 0) >= 1)
  if (!activas.length) return null
  const total = totalDisponible(cuentas, saldos)
  const hayDolares = activas.some((c) => c.moneda === 'USD')
  const tarjetas = activas.filter(esTarjeta)
  return (
    <Seccion
      titulo="Tienen hoy"
      plegable="tienen-hoy"
      resumen={<>En cuentas y efectivo <Monto valor={total.ARS} /></>}
      accion={<Link to="/cuentas" className={enlace}>Ver cuentas</Link>}
    >
      <div className="divide-y divide-borde">
        <Renglon nombre="En cuentas y efectivo"><Monto valor={total.ARS} className={total.ARS < 0 ? 'text-negativo' : ''} /></Renglon>
        {hayDolares && <Renglon nombre="En dólares"><Monto valor={total.USD} moneda="USD" /></Renglon>}
        {total.chequesPendientes > 0 && <Renglon nombre="Cheques que faltan debitarse"><Monto valor={total.chequesPendientes} /></Renglon>}
        {tarjetas.map((t) => {
          const e = estadoTarjeta(t, saldos[t.id]?.saldo ?? 0, resumenes.filter((r) => r.cuenta_id === t.id), hoy())
          return (
            <Link key={t.id} to={`/cuenta/${t.id}`} className="block">
              <Renglon
                nombre={`${t.nombre}: ${e.limite === null ? 'deben' : 'disponible'}`}
                detalle={e.aPagar > 0 ? <>Próximo resumen <Monto valor={e.aPagar} />, vence el {e.vence.slice(8, 10)}/{e.vence.slice(5, 7)}</> : 'Sin resumen por pagar'}
              >
                <Monto valor={e.limite === null ? e.deuda : e.disponible} className={e.limite !== null && e.disponible < 0 ? 'text-negativo' : ''} />
              </Renglon>
            </Link>
          )
        })}
      </div>
    </Seccion>
  )
}

/** Los gastos fijos que se anotaron solos en la última semana, para revisarlos. */
function SeAnotaronSolos() {
  const movimientos = useStore((s) => s.movimientos)
  const categorias = useStore((s) => s.categorias)
  const hoyIso = hoy()
  const solos = movimientos.filter((m) => m.origen === 'fijo' && !m.creado_por && diasEntre(hoy(new Date(m.created_at)), hoyIso) <= 7)
  if (!solos.length) return null
  return (
    <Seccion titulo="Se anotaron solos esta semana">
      <ul className="divide-y divide-borde">
        {solos.map((m) => (
          <li key={m.id}>
            <Link to={`/movimiento/${m.id}`} className="block">
              <Renglon nombre={tituloMovimiento(m, categorias)} detalle={AREA[m.area].nombre}><Monto valor={m.monto} tipo="gasto" /></Renglon>
            </Link>
          </li>
        ))}
      </ul>
      <p className="pt-1 text-chico text-suave">Si algún monto cambió este mes, tocalo para corregirlo.</p>
    </Seccion>
  )
}

/** Una línea para "Lo que viene" cerrado: lo vencido primero, después lo próximo a pagar. */
function resumenLoQueViene(vencimientos) {
  const aPagar = vencimientos.filter((v) => !v.entra)
  const vencidos = aPagar.filter((v) => v.dias < 0).length
  const proxima = aPagar.find((v) => v.dias >= 0)
  const partes = []
  if (vencidos) partes.push(`${vencidos === 1 ? '1 vencido' : `${vencidos} vencidos`} sin pagar`)
  if (proxima) partes.push(`lo próximo: ${proxima.concepto}, el ${diaMes(proxima.proximo_vencimiento)}`)
  return partes.length ? partes.join(' · ') : 'Nada por pagar'
}

export default function Resumen() {
  const navegar = useNavigate()
  const mes = useStore((s) => s.mes)
  const movimientos = useStore((s) => s.movimientos)
  const pendientes = useStore((s) => s.pendientes)
  const categorias = useStore((s) => s.categorias)
  const gastosFijos = useStore((s) => s.gastosFijos)
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  const cheques = useStore((s) => s.cheques)
  const mono = useStore((s) => s.monotributo)
  const { actual, anterior, movsMes } = useMemo(() => ({
    actual: resumenDelMes(movimientos, mes, categorias),
    anterior: resumenDelMes(movimientos, sumarMeses(mes, -1), categorias),
    movsMes: delMes(movimientos, mes),
  }), [mes, movimientos, categorias])
  const vencimientos = useMemo(() => mezclarVencimientos(
    proximosVencimientos(gastosFijos, hoy()),
    compromisosComoVencimientos(compromisos(cuentas, saldos, resumenes, cheques, hoy())),
  ), [gastosFijos, cuentas, saldos, resumenes, cheques])

  return (
    <>
      <Encabezado titulo="Resumen de la familia" tituloCelular="Resumen" />
      <div className="space-y-4 px-3 py-3 md:px-10 md:py-0">
        <RenglonGuia />
        {FUNCIONES.monotributo && mono && (mono.estado === 'cerca' || mono.estado === 'superado') && (
          <Link to="/monotributo" className="block text-aviso">La facturación de los últimos 12 meses está cerca del tope del monotributo. <span className={enlace}>Ver</span></Link>
        )}
        <div className="panel grid gap-5 p-4 md:grid-cols-2 md:gap-10">
          <Principal mes={mes} actual={actual} anterior={anterior} />
          <div className="space-y-3 md:pt-1">
            <Apura vencimientos={vencimientos} />
            <Proyeccion mes={mes} actual={actual} />
          </div>
        </div>
        <PorArea actual={actual} />
        <div className="grid items-start gap-4 md:grid-cols-2">
          <TienenHoy />
          <Seccion
            titulo="Lo que viene"
            plegable="lo-que-viene"
            resumen={resumenLoQueViene(vencimientos)}
            accion={<Link to="/vencimientos" className={enlace}>Ver todo</Link>}
          >
            <ListaVencimientos vencimientos={vencimientos.slice(0, 5)} onElegir={() => navegar('/vencimientos')} vacio="No hay nada por vencer." />
          </Seccion>
        </div>
        <SeAnotaronSolos />
        <Seccion
          titulo="Últimos movimientos"
          plegable="ultimos-movimientos"
          resumen={movsMes.length ? `${movsMes.length} ${movsMes.length === 1 ? 'movimiento' : 'movimientos'} este mes` : 'Todavía nada este mes'}
          accion={<Link to="/movimientos" className={enlace}>Ver todos</Link>}
        >
          <ListaMovimientos movimientos={movsMes} pendientes={pendientes} limite={6} />
        </Seccion>
      </div>
    </>
  )
}

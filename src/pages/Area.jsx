import { useMemo } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { ListaMovimientos } from '../components/Listas.jsx'
import PlataCamiones from '../components/PlataCamiones.jsx'
import { Monto, Renglon, Seccion, Vacio } from '../components/ui.jsx'
import { aCentavos, aPesos, delMes, desglose, esDetalleMisCargas, esGastoDelCamion, ingresoPorPatente, resumenDelMes } from '../lib/calculos.js'
import { AREA, AREAS, negocio } from '../lib/areas.js'
import { diaMes, hoy, nombreMes } from '../lib/fechas.js'

const enlace = 'text-acento hover:text-acento-oscuro'
const sumar = (movs) => aPesos(movs.reduce((t, m) => t + aCentavos(m.monto), 0))

function haceCuanto(iso) {
  if (!iso) return null
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  return `el ${diaMes(hoy(new Date(iso)))}`
}

/** Los nombres de las categorías de un grupo de movimientos, de mayor a menor. */
function rubros(movs, categorias, maximo = 4) {
  const porCat = new Map()
  for (const m of movs) porCat.set(m.categoria_id, (porCat.get(m.categoria_id) ?? 0) + aCentavos(m.monto))
  const nombres = [...porCat.entries()].sort((a, b) => b[1] - a[1])
    .map(([id]) => categorias.find((c) => c.id === id)?.nombre?.toLowerCase()).filter(Boolean)
  return nombres.length > maximo ? `${nombres.slice(0, maximo).join(', ')} y otros` : nombres.join(', ')
}

/**
 * La cuenta del mes, de arriba hacia abajo, para que se vea de dónde sale lo
 * que quedó. En Camiones separa lo que viene de los viajes (Mis Cargas) de lo
 * que cargan ellos.
 */
function Cuenta({ area, movs, categorias }) {
  const ingresos = movs.filter((m) => m.tipo === 'ingreso')
  const gastos = movs.filter((m) => m.tipo === 'gasto')
  const quedo = sumar(ingresos) - sumar(gastos)
  const filas = []
  if (area === 'camiones' && movs.some(esDetalleMisCargas)) {
    const fletes = ingresos.filter(esDetalleMisCargas)
    const delCamion = gastos.filter(esGastoDelCamion)
    const deViaje = gastos.filter((m) => esDetalleMisCargas(m) && !esGastoDelCamion(m))
    const otrosIngresos = ingresos.filter((m) => !esDetalleMisCargas(m))
    const otrosGastos = gastos.filter((m) => !esDetalleMisCargas(m))
    filas.push({ signo: '', nombre: 'Fletes', detalle: 'Según Mis Cargas', monto: sumar(fletes) })
    if (deViaje.length) filas.push({ signo: '−', nombre: 'Gastos de los viajes', detalle: rubros(deViaje, categorias), monto: sumar(deViaje) })
    if (delCamion.length) filas.push({ signo: '−', nombre: 'Gastos de los camiones', detalle: rubros(delCamion, categorias), monto: sumar(delCamion) })
    if (otrosIngresos.length) filas.push({ signo: '+', nombre: 'Otros ingresos', detalle: rubros(otrosIngresos, categorias), monto: sumar(otrosIngresos) })
    if (otrosGastos.length) filas.push({ signo: '−', nombre: 'Otros gastos', detalle: rubros(otrosGastos, categorias), monto: sumar(otrosGastos) })
  } else {
    if (ingresos.length) filas.push({ signo: '', nombre: 'Entró', detalle: rubros(ingresos, categorias), monto: sumar(ingresos) })
    if (gastos.length) filas.push({ signo: ingresos.length ? '−' : '', nombre: 'Salió', detalle: rubros(gastos, categorias), monto: sumar(gastos) })
  }
  if (filas.length < 2) return null
  return (
    <div className="max-w-md border-t border-borde">
      {filas.map((f) => (
        <div key={f.nombre} className="flex items-start gap-2 border-b border-borde py-2">
          <span className="w-3 shrink-0 text-suave" aria-hidden="true">{f.signo}</span>
          <span className="min-w-0 flex-1">
            <span className="block">{f.nombre}</span>
            {f.detalle && <span className="block break-words text-chico text-suave">{f.detalle}</span>}
          </span>
          <Monto valor={f.monto} className="shrink-0" />
        </div>
      ))}
      <div className="flex items-start gap-2 py-2 font-semibold">
        <span className="w-3 shrink-0" aria-hidden="true">=</span>
        <span className="flex-1">Le quedó</span>
        <Monto valor={quedo} className={`shrink-0 ${quedo < 0 ? 'text-negativo' : ''}`} />
      </div>
    </div>
  )
}

function EstadoMisCargas() {
  const misCargas = useStore((s) => s.misCargas)
  const sincronizando = useStore((s) => s.sincronizando)
  const sincronizar = useStore((s) => s.sincronizarMisCargas)
  if (!misCargas?.conectado) {
    return <p className="text-chico text-suave">Mis Cargas no está conectada. <Link to="/ajustes#mis-cargas" className={enlace}>Conectarla</Link></p>
  }
  return (
    <p className="text-chico text-suave">
      {sincronizando ? 'Actualizando desde Mis Cargas…'
        : misCargas.ultima_ok === false ? <span className="text-negativo">La última actualización desde Mis Cargas falló: {misCargas.ultimo_detalle}. </span>
          : misCargas.ultima_sync ? `Actualizado ${haceCuanto(misCargas.ultima_sync)} desde Mis Cargas. ` : 'Todavía no se actualizó desde Mis Cargas. '}
      {!sincronizando && <button type="button" className={enlace} onClick={() => sincronizar({ meses: 3 })}>Actualizar</button>}
    </p>
  )
}

function PorCamion({ mes, movimientos }) {
  const porPatente = useMemo(() => ingresoPorPatente(movimientos, mes), [movimientos, mes])
  if (!porPatente.length) return null
  return (
    <Seccion titulo="Por camión">
      <ul className="divide-y divide-borde">
        {porPatente.map((p) => (
          <li key={p.patente}>
            <Link to={`/movimientos?area=camiones&q=${encodeURIComponent(p.patente)}`} className="block">
              <Renglon
                nombre={p.patente}
                detalle={p.detalle ? <>Fletes <Monto valor={p.entro} />, gastos <Monto valor={p.salio} /> (con service, seguro y arreglos)</> : p.nota}
              >
                <span className="block text-chico text-suave">Le quedó</span>
                <Monto valor={p.monto} className={p.monto < 0 ? 'text-negativo' : ''} />
              </Renglon>
            </Link>
          </li>
        ))}
      </ul>
    </Seccion>
  )
}

/** Gastos fijos del área: si ya se pagó en el mes, lo pagado; si no, lo que viene. */
function GastosFijos({ area, movs }) {
  const gastosFijos = useStore((s) => s.gastosFijos)
  const fijos = gastosFijos.filter((g) => g.area === area && g.activo)
  if (!fijos.length) return null
  return (
    <Seccion titulo="Gastos fijos" accion={<Link to="/vencimientos" className={enlace}>Vencimientos</Link>}>
      <ul className="divide-y divide-borde">
        {fijos.map((g) => {
          const pagos = movs.filter((m) => m.gasto_fijo_id === g.id)
          return (
            <li key={g.id}>
              <Link to="/vencimientos" className="block">
              <Renglon
                nombre={g.concepto}
                detalle={pagos.length ? `Pagado el ${diaMes(pagos[0].fecha)}, vuelve a vencer el ${diaMes(g.proximo_vencimiento)}` : `Vence el ${diaMes(g.proximo_vencimiento)}`}
              >
                <Monto valor={pagos.length ? sumar(pagos) : g.monto} className={pagos.length ? '' : 'text-suave'} />
              </Renglon>
              </Link>
            </li>
          )
        })}
      </ul>
    </Seccion>
  )
}

function PorCategoria({ r, area }) {
  const filas = desglose(r, 50)
  if (!filas.length) return null
  return (
    <Seccion titulo="Por categoría">
      <ul className="divide-y divide-borde">
        {filas.map((f) => (
          <li key={f.categoria_id ?? f.nombre}>
            <Link to={f.categoria_id ? `/movimientos?area=${area}&categoria=${f.categoria_id}` : `/movimientos?area=${area}`} className="block">
              <Renglon nombre={f.nombre} detalle={`${f.cantidad} ${f.cantidad === 1 ? 'movimiento' : 'movimientos'}`}>
                <Monto valor={f.monto} tipo={f.tipo} />
              </Renglon>
            </Link>
          </li>
        ))}
      </ul>
    </Seccion>
  )
}

export default function Area() {
  const { area } = useParams()
  const mes = useStore((s) => s.mes)
  const movimientos = useStore((s) => s.movimientos)
  const pendientes = useStore((s) => s.pendientes)
  const categorias = useStore((s) => s.categorias)
  const personas = useStore((s) => s.personas)
  // Solo las áreas de este hogar: uno sin camiones no tiene /area/camiones.
  const existe = AREAS.includes(area)
  const r = useMemo(() => (existe ? resumenDelMes(movimientos, mes, categorias).areas[area] : null), [movimientos, mes, categorias, area, existe])
  if (!existe) return <Navigate to="/" replace />

  const movsArea = delMes(movimientos, mes).filter((m) => m.area === area)
  const esCamiones = area === 'camiones'
  const soloGastos = r.entro === 0
  const tienePersonas = personas.some((p) => p.area === area && p.activa)
  const conArticulo = (prep) => (area === 'estudio' ? negocio(prep)
    : `${prep === 'a' ? 'a ' : prep === 'de' ? 'de ' : ''}${area === 'casa' ? 'la casa' : 'los camiones'}`)

  return (
    <>
      <Encabezado titulo={AREA[area].nombre} volver="/" nuevoHref={esCamiones ? '/nuevo' : `/nuevo?area=${area}`} />
      <div className="space-y-4 px-3 py-3 md:px-10 md:py-0">
        <section className="panel space-y-3 p-4">
          <div>
            <div className="text-chico text-suave">
              {soloGastos ? `Gastos ${conArticulo('de')} en ${nombreMes(mes)}` : `Le quedó ${conArticulo('a')} en ${nombreMes(mes)}`}
            </div>
            <Monto valor={soloGastos ? r.salio : r.quedo} className={`block text-cifra font-semibold ${!soloGastos && r.quedo < 0 ? 'text-negativo' : ''}`} />
          </div>
          <Cuenta area={area} movs={movsArea} categorias={categorias} />
          {esCamiones && <EstadoMisCargas />}
          {esCamiones && <p className="text-chico text-suave">Los viajes y los gastos de los camiones se cargan en Mis Cargas y llegan solos. Acá solo anotan dónde quedó la plata (abajo).</p>}
        </section>

        {esCamiones && <PlataCamiones />}

        <div className="grid items-start gap-4 md:grid-cols-2">
          {esCamiones && <PorCamion mes={mes} movimientos={movimientos} />}
          <PorCategoria r={r} area={area} />
          <GastosFijos area={area} movs={movsArea} />
        </div>

        {tienePersonas && (
          <Link to="/sueldos" className={`panel flex min-h-[2.75rem] items-center justify-between gap-3 px-4 ${enlace}`}>
            <span>Sueldos {conArticulo('de')}: historial y aguinaldo</span><span aria-hidden="true">›</span>
          </Link>
        )}

        <Seccion titulo={`Movimientos de ${nombreMes(mes)}`}>
          {movsArea.length || pendientes.some((m) => m.area === area)
            ? <ListaMovimientos movimientos={movsArea} pendientes={pendientes.filter((m) => m.area === area)} porDia sinArea />
            : <Vacio>No hay movimientos de {AREA[area].nombre} en {nombreMes(mes)}.</Vacio>}
        </Seccion>
      </div>
    </>
  )
}

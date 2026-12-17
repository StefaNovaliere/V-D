import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { mesActual, nombreMesCorto, sumarMeses, tituloMes } from '../lib/fechas.js'
import { Hoja } from './ui.jsx'

/**
 * Encabezado de cada pantalla, igual en todas. En el celular: flecha para
 * volver (si es una pantalla de adentro), el título y, a la derecha, el mes o
 * la acción de la pantalla. En la computadora: título grande, flechas para
 * cambiar de mes y el botón "Cargar movimiento".
 *   volver: a dónde lleva la flecha; onVolver, si tiene que volver atrás.
 *   sinCargar: sin el botón de cargar (en una ficha que ya tiene sus acciones).
 */
export default function Encabezado({ titulo, tituloCelular, volver, onVolver, conMes = true, acciones, accionesCelular = null, nuevoHref = '/nuevo', sinCargar = false }) {
  const flecha = 'flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-suave'
  const hayVolver = Boolean(volver || onVolver)
  return (
    <>
      {/* Celular */}
      <header className="sticky top-0 z-30 flex min-h-[3.5rem] items-center justify-between gap-2 border-b border-borde bg-papel px-3 pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex min-w-0 items-center gap-1">
          {onVolver ? (
            <button type="button" onClick={onVolver} className={flecha} aria-label="Volver"><ArrowLeft size={22} /></button>
          ) : volver && (
            <Link to={volver} className={flecha} aria-label="Volver"><ArrowLeft size={22} /></Link>
          )}
          <h1 className={`truncate text-titulo font-semibold ${hayVolver ? '' : 'pl-2'}`}>{tituloCelular ?? titulo}</h1>
        </div>
        {conMes ? <PasoMes /> : accionesCelular}
      </header>

      {/* Computadora */}
      <header className="hidden items-center justify-between gap-6 px-10 pb-6 pt-8 md:flex">
        <div className="flex items-center gap-3">
          {onVolver && (
            <button type="button" onClick={onVolver} className="rounded-lg p-1.5 text-suave hover:bg-white" aria-label="Volver"><ArrowLeft size={22} /></button>
          )}
          <h1 className="text-cifra font-semibold">{titulo}</h1>
        </div>
        <div className="flex items-center gap-4">
          {conMes && <FlechasMes />}
          {acciones}
          {!sinCargar && (
            <Link to={nuevoHref} className="boton-primario">
              <Plus size={18} /> Cargar movimiento
            </Link>
          )}
        </div>
      </header>
    </>
  )
}

function FlechasMes() {
  const mes = useStore((s) => s.mes)
  const setMes = useStore((s) => s.setMes)
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={() => setMes(sumarMeses(mes, -1))} className="rounded-lg p-1.5 text-suave hover:bg-white" aria-label="Mes anterior">
        <ChevronLeft size={18} />
      </button>
      <span className="min-w-[9.5rem] rounded-xl border border-control bg-white px-4 py-2 text-center font-semibold">
        {tituloMes(mes)}
      </span>
      <button type="button" onClick={() => setMes(sumarMeses(mes, 1))} className="rounded-lg p-1.5 text-suave hover:bg-white" aria-label="Mes siguiente">
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

/**
 * El mes en el celular: flechas para ir al anterior y al siguiente, y el
 * nombre en el medio, que al tocarlo abre la lista para saltar a cualquiera.
 */
function PasoMes() {
  const mes = useStore((s) => s.mes)
  const setMes = useStore((s) => s.setMes)
  const [abierta, setAbierta] = useState(false)
  const actual = mesActual()
  // El mes que viene también, por si quieren cargar algo adelantado.
  const meses = Array.from({ length: 25 }, (_, i) => sumarMeses(actual, 1 - i))
  const flecha = 'flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-suave'
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={flecha} onClick={() => setMes(sumarMeses(mes, -1))} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
      <button type="button" onClick={() => setAbierta(true)} className="min-h-[2.75rem] px-1 text-base font-semibold" aria-label={`Cambiar de mes. Ahora: ${tituloMes(mes)}`}>
        {nombreMesCorto(mes).slice(0, 3)}
      </button>
      <button type="button" className={flecha} onClick={() => setMes(sumarMeses(mes, 1))} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
      <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Elegí el mes">
        <div className="grid grid-cols-2 gap-2">
          {meses.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMes(m); setAbierta(false) }}
              className={`rounded-xl border px-3 py-3 text-left text-base ${
                m === mes ? 'elegido' : 'border-borde'
              }`}
            >
              {tituloMes(m)}
            </button>
          ))}
        </div>
      </Hoja>
    </div>
  )
}

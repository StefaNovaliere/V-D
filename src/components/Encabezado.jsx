import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Settings } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { mesActual, nombreMesCorto, sumarMeses, tituloMes } from '../lib/fechas.js'
import { Hoja, PuntoArea } from './ui.jsx'

/**
 * Encabezado de cada pantalla. En el celular: título a la izquierda y una
 * pastilla a la derecha (el mes). En la computadora: título grande, flechas
 * para cambiar de mes y el botón "Cargar movimiento".
 */
export default function Encabezado({ titulo, tituloCelular, area, volver, conMes = true, mesComoTitulo = false, acciones, accionesCelular = null, nuevoHref = '/nuevo' }) {
  return (
    <>
      {/* Celular */}
      <header className="sticky top-0 z-30 flex min-h-[3.5rem] items-center justify-between gap-2 border-b border-borde bg-white px-3 pt-[env(safe-area-inset-top)] md:hidden">
        {mesComoTitulo ? (
          <>
            <PasoMes completo />
            <Link to="/ajustes" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-suave" aria-label="Ajustes">
              <Settings size={21} strokeWidth={1.8} />
            </Link>
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2">
              {volver && (
                <Link to={volver} className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-suave" aria-label="Volver">
                  <ArrowLeft size={22} />
                </Link>
              )}
              {area && <PuntoArea area={area} className="ml-1 h-2.5 w-2.5" />}
              <h1 className={`truncate text-titulo font-semibold ${volver || area ? '' : 'pl-2'}`}>{tituloCelular ?? titulo}</h1>
            </div>
            {conMes ? <PasoMes /> : accionesCelular}
          </>
        )}
      </header>

      {/* Computadora */}
      <header className="hidden items-center justify-between gap-6 px-10 pb-6 pt-8 md:flex">
        <div className="flex items-center gap-3">
          {area && <PuntoArea area={area} className="h-3 w-3" />}
          <h1 className="text-cifra font-semibold">{titulo}</h1>
        </div>
        <div className="flex items-center gap-4">
          {conMes && <FlechasMes />}
          {acciones}
          <Link to={nuevoHref} className="boton-primario">
            <Plus size={18} /> Cargar movimiento
          </Link>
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
function PasoMes({ completo = false }) {
  const mes = useStore((s) => s.mes)
  const setMes = useStore((s) => s.setMes)
  const [abierta, setAbierta] = useState(false)
  const actual = mesActual()
  // El mes que viene también, por si quieren cargar algo adelantado.
  const meses = Array.from({ length: 25 }, (_, i) => sumarMeses(actual, 1 - i))
  const flecha = 'flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-suave'
  return (
    <div className={`flex items-center ${completo ? 'min-w-0 flex-1 justify-between' : 'shrink-0'}`}>
      <button type="button" className={flecha} onClick={() => setMes(sumarMeses(mes, -1))} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
      {completo ? (
        <h1 className="min-w-0 truncate text-center text-titulo font-semibold">
          <button type="button" onClick={() => setAbierta(true)} className="min-h-[2.75rem] px-1">{tituloMes(mes)}</button>
        </h1>
      ) : (
        <button type="button" onClick={() => setAbierta(true)} className="min-h-[2.75rem] px-1 text-base font-semibold" aria-label={`Cambiar de mes. Ahora: ${tituloMes(mes)}`}>
          {nombreMesCorto(mes).slice(0, 3)}
        </button>
      )}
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

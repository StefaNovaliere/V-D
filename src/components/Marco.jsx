import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AlignLeft, CalendarDays, ChartNoAxesColumn, ChevronRight, Ellipsis, Plus, Wallet } from 'lucide-react'
import { FUNCIONES } from '../lib/funciones.js'
import { useStore } from '../store/useStore.js'
import { AREA, AREAS } from '../lib/areas.js'
import { Hoja, PuntoArea } from './ui.jsx'

const enlaceLateral = ({ isActive }) =>
  `flex items-center rounded-lg px-3 py-2 text-base ${
    isActive ? 'bg-acento-claro font-semibold text-tinta' : 'text-tinta hover:bg-borde/60'
  }`

function BarraLateral() {
  const miembros = useStore((s) => s.miembros)
  const demo = useStore((s) => s.demo)
  const { pathname } = useLocation()
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-control bg-banda px-3 py-5 md:flex">
      <div className="mb-7 flex items-center gap-3 px-2">
        <span className="font-semibold">Cuentas de la familia</span>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Secciones">
        <NavLink to="/" end className={enlaceLateral}>Resumen</NavLink>
        <div className="my-3 border-t border-borde" />
        {['casa', 'estudio', 'camiones'].filter((a) => AREAS.includes(a)).map((a) => (
          <NavLink key={a} to={`/area/${a}`} className={enlaceLateral}>
            <PuntoArea area={a} /> {AREA[a].nombre}
          </NavLink>
        ))}
        <div className="my-3 border-t border-borde" />
        <NavLink to="/movimientos" className={enlaceLateral}>Movimientos</NavLink>
        <NavLink to="/cuentas" className={(p) => enlaceLateral({ isActive: p.isActive || pathname.startsWith('/cuenta/') })}>Cuentas y tarjetas</NavLink>
        <NavLink to="/cheques" className={enlaceLateral}>Cheques</NavLink>
        <NavLink to="/vencimientos" className={enlaceLateral}>Vencimientos</NavLink>
        <NavLink to="/sueldos" className={enlaceLateral}>Sueldos</NavLink>
        {FUNCIONES.resumenAnual && <NavLink to="/anual" className={enlaceLateral}>Resumen anual</NavLink>}
        {FUNCIONES.porCobrar && <NavLink to="/por-cobrar" className={enlaceLateral}>Por cobrar</NavLink>}
        {FUNCIONES.deducibles && <NavLink to="/deducibles" className={enlaceLateral}>Deducibles</NavLink>}
        {FUNCIONES.monotributo && <NavLink to="/monotributo" className={enlaceLateral}>Monotributo</NavLink>}
        <NavLink to="/ajustes" className={enlaceLateral}>Ajustes</NavLink>
      </nav>
      <div className="border-t border-borde px-2 pt-4 text-chico leading-relaxed text-suave">
        Cuenta familiar · {miembros.length} {miembros.length === 1 ? 'usuario' : 'usuarios'}
        {demo && <div>Datos de ejemplo</div>}
      </div>
    </aside>
  )
}

const enlaceInferior = ({ isActive }) =>
  `flex min-w-0 flex-col items-center gap-1 pt-2.5 pb-2 text-[12px] leading-4 ${isActive ? 'font-semibold text-acento' : 'text-suave'}`

/** Lo que no entra en la barra del celular: se abre desde "Más". */
const MAS = [
  { a: '/cheques', nombre: 'Cheques' },
  { a: '/sueldos', nombre: 'Sueldos' },
  FUNCIONES.resumenAnual && { a: '/anual', nombre: 'Resumen anual' },
  FUNCIONES.porCobrar && { a: '/por-cobrar', nombre: 'Por cobrar' },
  FUNCIONES.deducibles && { a: '/deducibles', nombre: 'Deducibles' },
  FUNCIONES.monotributo && { a: '/monotributo', nombre: 'Monotributo' },
  { a: '/ajustes', nombre: 'Ajustes' },
].filter(Boolean)
const RUTAS_DE_MAS = [...MAS.map((m) => m.a), '/categorias', '/primeros-pasos']

/**
 * En el celular: las secciones de todos los días, el botón de cargar (lo que
 * más se usa, siempre en el mismo lugar) y "Más" para el resto.
 */
function BarraInferior() {
  const [mas, setMas] = useState(false)
  const { pathname, search } = useLocation()
  // Si están mirando un área o una cuenta, la carga arranca con eso elegido.
  const filtrada = pathname === '/movimientos' ? new URLSearchParams(search).get('area') : null
  const area = pathname.match(/^\/area\/(casa|estudio)/)?.[1] ?? (['casa', 'estudio'].includes(filtrada) ? filtrada : undefined)
  const cuenta = pathname.match(/^\/cuenta\/([^/]+)/)?.[1]
  const destino = area ? `/nuevo?area=${area}` : cuenta ? `/nuevo?cuenta=${cuenta}` : '/nuevo'
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[1fr_1fr_auto_1fr_1fr_1fr] items-start border-t border-borde bg-papel safe-bottom md:hidden"
      aria-label="Secciones"
    >
      <NavLink to="/" end className={(p) => enlaceInferior({ isActive: p.isActive || pathname.startsWith('/area/') })}>
        <ChartNoAxesColumn size={20} strokeWidth={1.8} /> Inicio
      </NavLink>
      <NavLink to="/movimientos" className={enlaceInferior}>
        <AlignLeft size={20} strokeWidth={1.8} /> <span className="min-[430px]:hidden">Movim.</span><span className="hidden min-[430px]:inline">Movimientos</span>
      </NavLink>
      <Link to={destino} className="mx-1 mt-1.5 flex h-12 w-12 items-center justify-center rounded-lg bg-acento text-white" aria-label="Cargar un gasto o un ingreso">
        <Plus size={28} />
      </Link>
      <NavLink to="/cuentas" className={(p) => enlaceInferior({ isActive: p.isActive || pathname.startsWith('/cuenta/') })}>
        <Wallet size={20} strokeWidth={1.8} /> Cuentas
      </NavLink>
      <NavLink to="/vencimientos" className={enlaceInferior}>
        <CalendarDays size={20} strokeWidth={1.8} /> Vence
      </NavLink>
      <button type="button" onClick={() => setMas(true)} className={enlaceInferior({ isActive: RUTAS_DE_MAS.some((r) => pathname.startsWith(r)) })}>
        <Ellipsis size={20} strokeWidth={1.8} /> Más
      </button>
      <Hoja abierta={mas} onCerrar={() => setMas(false)} titulo="Más">
        <nav className="divide-y divide-borde" aria-label="Más secciones">
          {MAS.map((m) => (
            <Link key={m.a} to={m.a} onClick={() => setMas(false)} className="flex min-h-[3rem] items-center justify-between text-base">
              {m.nombre} <ChevronRight size={18} className="text-suave" />
            </Link>
          ))}
        </nav>
      </Hoja>
    </nav>
  )
}

function Aviso() {
  const aviso = useStore((s) => s.aviso)
  if (!aviso) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8">
      <div
        role="status"
        className={`rounded-xl px-4 py-3 text-base font-normal text-white ${
          aviso.tipo === 'error' ? 'bg-negativo' : 'bg-tinta'
        }`}
      >
        {aviso.texto}
      </div>
    </div>
  )
}

export default function Marco() {
  const { pathname } = useLocation()
  // La pantalla de carga ocupa todo en el celular, sin barra inferior.
  const pantallaCompleta = pathname.startsWith('/nuevo') || pathname.startsWith('/movimiento/')
  return (
    <div className="min-h-screen">
      <BarraLateral />
      <main className={`md:pl-60 ${pantallaCompleta ? '' : 'pb-barra'} md:pb-10`}>
        {/* En pantallas anchas el contenido no se estira: un renglón largo separa el dato de su monto. */}
        <div className="max-w-[1180px]"><Outlet /></div>
      </main>
      {!pantallaCompleta && <BarraInferior />}
      <Aviso />
    </div>
  )
}

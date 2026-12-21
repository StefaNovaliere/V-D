import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './store/useStore.js'
import { recargarSiHayVersionNueva } from './lib/actualizacion.js'
import Marco from './components/Marco.jsx'
import { Cargando } from './components/ui.jsx'
import Resumen from './pages/Resumen.jsx'
import Area from './pages/Area.jsx'
import Movimientos from './pages/Movimientos.jsx'
import NuevoMovimiento from './pages/NuevoMovimiento.jsx'
import Sueldos from './pages/Sueldos.jsx'
import Vencimientos from './pages/Vencimientos.jsx'
import Deducibles from './pages/Deducibles.jsx'
import Monotributo from './pages/Monotributo.jsx'
import Ajustes from './pages/Ajustes.jsx'
import Anual from './pages/Anual.jsx'
import PorCobrar from './pages/PorCobrar.jsx'
import Entrar from './pages/Entrar.jsx'
import ElegirPerfil from './pages/ElegirPerfil.jsx'
import ElegirContrasena from './pages/ElegirContrasena.jsx'
import Cuentas from './pages/Cuentas.jsx'
import Cuenta from './pages/Cuenta.jsx'
import Cheques from './pages/Cheques.jsx'
import Categorias from './pages/Categorias.jsx'
import PrimerosPasos from './pages/PrimerosPasos.jsx'
import { FUNCIONES } from './lib/funciones.js'

function Pantalla({ titulo, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-semibold">{titulo}</h1>
        <div className="mt-2 text-suave">{children}</div>
      </div>
    </div>
  )
}

export default function App() {
  const estado = useStore((s) => s.estado)
  const error = useStore((s) => s.error)
  const iniciar = useStore((s) => s.iniciar)
  const salir = useStore((s) => s.salir)

  useEffect(() => {
    iniciar()
  }, [iniciar])

  // Si la sesión se cierra o vence, volver a la pantalla de entrada.
  const escucharSesion = useStore((s) => s.escucharSesion)
  useEffect(() => escucharSesion(), [escucharSesion])

  // Si llegó una versión nueva mientras cargaban algo, se recarga al salir de ahí.
  const { pathname } = useLocation()
  useEffect(() => recargarSiHayVersionNueva(), [pathname])

  if (estado === 'cargando') return <Cargando />
  if (estado === 'error') {
    return (
      <Pantalla titulo="No se pudo abrir la app">
        <p>{error}</p>
        <button type="button" className="boton-primario mt-5" onClick={() => location.reload()}>Probar de nuevo</button>
      </Pantalla>
    )
  }

  if (estado === 'sin_sesion') return <Entrar />
  if (estado === 'elegir_contrasena') return <ElegirContrasena />
  if (estado === 'elegir_perfil') return <ElegirPerfil />
  if (estado === 'sin_hogar') {
    return (
      <Pantalla titulo="Tu cuenta todavía no está en un hogar">
        <p>Pedile a quien administra la app que te sume al hogar de la familia.</p>
        <button type="button" className="boton-secundario mt-5" onClick={salir}>Salir</button>
      </Pantalla>
    )
  }

  return (
    <Routes>
      <Route element={<Marco />}>
        <Route index element={<Resumen />} />
        <Route path="area/:area" element={<Area />} />
        <Route path="movimientos" element={<Movimientos />} />
        <Route path="nuevo" element={<NuevoMovimiento />} />
        <Route path="movimiento/:id" element={<NuevoMovimiento />} />
        <Route path="sueldos" element={<Sueldos />} />
        <Route path="vencimientos" element={<Vencimientos />} />
        <Route path="cuentas" element={<Cuentas />} />
        <Route path="cuenta/:id" element={<Cuenta />} />
        <Route path="cheques" element={<Cheques />} />
        <Route path="categorias" element={<Categorias />} />
        <Route path="primeros-pasos" element={<PrimerosPasos />} />
        <Route path="ajustes" element={<Ajustes />} />
        {/* Lo que no pidieron queda apagado en src/lib/funciones.js */}
        {FUNCIONES.deducibles && <Route path="deducibles" element={<Deducibles />} />}
        {FUNCIONES.monotributo && <Route path="monotributo" element={<Monotributo />} />}
        {FUNCIONES.resumenAnual && <Route path="anual" element={<Anual />} />}
        {FUNCIONES.porCobrar && <Route path="por-cobrar" element={<PorCobrar />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

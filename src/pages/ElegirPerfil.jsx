import { useStore } from '../store/useStore.js'

/**
 * Cuando varias personas entran con la misma cuenta: después de la
 * contraseña, cada una dice quién es. Lo que cargue queda a su nombre. Se
 * pregunta al entrar y no de nuevo hasta cerrar sesión; se cambia desde Ajustes.
 */
export default function ElegirPerfil() {
  const usuario = useStore((s) => s.usuario)
  const perfiles = useStore((s) => s.perfiles).filter((p) => p.user_id === usuario?.id)
  const elegirPerfil = useStore((s) => s.elegirPerfil)
  const salir = useStore((s) => s.salir)
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-lg" />
          <span className="text-titulo font-semibold">Cuentas de la familia</span>
        </div>
        <div className="panel space-y-3 p-4">
          <h1 className="text-titulo font-semibold">¿Quién sos?</h1>
          <p className="text-chico text-suave">Lo que cargues queda anotado a tu nombre. No se vuelve a preguntar hasta que cierren sesión.</p>
          <div className="grid gap-1.5">
            {perfiles.map((p) => (
              <button key={p.id} type="button" className="chip sin-elegir min-h-[3.25rem] justify-start px-4 text-left" onClick={() => elegirPerfil(p.id)}>
                {p.nombre}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="boton-fantasma mt-2" onClick={salir}>Cerrar sesión</button>
      </div>
    </div>
  )
}

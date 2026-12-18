import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { Marco, ErrorEntrada } from './Entrar.jsx'

const MINIMO = 8

/**
 * Al abrir el link de la invitación (o de "olvidé la contraseña") la sesión
 * ya está abierta: acá eligen su contraseña. Nadie más la conoce, tampoco
 * quien administra la app.
 */
export default function ElegirContrasena() {
  const tipo = useStore((s) => s.tipoEnlace)
  const elegir = useStore((s) => s.elegirContrasena)
  const salir = useStore((s) => s.salir)
  const [contrasena, setContrasena] = useState('')
  const [repetida, setRepetida] = useState('')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const nueva = tipo === 'invite'

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (contrasena.length < MINIMO) return setError(`Tiene que tener al menos ${MINIMO} letras o números.`)
    if (contrasena !== repetida) return setError('Las dos no coinciden. Escribila de nuevo.')
    setGuardando(true)
    try {
      await elegir(contrasena)
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
    return null
  }

  return (
    <Marco pie="Con esta contraseña y el mail de la cuenta van a entrar de ahora en más.">
      <form onSubmit={guardar} className="tarjeta space-y-4 p-6">
        <div>
          <h2 className="text-titulo font-semibold">{nueva ? 'Elegí tu contraseña' : 'Elegí una contraseña nueva'}</h2>
          <p className="mt-1 text-base text-suave">
            {nueva ? 'Es la primera vez que entran. ' : ''}Que sea fácil de recordar para ustedes y difícil de adivinar para otros.
          </p>
        </div>
        <div>
          <label className="block">
            <span className="rotulo mb-2 block">Contraseña</span>
            <input className="campo" type="password" autoComplete="new-password" autoFocus aria-describedby="ayuda-contrasena" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
          </label>
          <p id="ayuda-contrasena" className="mt-1 text-chico text-suave">Al menos {MINIMO} letras o números.</p>
        </div>
        <label className="block">
          <span className="rotulo mb-2 block">Repetila</span>
          <input className="campo" type="password" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
        </label>
        <ErrorEntrada>{error}</ErrorEntrada>
        <button type="submit" className="boton-primario w-full py-3.5 text-base" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar y entrar'}
        </button>
        <button type="button" className="boton-fantasma w-full" onClick={salir}>Cancelar</button>
      </form>
    </Marco>
  )
}

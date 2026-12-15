import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { PERFILES } from '../lib/perfiles.js'

const ULTIMO = 'cuentas-familia-ultimo-perfil'

function Marco({ children, pie }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
          <h1 className="text-[22px] font-semibold leading-tight">Cuentas de la familia</h1>
        </div>
        {children}
        <p className="mt-4 text-center text-[14px] text-suave">{pie}</p>
      </div>
    </div>
  )
}

function ErrorEntrada({ children }) {
  return children ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[15px] text-negativo">{children}</p> : null
}

/** Una contraseña y después elegir quién sos. */
function EntrarPorPerfil() {
  const entrar = useStore((s) => s.entrar)
  const [contrasena, setContrasena] = useState('')
  const [paso, setPaso] = useState('contrasena')
  const [error, setError] = useState(null)
  const [entrando, setEntrando] = useState(null) // email del perfil que está entrando
  const ultimo = localStorage.getItem(ULTIMO)

  function seguir(e) {
    e.preventDefault()
    if (!contrasena) return setError('Escribí la contraseña.')
    setError(null)
    return setPaso('quien')
  }

  async function elegir(perfil) {
    setError(null)
    setEntrando(perfil.email)
    try {
      await entrar(perfil.email, contrasena)
      localStorage.setItem(ULTIMO, perfil.email)
    } catch (err) {
      setEntrando(null)
      // Con la contraseña mal no tiene sentido seguir eligiendo: se vuelve a pedirla.
      if (/contraseña|credenciales|invalid/i.test(err.message)) {
        setContrasena('')
        setPaso('contrasena')
        setError('La contraseña no es correcta.')
      } else {
        setError(err.message)
      }
    }
  }

  if (paso === 'quien') {
    return (
      <Marco pie="Lo que cargues queda anotado a tu nombre.">
        <div className="tarjeta space-y-4 p-6">
          <div className="flex items-center gap-2">
            <button type="button" className="-ml-1.5 rounded-lg p-1.5 text-suave hover:bg-fondo" aria-label="Volver" onClick={() => { setPaso('contrasena'); setError(null) }}>
              <ArrowLeft size={20} />
            </button>
            <h2 className="text-[18px] font-semibold">¿Quién sos?</h2>
          </div>
          <div className="space-y-2.5">
            {PERFILES.map((p) => (
              <button
                key={p.email}
                type="button"
                disabled={Boolean(entrando)}
                onClick={() => elegir(p)}
                className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-colors disabled:opacity-60 ${
                  p.email === ultimo ? 'border-acento bg-acento-claro' : 'border-borde hover:bg-fondo'
                }`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-acento text-[18px] font-semibold text-white">
                  {p.nombre.charAt(0).toUpperCase()}
                </span>
                <span className="text-[18px] font-medium">{entrando === p.email ? 'Entrando…' : p.nombre}</span>
              </button>
            ))}
          </div>
          <ErrorEntrada>{error}</ErrorEntrada>
        </div>
      </Marco>
    )
  }

  return (
    <Marco pie="Si se olvidaron la contraseña, pídansela a quien administra la app.">
      <form onSubmit={seguir} className="tarjeta space-y-4 p-6">
        <label className="block">
          <span className="rotulo mb-2 block">Contraseña</span>
          <input
            className="campo"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </label>
        <ErrorEntrada>{error}</ErrorEntrada>
        <button type="submit" className="boton-primario w-full py-3.5 text-[17px]">Entrar</button>
      </form>
    </Marco>
  )
}

function EntrarConEmail() {
  const entrar = useStore((s) => s.entrar)
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState(null)
  const [entrando, setEntrando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !contrasena) return setError('Completá el email y la contraseña.')
    setEntrando(true)
    try {
      await entrar(email.trim(), contrasena)
    } catch (err) {
      setError(err.message)
      setEntrando(false)
    }
    return null
  }

  return (
    <Marco pie="Si te olvidaste la contraseña, pedile a quien administra la app que te la cambie.">
      <form onSubmit={enviar} className="tarjeta space-y-4 p-6">
        <label className="block">
          <span className="rotulo mb-2 block">Email</span>
          <input className="campo" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="rotulo mb-2 block">Contraseña</span>
          <input className="campo" type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
        </label>
        <ErrorEntrada>{error}</ErrorEntrada>
        <button type="submit" className="boton-primario w-full py-3.5 text-[17px]" disabled={entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </Marco>
  )
}

export default function Entrar() {
  return PERFILES.length ? <EntrarPorPerfil /> : <EntrarConEmail />
}

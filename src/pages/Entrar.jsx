import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { PERFILES } from '../lib/perfiles.js'

const ULTIMO = 'cuentas-familia-ultimo-perfil'

export function Marco({ children, pie }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
          <h1 className="text-titulo font-semibold leading-tight">Cuentas de la familia</h1>
        </div>
        {children}
        {pie && <p className="mt-4 text-center text-chico text-suave">{pie}</p>}
      </div>
    </div>
  )
}

export function ErrorEntrada({ children }) {
  return children ? <p role="alert" className="rounded-xl px-4 py-3 text-base text-negativo">{children}</p> : null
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
            <h2 className="text-titulo font-semibold">¿Quién sos?</h2>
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
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-acento text-titulo font-semibold text-white">
                  {p.nombre.charAt(0).toUpperCase()}
                </span>
                <span className="text-titulo font-normal">{entrando === p.email ? 'Entrando…' : p.nombre}</span>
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
        <button type="submit" className="boton-primario w-full py-3.5 text-base">Entrar</button>
      </form>
    </Marco>
  )
}

function EntrarConEmail() {
  const entrar = useStore((s) => s.entrar)
  const errorEnlace = useStore((s) => s.errorEnlace)
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState(null)
  const [entrando, setEntrando] = useState(false)
  const [olvido, setOlvido] = useState(false)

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

  if (olvido) return <RecuperarContrasena emailInicial={email} onVolver={() => setOlvido(false)} />

  return (
    <Marco>
      <form onSubmit={enviar} className="tarjeta space-y-4 p-6">
        <ErrorEntrada>{errorEnlace}</ErrorEntrada>
        <label className="block">
          <span className="rotulo mb-2 block">Email</span>
          <input className="campo" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="rotulo mb-2 block">Contraseña</span>
          <input className="campo" type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
        </label>
        <ErrorEntrada>{error}</ErrorEntrada>
        <button type="submit" className="boton-primario w-full py-3.5 text-base" disabled={entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
        <button type="button" className="boton-fantasma w-full" onClick={() => { setOlvido(true); setError(null) }}>
          ¿Te olvidaste la contraseña?
        </button>
      </form>
    </Marco>
  )
}

/**
 * Manda el mail para elegir una contraseña nueva. Siempre dice lo mismo, haya
 * o no una cuenta con ese mail: así nadie puede averiguar quién la usa.
 */
function RecuperarContrasena({ emailInicial, onVolver }) {
  const recuperar = useStore((s) => s.recuperarContrasena)
  const [email, setEmail] = useState(emailInicial)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Escribí el email de la cuenta.')
    setEnviando(true)
    try {
      await recuperar(email.trim())
      setEnviado(true)
    } catch (err) {
      setError(err.message)
    }
    setEnviando(false)
    return null
  }

  return (
    <Marco>
      <div className="tarjeta space-y-4 p-6">
        <div className="flex items-center gap-2">
          <button type="button" className="-ml-1.5 rounded-lg p-1.5 text-suave hover:bg-fondo" aria-label="Volver" onClick={onVolver}>
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-titulo font-semibold">Elegir otra contraseña</h2>
        </div>
        {enviado ? (
          <>
            <p className="text-base">
              Si <strong>{email.trim()}</strong> es el mail de la cuenta, en unos minutos les llega un mail con un link para
              elegir una contraseña nueva. Ábranlo en este celular.
            </p>
            <p className="text-chico text-suave">Si no aparece, revisen la carpeta de spam.</p>
            <button type="button" className="boton-secundario w-full" onClick={onVolver}>Volver a entrar</button>
          </>
        ) : (
          <form onSubmit={enviar} className="space-y-4">
            <p className="text-base text-suave">Escribí el mail de la cuenta y te mandamos un link para elegir una contraseña nueva.</p>
            <label className="block">
              <span className="rotulo mb-2 block">Email</span>
              <input className="campo" type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <ErrorEntrada>{error}</ErrorEntrada>
            <button type="submit" className="boton-primario w-full py-3.5 text-base" disabled={enviando}>
              {enviando ? 'Mandando…' : 'Mandarme el link'}
            </button>
          </form>
        )}
      </div>
    </Marco>
  )
}

export default function Entrar() {
  return PERFILES.length ? <EntrarPorPerfil /> : <EntrarConEmail />
}

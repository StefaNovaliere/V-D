import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, LogOut, Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { Interruptor, Rotulo, Tarjeta } from '../components/ui.jsx'
import { BotonCarpetaContador } from '../components/CarpetaContador.jsx'
import { CampoMonto } from '../components/Pagos.jsx'
import { FUNCIONES } from '../lib/funciones.js'
import { PERFILES } from '../lib/perfiles.js'
import { leerMonto, montoAEntrada } from '../lib/formato.js'
import { avisoDePrueba, estadoSoporte, suscripcionActual } from '../lib/avisos.js'
import { usaCamiones } from '../lib/areas.js'

function Seccion({ id, titulo, children }) {
  return (
    <Tarjeta id={id} className="scroll-mt-20 px-5 py-5 md:px-6">
      <h2 className="mb-3 text-titulo font-semibold">{titulo}</h2>
      {children}
    </Tarjeta>
  )
}

function MisCargas() {
  const misCargas = useStore((s) => s.misCargas)
  const conectar = useStore((s) => s.conectarMisCargas)
  const sincronizar = useStore((s) => s.sincronizarMisCargas)
  const sincronizando = useStore((s) => s.sincronizando)
  const avisar = useStore((s) => s.avisar)
  const [editando, setEditando] = useState(false)
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [error, setError] = useState(null)

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (!/^https:\/\//.test(url.trim())) return setError('La dirección tiene que empezar con https://')
    if (!token.trim()) return setError('Pegá el código de conexión que te dio Mis Cargas.')
    try {
      await conectar(url.trim(), token.trim())
      setEditando(false)
      setToken('')
      avisar('Mis Cargas conectada')
      sincronizar({ meses: 6 })
    } catch (err) {
      setError(err.message)
    }
  }

  async function desconectar() {
    try {
      await conectar('', '')
      avisar('Mis Cargas desconectada')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Seccion id="mis-cargas" titulo="Mis Cargas">
      <p className="text-base text-suave">
        Trae lo de los camiones (fletes y gastos), así no hay que cargarlo a mano. Se actualiza sola al abrir la app
        (si pasaron más de 3 horas desde la última vez), y también con el botón de abajo. Para conectarla: en Mis Cargas, entrá a Ajustes →
        "Token para la app familiar", generá el código de conexión y pegalo acá.
      </p>
      {misCargas?.conectado && !editando ? (
        <div className="mt-4 space-y-3">
          <div className="border-l border-control pl-3 text-base text-suave">
            <div className="font-normal text-positivo">Conectada</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="boton-primario" onClick={() => sincronizar({ meses: 6 })} disabled={sincronizando}>
              {sincronizando ? 'Actualizando…' : 'Actualizar últimos 6 meses'}
            </button>
            <button type="button" className="boton-secundario" onClick={() => { setUrl(misCargas.url ?? ''); setEditando(true) }}>Cambiar el código</button>
            <button type="button" className="boton-peligro" onClick={desconectar}>Desconectar</button>
          </div>
        </div>
      ) : (
        <form onSubmit={guardar} className="mt-4 space-y-3">
          <input className="campo" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co/functions/v1/ingreso-mensual" />
          <input className="campo" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Código de conexión" autoComplete="off" />
          {error && <p role="alert" className="text-base text-negativo">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="boton-primario">Conectar</button>
            {editando && <button type="button" className="boton-secundario" onClick={() => setEditando(false)}>Cancelar</button>}
          </div>
          <p className="text-chico text-suave">El código se guarda en el servidor y no se vuelve a mostrar.</p>
        </form>
      )}
    </Seccion>
  )
}

function Avisos() {
  const configuracion = useStore((s) => s.configuracion)
  const guardarConfiguracion = useStore((s) => s.guardarConfiguracion)
  const avisar = useStore((s) => s.avisar)
  const demo = useStore((s) => s.demo)
  const activarAvisos = useStore((s) => s.activarAvisos)
  const desactivarAvisos = useStore((s) => s.desactivarAvisos)
  const [activos, setActivos] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const soporte = estadoSoporte(demo)

  useEffect(() => {
    let vigente = true
    suscripcionActual(demo).then((s) => vigente && setActivos(Boolean(s))).catch(() => vigente && setActivos(false))
    return () => { vigente = false }
  }, [demo])

  async function cambiar(valor) {
    setOcupado(true)
    try {
      if (valor) await activarAvisos()
      else await desactivarAvisos()
      setActivos(valor)
      avisar(valor ? 'Avisos activados en este dispositivo' : 'Avisos desactivados')
    } catch (e) {
      avisar(e.message, 'error')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Seccion id="avisos" titulo="Avisos al celular">
      <p className="text-base text-suave">
        A la mañana avisa lo que vence en los próximos días (gastos fijos, resúmenes de tarjeta y cheques) y lo que se cargó solo. Se activa en cada celular o computadora.
      </p>
      {soporte.ok ? (
        <div className="mt-4 space-y-3">
          <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
            <span className="text-base">Avisos en este dispositivo</span>
            <Interruptor activo={Boolean(activos)} onCambio={(v) => !ocupado && cambiar(v)} etiqueta="Avisos en este dispositivo" />
          </div>
          {activos && (
            <button type="button" className="boton-fantasma px-2 py-1 text-chico" onClick={() => avisoDePrueba().catch((e) => avisar(e.message, 'error'))}>
              Ver cómo se ve un aviso
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 border-l border-control pl-3 text-chico text-suave">{soporte.motivo}</p>
      )}
      <label className="mt-4 flex items-center justify-between gap-3 text-base">
        <span>Avisar con anticipación de</span>
        <select
          className="campo w-auto py-2"
          value={configuracion?.aviso_dias ?? 2}
          onChange={(e) => guardarConfiguracion({ aviso_dias: Number(e.target.value) }).catch((err) => avisar(err.message, 'error'))}
        >
          {[0, 1, 2, 3, 5, 7].map((d) => <option key={d} value={d}>{d === 0 ? 'solo el mismo día' : `${d} ${d === 1 ? 'día' : 'días'}`}</option>)}
        </select>
      </label>
    </Seccion>
  )
}

function Conceptos() {
  const conceptos = useStore((s) => s.conceptos)
  const guardarConcepto = useStore((s) => s.guardarConcepto)
  const avisar = useStore((s) => s.avisar)
  const [nuevo, setNuevo] = useState('')
  const [editandoId, setEditandoId] = useState(null)
  const [texto, setTexto] = useState('')

  const fallo = (err) => avisar(err.message, 'error')

  async function agregar(e) {
    e.preventDefault()
    if (!nuevo.trim()) return
    await guardarConcepto({ nombre: nuevo, orden: conceptos.length + 1 }).catch(fallo)
    setNuevo('')
  }

  async function renombrar(c) {
    if (texto.trim() && texto.trim() !== c.nombre) await guardarConcepto({ ...c, nombre: texto }, c.id).catch(fallo)
    setEditandoId(null)
  }

  return (
    <Seccion id="deducibles" titulo="Conceptos deducibles de Ganancias">
      <p className="text-base text-suave">
        Son los que aparecen al marcar un gasto como deducible. Vienen algunos de ejemplo: ajustalos con lo que diga el contador.
      </p>
      <ul className="mt-3 divide-y divide-borde">
        {conceptos.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2.5">
            {editandoId === c.id ? (
              <input
                className="campo flex-1 py-2"
                value={texto}
                autoFocus
                onChange={(e) => setTexto(e.target.value)}
                onBlur={() => renombrar(c)}
                onKeyDown={(e) => e.key === 'Enter' && renombrar(c)}
              />
            ) : (
              <button type="button" className={`flex-1 text-left text-base ${c.activo ? '' : 'text-suave line-through'}`} onClick={() => { setEditandoId(c.id); setTexto(c.nombre) }}>
                {c.nombre}
              </button>
            )}
            <Interruptor activo={c.activo} onCambio={(v) => guardarConcepto({ ...c, activo: v }, c.id).catch(fallo)} etiqueta={`Usar ${c.nombre}`} />
          </li>
        ))}
      </ul>
      <form onSubmit={agregar} className="mt-3 flex gap-2">
        <input className="campo flex-1" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nuevo concepto" />
        <button type="submit" className="boton-secundario" aria-label="Agregar concepto"><Plus size={18} /></button>
      </form>
    </Seccion>
  )
}

function Dolares() {
  const configuracion = useStore((s) => s.configuracion)
  const guardarConfiguracion = useStore((s) => s.guardarConfiguracion)
  const avisar = useStore((s) => s.avisar)
  const [cotizacion, setCotizacion] = useState(configuracion?.cotizacion_usd ? montoAEntrada(configuracion.cotizacion_usd) : '')
  const guardar = (cambios, aviso) => guardarConfiguracion(cambios).then(() => aviso && avisar(aviso)).catch((e) => avisar(e.message, 'error'))
  return (
    <Seccion id="dolares" titulo="Pesos y dólares">
      <div className="flex items-center justify-between gap-3">
        <span className="text-base">Cargamos cosas en dólares</span>
        <Interruptor activo={Boolean(configuracion?.usa_dolares)} onCambio={(v) => guardar({ usa_dolares: v })} etiqueta="Cargamos cosas en dólares" />
      </div>
      {configuracion?.usa_dolares && (
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => { e.preventDefault(); const n = leerMonto(cotizacion); if (n) guardar({ cotizacion_usd: n }, 'Cotización guardada') }}
        >
          <div className="flex-1"><CampoMonto valor={cotizacion} onCambio={setCotizacion} etiqueta="Cotización que aparece escrita" /></div>
          <button type="submit" className="boton-secundario py-3">Guardar</button>
        </form>
      )}
      <p className="mt-3 text-chico text-suave">
        Cada gasto o ingreso en dólares se convierte a pesos con la cotización que pongan en ese momento, y el saldo de
        las cuentas en dólares se lleva aparte, en dólares.
      </p>
    </Seccion>
  )
}

const ENLACES = [
  ['/primeros-pasos', 'Primeros pasos'],
  ['/cuentas', 'Cuentas y tarjetas'],
  ['/cheques', 'Cheques'],
  ['/categorias', 'Categorías'],
  ['/sueldos', 'Sueldos'],
  FUNCIONES.porCobrar && ['/por-cobrar', 'Plata por cobrar'],
  FUNCIONES.resumenAnual && ['/anual', 'Resumen anual'],
  FUNCIONES.deducibles && ['/deducibles', 'Deducibles de Ganancias'],
  FUNCIONES.monotributo && ['/monotributo', 'Control del monotributo'],
].filter(Boolean)

/**
 * Para cuando esta cuenta la usan varias personas: se anotan sus nombres y,
 * al entrar, cada una elige quién es.
 */
function QuienesUsan() {
  const usuario = useStore((s) => s.usuario)
  const perfiles = useStore((s) => s.perfiles).filter((p) => p.user_id === usuario?.id)
  const activoId = useStore((s) => s.perfilActivoId)
  const agregarPerfil = useStore((s) => s.agregarPerfil)
  const borrarPerfil = useStore((s) => s.borrarPerfil)
  const cambiarDePersona = useStore((s) => s.cambiarDePersona)
  const avisar = useStore((s) => s.avisar)
  const [nombre, setNombre] = useState('')
  const [aBorrar, setABorrar] = useState(null)

  async function agregar(e) {
    e.preventDefault()
    if (!nombre.trim()) return
    try {
      await agregarPerfil(nombre)
      setNombre('')
    } catch (err) {
      avisar(/perfiles/.test(err.message) ? 'Falta correr 09_perfiles.sql en la base.' : err.message, 'error')
    }
  }

  return (
    <Seccion id="personas" titulo="Quiénes usan esta cuenta">
      <p className="text-base text-suave">
        Si con este mismo usuario entran varias personas, anoten acá el nombre de cada una. Al entrar, cada una elige
        quién es y lo que carga queda a su nombre.
      </p>
      {perfiles.length > 0 && (
        <ul className="mt-2 divide-y divide-borde">
          {perfiles.map((p) => (
            <li key={p.id} className="flex min-h-[2.75rem] items-center justify-between gap-3">
              <span className="min-w-0 break-words">{p.nombre}{p.id === activoId && <span className="text-suave"> (vos, en este dispositivo)</span>}</span>
              {aBorrar === p.id ? (
                <span className="flex shrink-0 gap-4">
                  <button type="button" className="boton-fantasma" onClick={() => setABorrar(null)}>No</button>
                  <button type="button" className="boton-peligro" onClick={() => borrarPerfil(p.id).then(() => setABorrar(null)).catch((e) => avisar(e.message, 'error'))}>Sí, quitar</button>
                </span>
              ) : <button type="button" className="boton-peligro shrink-0" onClick={() => setABorrar(p.id)}>Quitar</button>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="mt-2 flex gap-2">
        <input className="campo min-w-0 flex-1" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre, por ejemplo Ana" maxLength={40} aria-label="Nombre de la persona" />
        <button type="submit" className="boton-secundario shrink-0">Agregar</button>
      </form>
      {perfiles.length > 1 && <button type="button" className="boton-fantasma" onClick={cambiarDePersona}>Cambiar de persona en este dispositivo</button>}
      {perfiles.length === 1 && <p className="mt-1 text-chico text-suave">Agreguen al menos dos nombres para que pregunte quién entra.</p>}
    </Seccion>
  )
}

export default function Ajustes() {
  const miembros = useStore((s) => s.miembros)
  const usuario = useStore((s) => s.usuario)
  const hogar = useStore((s) => s.hogar)
  const demo = useStore((s) => s.demo)
  const salir = useStore((s) => s.salir)
  const { hash } = useLocation()
  const reiniciarDemo = useStore((s) => s.reiniciarDemo)

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  const fila = ([to, nombre]) => (
    <li key={to}>
      <Link to={to} className="flex items-center justify-between py-3.5 text-base">
        {nombre} <ChevronRight size={18} className="text-suave" />
      </Link>
    </li>
  )

  return (
    <>
      <Encabezado titulo="Ajustes" conMes={false} />
      <div className="grid grid-cols-1 gap-4 px-3 py-3 md:grid-cols-2 md:gap-6 md:px-10 md:py-0">
        <div className="space-y-4 md:space-y-6">
          <Tarjeta className="px-5">
            <ul className="divide-y divide-borde">
              {ENLACES.map(fila)}
            </ul>
          </Tarjeta>
          {FUNCIONES.carpetaContador && (
            <Seccion titulo="Carpeta para el contador">
              <p className="mb-3 text-base text-suave">
                Un Excel del mes elegido con una hoja por área y un resumen, listo para mandarle.
              </p>
              <BotonCarpetaContador />
            </Seccion>
          )}
          <Dolares />
          {usaCamiones() && <MisCargas />}
        </div>
        <div className="space-y-4 md:space-y-6">
          <Avisos />
          <Seccion titulo={hogar?.nombre ?? 'Hogar'}>
            <Rotulo className="mb-1">Ven y cargan los mismos datos</Rotulo>
            <ul className="divide-y divide-borde">
              {miembros.map((m) => (
                <li key={m.user_id} className="flex items-baseline justify-between gap-3 py-2.5 text-base">
                  <span className="min-w-0 break-words">{m.nombre}</span>
                  {m.user_id === usuario?.id && <span className="shrink-0 text-suave">Vos</span>}
                </li>
              ))}
            </ul>
            {demo ? (
              <div className="mt-4 border-l border-control pl-3 text-chico text-suave">
                Modo demostración: los datos son de ejemplo y quedan solo en este navegador.
                <button type="button" className="mt-2 block font-semibold text-acento" onClick={() => reiniciarDemo()}>
                  Volver a los datos de ejemplo
                </button>
                <button type="button" className="mt-2 block font-semibold text-acento" onClick={() => reiniciarDemo({ vacia: true })}>
                  Empezar de cero, como el primer día
                </button>
              </div>
            ) : (
              <button type="button" className="boton-secundario mt-4" onClick={salir}><LogOut size={18} /> {PERFILES.length ? 'Salir o cambiar de persona' : 'Cerrar sesión'}</button>
            )}
          </Seccion>
          <QuienesUsan />
          {FUNCIONES.deducibles && <Conceptos />}
        </div>
      </div>
    </>
  )
}

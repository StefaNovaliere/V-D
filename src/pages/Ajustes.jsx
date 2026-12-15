import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, LogOut, Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { db } from '../lib/db/index.js'
import Encabezado from '../components/Encabezado.jsx'
import { Interruptor, Rotulo, Tarjeta } from '../components/ui.jsx'
import { BotonCarpetaContador } from '../components/CarpetaContador.jsx'
import { CampoMonto } from '../components/Pagos.jsx'
import { FUNCIONES } from '../lib/funciones.js'
import { PERFILES } from '../lib/perfiles.js'
import { leerMonto, montoAEntrada } from '../lib/formato.js'
import { activarAvisos, avisoDePrueba, desactivarAvisos, estadoSoporte, suscripcionActual } from '../lib/avisos.js'

function Seccion({ id, titulo, children }) {
  return (
    <Tarjeta id={id} className="scroll-mt-20 px-5 py-5 md:px-6">
      <h2 className="mb-3 text-[18px] font-semibold">{titulo}</h2>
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
    if (!token.trim()) return setError('Pegá el token que te dio Mis Cargas.')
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
      <p className="text-[15px] text-suave">
        Trae solo el ingreso limpio de cada camión por mes, así no hay que cargarlo a mano. En Mis Cargas, entrá a
        Configuración → "Token para la app familiar", generá uno y pegalo acá.
      </p>
      {misCargas?.conectado && !editando ? (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl bg-fondo px-4 py-3 text-[15px]">
            <div className="font-medium text-positivo">Conectada</div>
            <div className="truncate text-suave">{misCargas.url}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="boton-primario" onClick={() => sincronizar({ meses: 6 })} disabled={sincronizando}>
              {sincronizando ? 'Actualizando…' : 'Actualizar últimos 6 meses'}
            </button>
            <button type="button" className="boton-secundario" onClick={() => { setUrl(misCargas.url ?? ''); setEditando(true) }}>Cambiar token</button>
            <button type="button" className="boton-peligro" onClick={desconectar}>Desconectar</button>
          </div>
        </div>
      ) : (
        <form onSubmit={guardar} className="mt-4 space-y-3">
          <input className="campo" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co/functions/v1/ingreso-mensual" />
          <input className="campo" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token" autoComplete="off" />
          {error && <p role="alert" className="text-[15px] text-negativo">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="boton-primario">Conectar</button>
            {editando && <button type="button" className="boton-secundario" onClick={() => setEditando(false)}>Cancelar</button>}
          </div>
          <p className="text-[13px] text-suave">El token se guarda en el servidor y no se vuelve a mostrar.</p>
        </form>
      )}
    </Seccion>
  )
}

function Avisos() {
  const configuracion = useStore((s) => s.configuracion)
  const guardarConfiguracion = useStore((s) => s.guardarConfiguracion)
  const avisar = useStore((s) => s.avisar)
  const [activos, setActivos] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const soporte = estadoSoporte()

  useEffect(() => {
    let vigente = true
    suscripcionActual().then((s) => vigente && setActivos(Boolean(s))).catch(() => vigente && setActivos(false))
    return () => { vigente = false }
  }, [])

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
      <p className="text-[15px] text-suave">
        A la mañana avisa lo que vence en los próximos días (gastos fijos, resúmenes de tarjeta y cheques) y lo que se cargó solo. Se activa en cada celular o computadora.
      </p>
      {soporte.ok ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-borde px-3.5 py-3">
            <span className="text-[15px]">Avisos en este dispositivo</span>
            <Interruptor activo={Boolean(activos)} onCambio={(v) => !ocupado && cambiar(v)} etiqueta="Avisos en este dispositivo" />
          </div>
          {activos && (
            <button type="button" className="boton-fantasma px-2 py-1 text-[14px]" onClick={() => avisoDePrueba().catch((e) => avisar(e.message, 'error'))}>
              Ver cómo se ve un aviso
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-fondo px-4 py-3 text-[14px] text-suave">{soporte.motivo}</p>
      )}
      <label className="mt-4 flex items-center justify-between gap-3 text-[15px]">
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
      <p className="text-[15px] text-suave">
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
              <button type="button" className={`flex-1 text-left text-[15px] ${c.activo ? '' : 'text-suave line-through'}`} onClick={() => { setEditandoId(c.id); setTexto(c.nombre) }}>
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
        <span className="text-[15px]">Cargamos cosas en dólares</span>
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
      <p className="mt-3 text-[13px] text-suave">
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
const ENLACES_AREAS = [['/area/casa', 'Casa'], ['/area/estudio', 'Estudio'], ['/area/camiones', 'Camiones']]

export default function Ajustes() {
  const miembros = useStore((s) => s.miembros)
  const usuario = useStore((s) => s.usuario)
  const hogar = useStore((s) => s.hogar)
  const demo = useStore((s) => s.demo)
  const salir = useStore((s) => s.salir)
  const { hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  const fila = ([to, nombre]) => (
    <li key={to}>
      <Link to={to} className="flex items-center justify-between py-3.5 text-[16px]">
        {nombre} <ChevronRight size={18} className="text-suave" />
      </Link>
    </li>
  )

  return (
    <>
      <Encabezado titulo="Ajustes" conMes={false} />
      <div className="grid grid-cols-1 gap-4 px-4 py-4 md:grid-cols-2 md:gap-6 md:px-10 md:py-0">
        <div className="space-y-4 md:space-y-6">
          <Tarjeta className="px-5">
            <ul className="divide-y divide-borde">
              {ENLACES.map(fila)}
              <span className="contents md:hidden">{ENLACES_AREAS.map(fila)}</span>
            </ul>
          </Tarjeta>
          {FUNCIONES.carpetaContador && (
            <Seccion titulo="Carpeta para el contador">
              <p className="mb-3 text-[15px] text-suave">
                Un Excel del mes elegido con una hoja por área y un resumen, listo para mandarle.
              </p>
              <BotonCarpetaContador />
            </Seccion>
          )}
          <Dolares />
          <MisCargas />
        </div>
        <div className="space-y-4 md:space-y-6">
          <Avisos />
          <Seccion titulo={hogar?.nombre ?? 'Hogar'}>
            <Rotulo className="mb-1">Ven y cargan los mismos datos</Rotulo>
            <ul className="divide-y divide-borde">
              {miembros.map((m) => (
                <li key={m.user_id} className="flex justify-between py-2.5 text-[15px]">
                  <span>{m.nombre}</span>
                  {m.user_id === usuario?.id && <span className="text-suave">Vos{usuario.email && !demo && !PERFILES.length ? ` · ${usuario.email}` : ''}</span>}
                </li>
              ))}
            </ul>
            {demo ? (
              <div className="mt-4 rounded-xl bg-fondo px-4 py-3 text-[14px] text-suave">
                Modo demostración: los datos son de ejemplo y quedan solo en este navegador.
                <button type="button" className="mt-2 block font-semibold text-acento" onClick={() => { db.reiniciar(); location.assign('/') }}>
                  Volver a los datos de ejemplo
                </button>
                <button type="button" className="mt-2 block font-semibold text-acento" onClick={() => { db.reiniciar({ vacia: true }); location.assign('/') }}>
                  Empezar de cero, como el primer día
                </button>
              </div>
            ) : (
              <button type="button" className="boton-secundario mt-4" onClick={salir}><LogOut size={18} /> {PERFILES.length ? 'Salir o cambiar de persona' : 'Cerrar sesión'}</button>
            )}
          </Seccion>
          {FUNCIONES.deducibles && <Conceptos />}
        </div>
      </div>
    </>
  )
}

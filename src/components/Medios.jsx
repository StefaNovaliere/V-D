import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, CreditCard, Landmark, ScrollText } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { AREA, negocio } from '../lib/areas.js'
import { otrasAreas, categoriaEquivalente, partesDeReparto, repartir } from '../lib/cuentas.js'
import { formatearEntrada, leerMonto, montoAEntrada, plata } from '../lib/formato.js'
import { Interruptor, PuntoArea, Rotulo } from './ui.jsx'

export function IconoCuenta({ cuenta, size = 16, className = '' }) {
  const Icono = cuenta.tipo === 'tarjeta' ? CreditCard : cuenta.tipo === 'banco' ? Landmark : Banknote
  return <Icono size={size} strokeWidth={1.8} className={className} aria-hidden="true" />
}

const chipClase = (activo) => `chip ${activo ? 'elegido' : 'sin-elegir'}`

/**
 * Con qué se pagó (o dónde entró la plata). Un toque elige, otro toque sobre
 * lo mismo lo saca: el medio de pago es opcional.
 *   valor: { cuentaId, cheque }
 */
export function SelectorMedio({ tipo, moneda = 'ARS', valor, onCambio, fijarCuenta = false, sinCheque = false, titulo, conMedioObligatorio = false }) {
  const rotulo = titulo ?? (tipo === 'gasto' ? '¿Con qué se pagó?' : '¿Dónde entró?')
  const cuentas = useStore((s) => s.cuentas)
  const opciones = cuentas.filter((c) => {
    if (!c.activa && c.id !== valor.cuentaId) return false
    // Con tarjeta solo se gasta; una tarjeta no está en dólares.
    if (c.tipo === 'tarjeta') return tipo === 'gasto'
    return c.moneda === moneda
  })
  // Tocar el que ya está marcado no lo desmarca: quedaba un gasto sin medio de
  // pago sin que nadie lo notara. Para eso está el botón de abajo.
  const elegir = (cuentaId) => onCambio({ cuentaId, cheque: false })
  const guardarCuenta = useStore((s) => s.guardarCuenta)
  const avisar = useStore((s) => s.avisar)
  const [creando, setCreando] = useState(false)
  // El efectivo se ofrece siempre, aunque todavía no lo hayan cargado como
  // cuenta: es con lo que se pagan los gastos chicos de todos los días.
  const faltaEfectivo = moneda === 'ARS' && !fijarCuenta && !cuentas.some((c) => c.tipo === 'efectivo' && c.moneda === 'ARS')

  async function usarEfectivo() {
    setCreando(true)
    try {
      const creada = await guardarCuenta({ tipo: 'efectivo', nombre: 'Efectivo', moneda: 'ARS', saldo_inicial: 0 })
      onCambio({ cuentaId: creada.id, cheque: false })
      avisar('Listo. Cuando quieran, en Cuentas pueden poner cuánto efectivo tienen hoy.')
    } catch (e) {
      avisar(e.message, 'error')
    } finally {
      setCreando(false)
    }
  }


  if (!cuentas.length && !faltaEfectivo) {
    return (
      <div>
        <Rotulo className="mb-2">{tipo === 'gasto' ? 'Con qué se pagó' : 'Dónde entró'}</Rotulo>
        <Link to="/cuentas" className="campo block text-base text-suave">
          Todavía no cargaron cuentas ni tarjetas. <span className="font-semibold text-acento">Cargarlas ahora</span>
        </Link>
      </div>
    )
  }

  return (
    <div>
      {rotulo && <Rotulo className="mb-2.5">{rotulo}</Rotulo>}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {opciones.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={valor.cuentaId === c.id && !valor.cheque}
            disabled={fijarCuenta && valor.cuentaId !== c.id}
            onClick={() => !fijarCuenta && elegir(c.id)}
            className={`${chipClase(valor.cuentaId === c.id && !valor.cheque)} disabled:opacity-40`}
          >
            {c.nombre}
          </button>
        ))}
        {faltaEfectivo && (
          <button type="button" aria-pressed="false" disabled={creando} onClick={usarEfectivo} className={`${chipClase(false)} disabled:opacity-40`}>
            Efectivo
          </button>
        )}
        {!sinCheque && moneda === 'ARS' && !fijarCuenta && (
          <button
            type="button"
            aria-pressed={valor.cheque}
            onClick={() => onCambio({ cuentaId: valor.cheque ? null : valor.cuentaId, cheque: !valor.cheque })}
            className={chipClase(valor.cheque)}
          >
            {tipo === 'gasto' ? 'Cheque' : 'Cheque recibido'}
          </button>
        )}
      </div>
      {!fijarCuenta && !conMedioObligatorio && valor.cuentaId && !valor.cheque && (
        <button type="button" className="mt-1 text-chico text-suave underline" onClick={() => onCambio({ cuentaId: null, cheque: false })}>
          {tipo === 'gasto' ? 'No salió de ninguna de estas cuentas' : 'No entró a ninguna de estas cuentas'}
        </button>
      )}
    </div>
  )
}

/**
 * Elegir una categoría de una lista, con la opción de agregar una nueva ahí
 * mismo, sin tener que ir a la pantalla de Categorías y volver.
 */
export function SelectCategoria({ area, tipo = 'gasto', valor, onCambio, etiqueta = 'Categoría', className = 'campo' }) {
  const categorias = useStore((s) => s.categorias)
  const crearCategoria = useStore((s) => s.crearCategoria)
  const [nueva, setNueva] = useState(null) // null = cerrado, texto = escribiendo
  const [error, setError] = useState(null)
  // La que ya tiene queda a la vista aunque la hayan escondido.
  const opciones = categorias.filter((c) => c.area === area && c.tipo === tipo && (c.activa || c.id === valor) && c.clave !== 'mis_cargas')

  async function agregar() {
    const nombre = (nueva ?? '').trim()
    if (!nombre) return setNueva(null)
    try {
      const creada = await crearCategoria({ area, tipo, nombre })
      onCambio(creada.id)
      setNueva(null)
      setError(null)
    } catch (e) {
      setError(e.message)
    }
    return null
  }

  return (
    <div>
      <select className={className} aria-label={etiqueta} value={valor ?? ''} onChange={(e) => onCambio(e.target.value)}>
        <option value="">Elegí la categoría…</option>
        {opciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>
      {nueva === null ? (
        <button type="button" className="boton-fantasma" onClick={() => setNueva('')}>Agregar una categoría nueva</button>
      ) : (
        <div className="mt-2 flex gap-2">
          <input
            className="campo min-w-0 flex-1"
            autoFocus
            maxLength={40}
            aria-label={`Nombre de la categoría nueva de ${AREA[area].nombre}`}
            placeholder={`Nueva categoría de ${AREA[area].nombre}`}
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar() } }}
          />
          <button type="button" className="boton-secundario shrink-0" onClick={agregar}>Agregar</button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-chico text-negativo">{error}</p>}
    </div>
  )
}

/**
 * Repartir un gasto entre áreas: el área elegida arriba se queda con lo que
 * no se le pasa a las otras dos.
 *   valor: { activo, areas: { [area]: { pct, categoria_id } } }
 */
export function Reparto({ area, categoriaId, monto, valor, onCambio }) {
  const categorias = useStore((s) => s.categorias)
  const principal = categorias.find((c) => c.id === categoriaId)
  const otras = otrasAreas(area)

  function activar(activo) {
    if (!activo) return onCambio({ ...valor, activo: false })
    // De entrada, mitad y mitad con la otra área de todos los días.
    const socia = otras[0]
    const areas = {}
    for (const a of otras) {
      areas[a] = {
        pct: valor.areas[a]?.pct ?? (a === socia ? '50' : ''),
        categoria_id: valor.areas[a]?.categoria_id ?? categoriaEquivalente(principal, a, categorias)?.id ?? '',
      }
    }
    onCambio({ activo: true, areas })
  }

  const cambiar = (a, cambios) => onCambio({ ...valor, areas: { ...valor.areas, [a]: { ...valor.areas[a], ...cambios } } })
  // La parte de otra área también se puede escribir en pesos: se guarda como
  // porcentaje, con los decimales que hagan falta para que dé ese monto justo.
  const [enPesos, setEnPesos] = useState({})
  function cambiarPesos(a, texto) {
    setEnPesos((previo) => ({ ...previo, [a]: texto }))
    const parte = leerMonto(texto) ?? 0
    cambiar(a, { pct: parte > 0 && monto > 0 ? String(Math.round((parte / monto) * 1e11) / 1e9) : '' })
  }
  const pctVisible = (texto) => (/[.]\d{3,}$/.test(String(texto ?? '')) ? String(Math.round(Number(texto) * 100) / 100) : texto ?? '')
  const partes = partesDeReparto({ area, categoriaId, reparto: valor })
  const montos = partes && monto ? repartir(monto, partes) : null
  const propio = partes ? partes[0].pct : 100

  return (
    <div>
      <Rotulo className="mb-2">Repartir</Rotulo>
      <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
        <span>
          <span className="block">Una parte es de otra área</span>
          <span className="block text-chico text-suave">Ej.: la luz o internet que usan la casa y {negocio()}</span>
        </span>
        <Interruptor activo={valor.activo} onCambio={activar} etiqueta="Repartir entre varias áreas" />
      </div>
      {valor.activo && (
        <div className="mt-2 space-y-2 rounded-xl border border-borde p-3">
          <div className="flex items-center justify-between gap-3 text-base">
            <span className="flex items-center gap-2"><PuntoArea area={area} /> {AREA[area].nombre} se queda con</span>
            <span className={`num font-semibold ${propio <= 0 ? 'text-negativo' : ''}`}>
              {Math.round(propio * 100) / 100} %{montos ? ` · ${plata(montos[0])}` : ''}
            </span>
          </div>
          {otras.map((a) => {
            const pct = Number(valor.areas[a]?.pct) || 0
            const i = partes ? partes.findIndex((p) => p.area === a) : -1
            return (
              <div key={a} className="grid grid-cols-[1fr_5.5rem] items-center gap-2 border-t border-borde pt-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-base">
                    <PuntoArea area={a} /> {AREA[a].nombre}
                    {i > 0 && montos && <span className="num text-suave">· {plata(montos[i])}</span>}
                  </div>
                  {pct > 0 && (
                    <div className="mt-1.5">
                      <SelectCategoria
                        area={a}
                        valor={valor.areas[a]?.categoria_id ?? ''}
                        onCambio={(id) => cambiar(a, { categoria_id: id })}
                        etiqueta={`Categoría en ${AREA[a].nombre}`}
                      />
                    </div>
                  )}
                </div>
                <label className="relative self-start">
                  <span className="sr-only">Porcentaje para {AREA[a].nombre}</span>
                  <input
                    className="campo num py-2 pr-8 text-right"
                    inputMode="decimal"
                    placeholder="0"
                    value={pctVisible(valor.areas[a]?.pct)}
                    onChange={(e) => { setEnPesos((previo) => ({ ...previo, [a]: undefined })); cambiar(a, { pct: e.target.value.replace(/[^\d.,]/g, '').replace(',', '.').slice(0, 5) }) }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-suave">%</span>
                </label>
                {monto > 0 && (
                  <label className="col-span-2 flex items-center justify-between gap-3 text-chico text-suave">
                    <span>o cuánto en pesos</span>
                    <input
                      className="campo num w-36 py-2 text-right"
                      inputMode="decimal"
                      placeholder="0"
                      aria-label={`Monto para ${AREA[a].nombre}`}
                      value={enPesos[a] ?? (i > 0 && montos ? montoAEntrada(montos[i]) : '')}
                      onChange={(e) => cambiarPesos(a, formatearEntrada(e.target.value, enPesos[a] ?? ''))}
                    />
                  </label>
                )}
              </div>
            )
          })}
          <p className="pt-1 text-chico text-suave">
            Se carga un gasto en cada área, cada uno con su parte. El medio de pago es el mismo para todos.
          </p>
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, X } from 'lucide-react'
import { AREA } from '../lib/areas.js'
import { MENOS, plata } from '../lib/formato.js'

/**
 * El área se escribe, no se pinta: antes era un puntito de color que solo
 * entendía quien recordaba el código. Queda el componente (vacío) para no
 * tocar cada pantalla que lo usaba.
 */
export function PuntoArea() {
  return null
}

export function EtiquetaArea({ area }) {
  return <span className="text-chico text-suave">{AREA[area].nombre}</span>
}

/**
 * Un monto. Con `tipo="gasto"` se muestra con signo menos; con `saldo` se
 * pinta de verde o rojo según dé positivo o negativo.
 */
export function Monto({ valor, tipo, saldo = false, signo = false, moneda = 'ARS', className = '' }) {
  const n = Number(valor) || 0
  let texto = plata(n, { signo, moneda })
  if (tipo === 'gasto' && n > 0) texto = `${MENOS} ${plata(n, { moneda })}`
  let color = ''
  if (saldo) color = n < 0 ? 'text-negativo' : 'text-positivo'
  else if (tipo === 'ingreso') color = 'text-positivo'
  return <span className={`num whitespace-nowrap ${color} ${className}`}>{texto}</span>
}

export function Tarjeta({ children, className = '', ...resto }) {
  return (
    <div className={`tarjeta ${className}`} {...resto}>
      {children}
    </div>
  )
}

/** Una sección de la pantalla: un panel con el título en una banda arriba. */
/**
 * Un panel con su banda de título. Con `plegable` (una clave), en el celular
 * arranca cerrado: se ve el título y una línea de resumen, y se abre tocando
 * la banda. Se acuerda de cómo lo dejaron. En la computadora, siempre abierto.
 */
export function Seccion({ titulo, accion, children, className = '', plegable, resumen }) {
  const clave = plegable ? `cuentas-familia-abierta:${plegable}` : null
  const [abierta, setAbierta] = useState(() => !clave || localStorage.getItem(clave) === '1')
  function alternar() {
    const nueva = !abierta
    setAbierta(nueva)
    try { localStorage.setItem(clave, nueva ? '1' : '0') } catch { /* sin almacenamiento: no se recuerda */ }
  }
  return (
    <section className={`panel overflow-hidden ${className}`}>
      <div className={`flex min-h-[2.75rem] items-center justify-between gap-3 bg-banda px-4 ${abierta ? 'border-b border-borde' : 'border-b border-borde max-md:border-b-0'}`}>
        {plegable ? (
          <button type="button" onClick={alternar} aria-expanded={abierta} className="flex min-h-[2.75rem] min-w-0 flex-1 items-center gap-2 text-left md:pointer-events-none">
            <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-suave transition-transform md:hidden ${abierta ? '' : '-rotate-90'}`} />
            <span className="min-w-0">
              <h2 className="font-semibold">{titulo}</h2>
              {!abierta && resumen && <span className="block break-words pb-1 text-chico text-suave md:hidden">{resumen}</span>}
            </span>
          </button>
        ) : <h2 className="font-semibold">{titulo}</h2>}
        {accion}
      </div>
      <div className={`px-4 py-1 ${abierta ? '' : 'max-md:hidden'}`}>{children}</div>
    </section>
  )
}

/** Una fila de dato y monto: el nombre a la izquierda, la cifra a la derecha. */
export function Renglon({ nombre, detalle, children, fuerte = false, className = '' }) {
  return (
    <div className={`flex items-start justify-between gap-3 py-2 ${fuerte ? 'font-semibold' : ''} ${className}`}>
      <span className="min-w-0">
        <span className="block break-words">{nombre}</span>
        {detalle && <span className="block break-words text-chico font-normal text-suave">{detalle}</span>}
      </span>
      <span className="shrink-0 text-right">{children}</span>
    </div>
  )
}

export function Rotulo({ children, className = '' }) {
  return <div className={`rotulo ${className}`}>{children}</div>
}

/** Opciones del mismo ancho, una al lado de la otra (Casa, Estudio, Camiones). */
export function Segmentado({ opciones, valor, onCambio, etiqueta }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
      {opciones.map((o) => {
        const activo = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onCambio(o.valor)}
            className={`chip ${activo ? 'elegido' : 'sin-elegir'}`}
          >
            {o.nombre}
          </button>
        )
      })}
    </div>
  )
}

/** Opciones para elegir una, en columnas parejas. */
export function Chips({ opciones, valor, onCambio }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          onClick={() => onCambio(o.valor === valor && o.deseleccionable ? null : o.valor)}
          className={`chip ${o.valor === valor ? 'elegido' : 'sin-elegir'}`}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  )
}

/** Sí o no: una casilla común. */
export function Interruptor({ activo, onCambio, etiqueta }) {
  return (
    // El rótulo agranda la zona que se puede tocar alrededor de la casilla.
    <label className="-m-3 flex shrink-0 cursor-pointer p-3">
      <input
        type="checkbox"
        role="switch"
        aria-label={etiqueta}
        checked={Boolean(activo)}
        onChange={(e) => onCambio(e.target.checked)}
        className="h-5 w-5"
      />
    </label>
  )
}

export function Campo({ etiqueta, ayuda, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo mb-1.5 block">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-chico text-suave">{ayuda}</span>}
    </label>
  )
}

/**
 * Hoja que sube desde abajo en el celular y es un diálogo centrado en la
 * computadora.
 */
export function Hoja({ abierta, onCerrar, titulo, children }) {
  useEffect(() => {
    if (!abierta) return
    const alApretar = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alApretar)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alApretar)
      document.body.style.overflow = overflow
    }
  }, [abierta, onCerrar])

  if (!abierta) return null
  // Se dibuja al final de la página, por encima de todo: si quedara dentro del
  // encabezado, la barra inferior le taparía el último renglón.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-tinta/40" onClick={onCerrar} />
      <div className="relative max-h-[90vh] w-full overflow-y-auto border-t border-control bg-papel p-4 safe-bottom md:max-w-md md:rounded-lg md:border">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-titulo font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} className="rounded-lg p-1.5 text-suave hover:bg-fondo" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Vacio({ children }) {
  return <p className="py-4 text-base text-suave">{children}</p>
}

export function Cargando() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-suave" role="status">
      Cargando…
    </div>
  )
}

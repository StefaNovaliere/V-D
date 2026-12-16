import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ChevronDown } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { HojaCorregirSaldo, HojaCuenta } from '../components/Cuentas.jsx'
import { CampoMonto } from '../components/Pagos.jsx'
import { Monto, Tarjeta } from '../components/ui.jsx'
import { avanceDeLaGuia, pasosDeLaGuia } from '../lib/guia.js'
import { detalleCuenta, esTarjeta } from '../lib/cuentas.js'
import { leerMonto, montoAEntrada } from '../lib/formato.js'

function Dolares() {
  const configuracion = useStore((s) => s.configuracion)
  const guardarConfiguracion = useStore((s) => s.guardarConfiguracion)
  const avisar = useStore((s) => s.avisar)
  const [cotizacion, setCotizacion] = useState(configuracion?.cotizacion_usd ? montoAEntrada(configuracion.cotizacion_usd) : '')
  async function guardar() {
    const valor = leerMonto(cotizacion)
    if (!valor) return avisar('Escribí a cuánto toman el dólar, aunque sea aproximado.', 'error')
    try {
      await guardarConfiguracion({ usa_dolares: true, cotizacion_usd: valor })
      avisar('Listo: ya pueden cargar en dólares')
    } catch (e) {
      avisar(e.message, 'error')
    }
    return null
  }
  return (
    <div className="space-y-3">
      <CampoMonto valor={cotizacion} onCambio={setCotizacion} etiqueta="A cuánto toman el dólar hoy" ayuda="Es solo el valor que aparece escrito al cargar algo en dólares; se puede cambiar en cada movimiento." />
      <button type="button" className="boton-primario" onClick={guardar}>{configuracion?.usa_dolares ? 'Guardar cotización' : 'Sí, usamos dólares'}</button>
    </div>
  )
}

function ListaCuentas({ cuentas }) {
  const saldos = useStore((s) => s.saldos)
  const [corregir, setCorregir] = useState(null)
  if (!cuentas.length) return null
  return (
    <>
    <ul className="mb-3 divide-y divide-borde rounded-xl border border-borde px-3.5">
      {cuentas.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-base">
          <span className="min-w-0">
            <span className="block break-words font-normal">{c.nombre}</span>
            <span className="block break-words text-chico text-suave">{detalleCuenta(c)}</span>
          </span>
          {esTarjeta(c)
            ? (c.limite ? <span className="text-suave">Límite <Monto valor={c.limite} /></span> : <span className="text-suave">Sin límite cargado</span>)
            : (
              <span className="shrink-0 text-right">
                <Monto valor={saldos[c.id]?.saldo ?? 0} moneda={c.moneda} />
                <button type="button" className="block w-full text-right text-chico text-acento" onClick={() => setCorregir(c)}>
                  {c.tipo === 'efectivo' ? 'Poner cuánto hay' : 'Corregir'}
                </button>
              </span>
            )}
        </li>
      ))}
    </ul>
    <HojaCorregirSaldo cuenta={corregir} onCerrar={() => setCorregir(null)} />
    </>
  )
}

export default function PrimerosPasos() {
  const navegar = useNavigate()
  const cuentas = useStore((s) => s.cuentas)
  const cheques = useStore((s) => s.cheques)
  const gastosFijos = useStore((s) => s.gastosFijos)
  const personas = useStore((s) => s.personas)
  const configuracion = useStore((s) => s.configuracion)
  const misCargas = useStore((s) => s.misCargas)
  const guardarConfiguracion = useStore((s) => s.guardarConfiguracion)
  const avisar = useStore((s) => s.avisar)
  const pasos = pasosDeLaGuia({ cuentas, cheques, gastosFijos, personas, configuracion, misCargas })
  const avance = avanceDeLaGuia(pasos)
  const [abierto, setAbierto] = useState(avance.siguiente?.clave ?? null)
  const [alta, setAlta] = useState(null)

  const tarjetas = cuentas.filter(esTarjeta)

  async function marcar(clave, valor) {
    const actuales = new Set(Array.isArray(configuracion?.pasos_omitidos) ? configuracion.pasos_omitidos : [])
    if (valor) actuales.add(clave)
    else actuales.delete(clave)
    try {
      await guardarConfiguracion({ pasos_omitidos: [...actuales] })
      if (valor) {
        const resto = pasos.filter((p) => p.clave !== clave && !p.hecho)
        setAbierto(resto[0]?.clave ?? null)
      }
    } catch (e) {
      avisar(e.message, 'error')
    }
  }

  async function cerrar() {
    try {
      await guardarConfiguracion({ guia_cerrada: true })
      navegar('/')
    } catch (e) {
      avisar(e.message, 'error')
    }
  }

  function cuerpo(p) {
    switch (p.clave) {
      case 'cuentas':
        return (
          <>
            <ListaCuentas cuentas={cuentas.filter((c) => !esTarjeta(c))} />
            <button type="button" className="boton-primario" onClick={() => setAlta('banco')}>{p.listo ? 'Agregar otra' : 'Agregar una cuenta'}</button>
          </>
        )
      case 'tarjetas':
        return (
          <>
            <ListaCuentas cuentas={tarjetas} />
            <button type="button" className="boton-primario" onClick={() => setAlta('tarjeta')}>{p.listo ? 'Agregar otra' : 'Agregar una tarjeta'}</button>
          </>
        )
      case 'cuotas':
        return (
          <div className="flex flex-wrap gap-2">
            {tarjetas.map((t) => (
              <Link key={t.id} to={`/nuevo?cuenta=${t.id}&anterior=1`} className="boton-secundario">Cargar una de {t.nombre}</Link>
            ))}
          </div>
        )
      case 'cheques':
        return (
          <div className="flex flex-wrap gap-2">
            <Link to="/nuevo?cheque=1&tipo=gasto" className="boton-secundario">Uno que dimos</Link>
            <Link to="/nuevo?cheque=1&tipo=ingreso" className="boton-secundario">Uno que nos dieron</Link>
            {cheques.length > 0 && <Link to="/cheques" className="boton-fantasma">Ver los cargados</Link>}
          </div>
        )
      case 'dolares':
        return <Dolares />
      case 'categorias':
        return <Link to="/categorias" className="boton-secundario">Revisar las categorías</Link>
      case 'fijos':
        return <Link to="/vencimientos" className="boton-secundario">{p.listo ? 'Ver los gastos fijos' : 'Cargar gastos fijos'}</Link>
      case 'sueldos':
        return <Link to="/sueldos" className="boton-secundario">{p.listo ? 'Ver sueldos' : 'Agregar personas'}</Link>
      case 'mis_cargas':
        return <Link to="/ajustes#mis-cargas" className="boton-secundario">Ir a conectar</Link>
      case 'avisos':
        return <Link to="/ajustes#avisos" className="boton-secundario">Activar los avisos</Link>
      default:
        return null
    }
  }

  return (
    <>
      <Encabezado titulo="Primeros pasos" volver="/" conMes={false} />
      <div className="space-y-4 px-4 py-4 md:max-w-3xl md:px-10 md:py-0">
        <Tarjeta className="p-5">
          <p className="text-base text-suave">
            Para arrancar, la app necesita saber con qué cuentas y tarjetas se manejan. Lo cargan ustedes, a su ritmo:
            nada es obligatorio y todo se puede cambiar después. Pueden usar la app aunque falten pasos.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-relleno">
              <div className="h-full rounded-full bg-acento transition-all" style={{ width: `${(avance.hechos / avance.total) * 100}%` }} />
            </div>
            <span className="text-chico font-semibold">{avance.hechos} de {avance.total}</span>
          </div>
        </Tarjeta>

        <ol className="space-y-3">
          {pasos.map((p, i) => {
            const desplegado = abierto === p.clave
            return (
              <li key={p.clave}>
                <Tarjeta className="overflow-hidden">
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-5 py-4 text-left"
                    aria-expanded={desplegado}
                    onClick={() => setAbierto(desplegado ? null : p.clave)}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-chico font-semibold ${p.hecho ? 'bg-positivo text-white' : 'border border-borde text-suave'}`}>
                      {p.hecho ? <Check size={16} strokeWidth={2.5} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-normal">{p.titulo}</span>
                      {p.marcado && !p.listo && <span className="block text-chico text-suave">Marcado como resuelto</span>}
                    </span>
                    <ChevronDown size={18} className={`shrink-0 text-suave transition-transform ${desplegado ? 'rotate-180' : ''}`} />
                  </button>
                  {desplegado && (
                    <div className="border-t border-borde px-5 py-4">
                      <p className="mb-3 text-base text-suave">{p.texto}</p>
                      {cuerpo(p)}
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                        {!p.hecho && p.manual && <button type="button" className="text-base font-semibold text-acento" onClick={() => marcar(p.clave, true)}>{p.manual}</button>}
                        {!p.hecho && p.omitir && <button type="button" className="text-base text-suave underline" onClick={() => marcar(p.clave, true)}>{p.omitir}</button>}
                        {p.marcado && !p.listo && <button type="button" className="text-base text-suave underline" onClick={() => marcar(p.clave, false)}>Volver a dejarlo pendiente</button>}
                      </div>
                    </div>
                  )}
                </Tarjeta>
              </li>
            )
          })}
        </ol>

        <div className="pb-2 text-center">
          <button type="button" className={avance.completa ? 'boton-primario' : 'boton-fantasma'} onClick={cerrar}>
            {avance.completa ? 'Listo, a usar la app' : 'No mostrar más esta guía'}
          </button>
          <p className="mt-1 text-chico text-suave">Siempre queda en Ajustes → Primeros pasos.</p>
        </div>
      </div>
      <HojaCuenta abierta={Boolean(alta)} tipoInicial={alta ?? 'banco'} onCerrar={() => setAlta(null)} />
    </>
  )
}

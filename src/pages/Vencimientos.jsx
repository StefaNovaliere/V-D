import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { ListaVencimientos } from '../components/Listas.jsx'
import { HojaGastoFijo, HojaPagar } from '../components/Pagos.jsx'
import { HojaPagarTarjeta } from '../components/Cuentas.jsx'
import { compromisos, compromisosComoVencimientos, mezclarVencimientos } from '../lib/cuentas.js'
import { ATAJOS_IMPOSITIVOS } from '../lib/areas.js'
import { Hoja, Monto, Renglon, Seccion, Vacio } from '../components/ui.jsx'
import { proximosVencimientos } from '../lib/calculos.js'
import { hoy } from '../lib/fechas.js'

const FILTROS = [
  { valor: 'todos', nombre: 'Todos' },
  { valor: 'fijos', nombre: 'Gastos fijos' },
  { valor: 'tarjetas', nombre: 'Tarjetas y cheques' },
  { valor: 'impositivos', nombre: 'Impuestos' },
]

/**
 * Vencimientos agrupados por mes. Con el filtro "Impositivos" es el
 * calendario de vencimientos impositivos (regalo 4): monotributo, IIBB,
 * aportes, seguro… con las fechas que carga la familia, nada fijo.
 */
export default function Vencimientos() {
  const gastosFijos = useStore((s) => s.gastosFijos)
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const resumenes = useStore((s) => s.resumenes)
  const cheques = useStore((s) => s.cheques)
  const navegar = useNavigate()
  const [filtro, setFiltro] = useState('todos')
  const [pagarTarjeta, setPagarTarjeta] = useState(null)
  const [elegido, setElegido] = useState(null)
  const [pagando, setPagando] = useState(null)
  const [editando, setEditando] = useState(null) // {fijo?, inicial?}
  const [verInactivos, setVerInactivos] = useState(false)

  const lista = useMemo(() => {
    const todos = proximosVencimientos(gastosFijos, hoy())
    if (filtro === 'impositivos') return todos.filter((g) => g.es_impositivo)
    if (filtro === 'fijos') return todos
    const comps = compromisosComoVencimientos(compromisos(cuentas, saldos, resumenes, cheques, hoy()))
    return filtro === 'tarjetas' ? comps : mezclarVencimientos(todos, comps)
  }, [gastosFijos, filtro, cuentas, saldos, resumenes, cheques])

  function elegir(v) {
    if (v.clase === 'tarjeta') setPagarTarjeta(v)
    else if (v.clase) navegar(`/cheques?abrir=${v.cheque?.id ?? ''}`)
    else setElegido(v)
  }

  const aPagar = lista.filter((v) => !v.entra)
  const grupos = [
    ['Ya vencieron', aPagar.filter((v) => v.dias < 0)],
    ['Estos siete días', aPagar.filter((v) => v.dias >= 0 && v.dias <= 7)],
    ['Más adelante', aPagar.filter((v) => v.dias > 7)],
    ['A cobrar', lista.filter((v) => v.entra)],
  ].filter(([, items]) => items.length)

  const inactivos = gastosFijos.filter((g) => !g.activo)
  const totalProximos30 = aPagar.filter((v) => v.dias <= 30).reduce((t, v) => t + Number(v.monto), 0)
  const totalACobrar = lista.filter((v) => v.entra && v.dias <= 30).reduce((t, v) => t + Number(v.monto), 0)

  function pagar(v) {
    if (v.clase === 'tarjeta') setPagarTarjeta(v)
    else if (v.clase) navegar(`/cheques?abrir=${v.cheque?.id ?? ''}`)
    else setPagando(v)
  }

  const nuevo = <button type="button" className="boton-fantasma" onClick={() => setEditando({})}>Nuevo vencimiento</button>
  return (
    <>
      <Encabezado titulo="Vencimientos" conMes={false} acciones={nuevo} accionesCelular={<button type="button" className="boton-fantasma px-2" onClick={() => setEditando({})}>Nuevo</button>} />
      <div className="space-y-4 px-3 py-3 md:max-w-3xl md:px-10 md:py-0">
        <div className="panel divide-y divide-borde px-4 py-1">
          <Renglon nombre="A pagar en 30 días" fuerte><Monto valor={totalProximos30} /></Renglon>
          {totalACobrar > 0 && <Renglon nombre="A cobrar en 30 días"><Monto valor={totalACobrar} tipo="ingreso" /></Renglon>}
        </div>

        <div className="grid grid-cols-2 gap-1.5 md:flex" role="radiogroup" aria-label="Qué vencimientos ver">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              type="button"
              role="radio"
              aria-checked={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
              className={`chip md:px-4 ${filtro === f.valor ? 'elegido' : 'sin-elegir'}`}
            >
              {f.nombre}
            </button>
          ))}
        </div>

        {filtro === 'impositivos' && (
          <div>
            <p className="text-chico text-suave">Las fechas cambian todos los años: cárguenlas según lo que les diga el contador o ARCA. Para agregar:</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ATAJOS_IMPOSITIVOS.map((a) => (
                <button key={a.concepto} type="button" className="chip sin-elegir" onClick={() => setEditando({ inicial: { ...a, es_impositivo: true } })}>
                  {a.concepto}
                </button>
              ))}
            </div>
          </div>
        )}

        {grupos.length ? grupos.map(([titulo, items]) => (
          <Seccion key={titulo} titulo={titulo}>
            <ListaVencimientos vencimientos={items} onElegir={elegir} onPagar={pagar} mostrarDias={10} />
          </Seccion>
        )) : <Vacio>{filtro === 'impositivos' ? 'Todavía no cargaron vencimientos de impuestos.' : 'No hay nada por vencer.'}</Vacio>}

        {inactivos.length > 0 && (
          <div>
            <button type="button" className="boton-fantasma" onClick={() => setVerInactivos(!verInactivos)}>
              {verInactivos ? 'Ocultar' : 'Ver'} {inactivos.length === 1 ? 'el pausado' : `los ${inactivos.length} pausados`}
            </button>
            {verInactivos && (
              <ul className="divide-y divide-borde border-t border-borde">
                {inactivos.map((g) => (
                  <li key={g.id}>
                    <button type="button" className="block w-full text-left" onClick={() => setEditando({ fijo: g })}>
                      <Renglon nombre={g.concepto}><Monto valor={g.monto} className="text-suave" /></Renglon>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Hoja abierta={Boolean(elegido)} onCerrar={() => setElegido(null)} titulo={elegido?.concepto ?? ''}>
        {elegido && (
          <div className="space-y-3">
            <button type="button" className="boton-primario w-full py-3.5" onClick={() => { setPagando(elegido); setElegido(null) }}>
              Pagar ahora
            </button>
            <button type="button" className="boton-secundario w-full py-3.5" onClick={() => { setEditando({ fijo: elegido }); setElegido(null) }}>
              Editar
            </button>
          </div>
        )}
      </Hoja>
      <HojaPagarTarjeta tarjeta={pagarTarjeta?.cuenta ?? null} resumen={pagarTarjeta?.resumen} onCerrar={() => setPagarTarjeta(null)} />
      <HojaPagar key={pagando?.id ?? 'nada'} fijo={pagando} onCerrar={() => setPagando(null)} />
      <HojaGastoFijo abierta={Boolean(editando)} fijo={editando?.fijo} inicial={editando?.inicial} onCerrar={() => setEditando(null)} />
    </>
  )
}

import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, X } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { ListaMovimientos } from '../components/Listas.jsx'
import { Monto, Tarjeta } from '../components/ui.jsx'
import { aCentavos, aPesos, delMes } from '../lib/calculos.js'
import { AREA } from '../lib/areas.js'
import { nombreMes } from '../lib/fechas.js'
import { tituloMovimiento } from '../lib/textos.js'

const sinAcentos = (t) => (t ?? '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Todos los movimientos del mes, con buscador y filtros. Los filtros viven
 * en la dirección (?area=casa&categoria=…) para poder llegar ya filtrado
 * desde otra pantalla y para que "atrás" los conserve.
 */
export default function Movimientos() {
  const mes = useStore((s) => s.mes)
  const movimientos = useStore((s) => s.movimientos)
  const categorias = useStore((s) => s.categorias)
  const cuentas = useStore((s) => s.cuentas)
  const miembros = useStore((s) => s.miembros)
  const cargando = useStore((s) => s.cargandoMovimientos)
  const [params, setParams] = useSearchParams()
  const f = {
    q: params.get('q') ?? '',
    area: params.get('area') ?? '',
    tipo: params.get('tipo') ?? '',
    categoria: params.get('categoria') ?? '',
    cuenta: params.get('cuenta') ?? '',
    quien: params.get('quien') ?? '',
  }
  const hayFiltros = Object.values(f).some(Boolean)

  function cambiar(clave, valor) {
    const nuevos = new URLSearchParams(params)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    // La categoría depende del área y del tipo.
    if (clave === 'area' || clave === 'tipo') nuevos.delete('categoria')
    setParams(nuevos, { replace: true })
  }

  const movsMes = useMemo(() => delMes(movimientos, mes), [movimientos, mes])
  const filtrados = useMemo(() => {
    const q = sinAcentos(f.q.trim())
    return movsMes.filter((m) => {
      if (f.area && m.area !== f.area) return false
      if (f.tipo && m.tipo !== f.tipo) return false
      if (f.categoria && m.categoria_id !== f.categoria) return false
      if (f.cuenta === 'ninguna' ? m.cuenta_id : f.cuenta && m.cuenta_id !== f.cuenta) return false
      if (f.quien && m.creado_por !== f.quien) return false
      if (q) {
        const texto = sinAcentos(`${tituloMovimiento(m, categorias)} ${m.patente ?? ''} ${Math.round(Number(m.monto))}`)
        if (!texto.includes(q)) return false
      }
      return true
    })
  }, [movsMes, f.q, f.area, f.tipo, f.categoria, f.cuenta, f.quien, categorias])

  const total = {
    entro: aPesos(filtrados.filter((m) => m.tipo === 'ingreso').reduce((t, m) => t + aCentavos(m.monto), 0)),
    salio: aPesos(filtrados.filter((m) => m.tipo === 'gasto').reduce((t, m) => t + aCentavos(m.monto), 0)),
  }
  const opcionesCategoria = categorias.filter((c) => (!f.area || c.area === f.area) && (!f.tipo || c.tipo === f.tipo))
  const select = 'campo min-w-0 py-2 text-[15px] md:w-auto'

  return (
    <>
      <Encabezado titulo="Movimientos" tituloCelular="Movimientos" />
      <div className="space-y-4 px-4 py-4 md:px-10 md:py-0">
        <Tarjeta className="space-y-3 p-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-suave" />
              <input
                type="search"
                className="campo pl-10"
                value={f.q}
                onChange={(e) => cambiar('q', e.target.value)}
                placeholder="Buscar: supermercado, nafta, 45000…"
                aria-label="Buscar en los movimientos"
              />
            </div>
            <Link to="/nuevo" className="boton-primario md:hidden" aria-label="Cargar un movimiento"><Plus size={18} /></Link>
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
            <select className={select} value={f.area} onChange={(e) => cambiar('area', e.target.value)} aria-label="Área">
              <option value="">Todas las áreas</option>
              {['casa', 'estudio', 'camiones'].map((a) => <option key={a} value={a}>{AREA[a].nombre}</option>)}
            </select>
            <select className={select} value={f.tipo} onChange={(e) => cambiar('tipo', e.target.value)} aria-label="Gastos o ingresos">
              <option value="">Gastos e ingresos</option>
              <option value="gasto">Solo gastos</option>
              <option value="ingreso">Solo ingresos</option>
            </select>
            <select className={select} value={f.categoria} onChange={(e) => cambiar('categoria', e.target.value)} aria-label="Categoría">
              <option value="">Todas las categorías</option>
              {opcionesCategoria.map((c) => <option key={c.id} value={c.id}>{c.nombre}{f.area ? '' : ` (${AREA[c.area].nombre})`}</option>)}
            </select>
            {cuentas.length > 0 && (
              <select className={select} value={f.cuenta} onChange={(e) => cambiar('cuenta', e.target.value)} aria-label="Medio de pago">
                <option value="">Cualquier medio de pago</option>
                {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                <option value="ninguna">Sin medio de pago</option>
              </select>
            )}
            {miembros.length > 1 && (
              <select className={select} value={f.quien} onChange={(e) => cambiar('quien', e.target.value)} aria-label="Quién lo cargó">
                <option value="">Cargó cualquiera</option>
                {miembros.map((m) => <option key={m.user_id} value={m.user_id}>Cargó {m.nombre}</option>)}
              </select>
            )}
            {hayFiltros && (
              <button type="button" className="boton-fantasma px-2.5 py-1.5 text-[15px]" onClick={() => setParams({}, { replace: true })}>
                <X size={16} /> Quitar filtros
              </button>
            )}
          </div>
        </Tarjeta>

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 text-[15px] text-suave">
          <span>
            {filtrados.length} {filtrados.length === 1 ? 'movimiento' : 'movimientos'} en {nombreMes(mes)}{hayFiltros ? ` (de ${movsMes.length})` : ''}
          </span>
          <span>
            {total.entro > 0 && <>Entró <Monto valor={total.entro} className="font-semibold text-tinta" /></>}
            {total.entro > 0 && total.salio > 0 && ' · '}
            {total.salio > 0 && <>Salió <Monto valor={total.salio} className="font-semibold text-tinta" /></>}
          </span>
        </div>

        <Tarjeta className={`px-5 pb-2 md:px-6 ${cargando ? 'opacity-60' : ''}`}>
          <ListaMovimientos
            movimientos={filtrados}
            porDia
            vacio={hayFiltros ? 'Nada coincide con lo que buscás en este mes.' : 'Todavía no hay movimientos en este mes.'}
          />
        </Tarjeta>
      </div>
    </>
  )
}

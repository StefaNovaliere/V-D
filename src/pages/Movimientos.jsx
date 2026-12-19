import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { ListaMovimientos } from '../components/Listas.jsx'
import { Monto, Seccion } from '../components/ui.jsx'
import { aCentavos, aPesos, delMes, unaPorCompra } from '../lib/calculos.js'
import { mesDe, nombreMes, primerDia, sumarMeses, ultimoDia } from '../lib/fechas.js'
import { AREA, areasEnLista } from '../lib/areas.js'

// Clases completas (Tailwind no ve clases armadas): una columna más por "Todo".
const COLUMNAS = { 1: 'grid-cols-2', 2: 'grid-cols-3', 3: 'grid-cols-4', 4: 'grid-cols-5' }
import { tituloMovimiento } from '../lib/textos.js'

/**
 * Busca en el título, la patente (con o sin espacios) y el monto, escrito
 * como se ve en la pantalla ("1.100.000") o de corrido ("1100000").
 */
function coincide(m, q, categorias) {
  const texto = sinAcentos(`${tituloMovimiento(m, categorias)} ${m.patente ?? ''}`)
  if (texto.includes(q) || texto.replace(/\s/g, '').includes(q.replace(/\s/g, ''))) return true
  const cifras = q.replace(/[$.\s]/g, '').replace(',', '.')
  if (!/^\d+(\.\d*)?$/.test(cifras)) return false
  const monto = Number(m.monto)
  return String(Math.round(monto)).includes(cifras) || monto.toFixed(2).includes(cifras)
}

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
  const perfiles = useStore((s) => s.perfiles)
  const consultarMovimientos = useStore((s) => s.consultarMovimientos)
  const avisar = useStore((s) => s.avisar)
  // Quién cargó: los nombres de una cuenta compartida y, de las demás cuentas, su dueño.
  const quienes = [
    ...perfiles.map((p) => ({ valor: `p:${p.id}`, nombre: p.nombre })),
    ...miembros.filter((m) => !perfiles.some((p) => p.user_id === m.user_id)).map((m) => ({ valor: m.user_id, nombre: m.nombre })),
    // Lo que esa cuenta cargó antes de tener nombres sigue siendo de alguien.
    ...miembros
      .filter((m) => perfiles.some((p) => p.user_id === m.user_id) && movimientos.some((x) => x.creado_por === m.user_id && !x.perfil_id))
      .map((m) => ({ valor: m.user_id, nombre: `${m.nombre} (antes de elegir nombre)` })),
  ]
  const loCargo = (m, quien) => (quien.startsWith('p:') ? m.perfil_id === quien.slice(2) : m.creado_por === quien && !m.perfil_id)
  const cargando = useStore((s) => s.cargandoMovimientos)
  const pendientes = useStore((s) => s.pendientes)
  const [masFiltros, setMasFiltros] = useState(false)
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
      if (f.quien && !loCargo(m, f.quien)) return false
      if (q) {
        if (!coincide(m, q, categorias)) return false
      }
      return true
    })
  }, [movsMes, f.q, f.area, f.tipo, f.categoria, f.cuenta, f.quien, categorias])

  const total = {
    entro: aPesos(filtrados.filter((m) => m.tipo === 'ingreso').reduce((t, m) => t + aCentavos(m.monto), 0)),
    salio: aPesos(filtrados.filter((m) => m.tipo === 'gasto').reduce((t, m) => t + aCentavos(m.monto), 0)),
  }
  // Lo comprado este mes que cuenta en otro: se muestra, pero no suma.
  const aparte = useMemo(() => {
    const q = sinAcentos(f.q.trim())
    return pendientes.filter((m) => {
      if (f.area && m.area !== f.area) return false
      if (f.tipo && m.tipo !== f.tipo) return false
      if (f.categoria && m.categoria_id !== f.categoria) return false
      if (f.cuenta === 'ninguna' ? m.cuenta_id : f.cuenta && m.cuenta_id !== f.cuenta) return false
      if (f.quien && !loCargo(m, f.quien)) return false
      return !q || coincide(m, q, categorias)
    })
  }, [pendientes, f.q, f.area, f.tipo, f.categoria, f.cuenta, f.quien, categorias])
  const nAparte = unaPorCompra(aparte).length

  // Buscar en los otros meses: se piden una vez (dos años para atrás y lo ya
  // cargado para adelante) y se filtran acá con lo mismo que el mes a la vista.
  const [otros, setOtros] = useState(null) // { mes, lista } | 'cargando' | null
  const otrosDelMes = otros && otros !== 'cargando' && otros.mes === mes ? otros.lista : null
  async function buscarEnOtros() {
    setOtros('cargando')
    try {
      const lista = await consultarMovimientos({
        gte: { fecha: primerDia(sumarMeses(mes, -24)) },
        lte: { fecha: ultimoDia(sumarMeses(mes, 24)) },
      })
      setOtros({ mes, lista: lista.filter((m) => mesDe(m.fecha) !== mes) })
    } catch (e) {
      setOtros(null)
      avisar(e.message, 'error')
    }
  }
  const enOtros = useMemo(() => {
    if (!otrosDelMes || !f.q.trim()) return []
    const q = sinAcentos(f.q.trim())
    const porMes = new Map()
    for (const m of otrosDelMes) {
      if (f.area && m.area !== f.area) continue
      if (f.tipo && m.tipo !== f.tipo) continue
      if (f.categoria && m.categoria_id !== f.categoria) continue
      if (f.cuenta === 'ninguna' ? m.cuenta_id : f.cuenta && m.cuenta_id !== f.cuenta) continue
      if (f.quien && !loCargo(m, f.quien)) continue
      if (!coincide(m, q, categorias)) continue
      const clave = mesDe(m.fecha)
      porMes.set(clave, [...(porMes.get(clave) ?? []), m])
    }
    return [...porMes.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [otrosDelMes, f.q, f.area, f.tipo, f.categoria, f.cuenta, f.quien, categorias])
  // Solo las categorías que tienen algo este mes: la lista completa son más de sesenta.
  const usadas = new Set([...movsMes, ...pendientes].map((m) => m.categoria_id))
  const opcionesCategoria = categorias.filter((c) => (usadas.has(c.id) || c.id === f.categoria)
    && (!f.area || c.area === f.area) && (!f.tipo || c.tipo === f.tipo))
  const otrosFiltros = [f.tipo, f.categoria, f.cuenta, f.quien].filter(Boolean).length
  const abiertos = masFiltros || otrosFiltros > 0

  return (
    <>
      <Encabezado titulo="Movimientos" tituloCelular="Movimientos" />
      <div className="space-y-4 px-3 py-3 md:px-10 md:py-0">
        <div className="panel space-y-2 p-3 md:flex md:flex-wrap md:items-center md:gap-2 md:space-y-0">
          <input
            type="search"
            className="campo md:w-72"
            value={f.q}
            onChange={(e) => cambiar('q', e.target.value)}
            placeholder="Buscar un movimiento"
            aria-label="Buscar en los movimientos"
          />
          <div className={`grid ${COLUMNAS[areasEnLista().length]} gap-1.5 md:flex`} role="radiogroup" aria-label="Área">
            {[['', 'Todo'], ...areasEnLista().map((a) => [a, AREA[a].nombre])].map(([valor, nombre]) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={f.area === valor}
                onClick={() => cambiar('area', valor)}
                className={`chip md:px-4 ${f.area === valor ? 'elegido' : 'sin-elegir'}`}
              >
                {nombre}
              </button>
            ))}
          </div>
          <button type="button" className="boton-fantasma md:hidden" aria-expanded={abiertos} onClick={() => setMasFiltros(!abiertos)}>
            {abiertos ? 'Menos filtros' : 'Más filtros'}{otrosFiltros ? ` (${otrosFiltros})` : ''}
          </button>
          <div className={`${abiertos ? 'grid' : 'hidden'} grid-cols-1 gap-2 md:flex md:flex-wrap`}>
            <select className="campo md:w-auto" value={f.tipo} onChange={(e) => cambiar('tipo', e.target.value)} aria-label="Gastos o ingresos">
              <option value="">Gastos e ingresos</option>
              <option value="gasto">Solo gastos</option>
              <option value="ingreso">Solo ingresos</option>
            </select>
            <select className="campo md:w-auto" value={f.categoria} onChange={(e) => cambiar('categoria', e.target.value)} aria-label="Categoría">
              <option value="">Todas las categorías</option>
              {f.area
                ? opcionesCategoria.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)
                : areasEnLista().filter((a) => opcionesCategoria.some((c) => c.area === a)).map((a) => (
                  <optgroup key={a} label={AREA[a].nombre}>
                    {opcionesCategoria.filter((c) => c.area === a).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </optgroup>
                ))}
            </select>
            {cuentas.length > 0 && (
              <select className="campo md:w-auto" value={f.cuenta} onChange={(e) => cambiar('cuenta', e.target.value)} aria-label="Medio de pago">
                <option value="">Cualquier medio de pago</option>
                {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                <option value="ninguna">Sin medio de pago</option>
              </select>
            )}
            {quienes.length > 1 && (
              <select className="campo md:w-auto" value={f.quien} onChange={(e) => cambiar('quien', e.target.value)} aria-label="Quién lo cargó">
                <option value="">Cargó cualquiera</option>
                {quienes.map((q) => <option key={q.valor} value={q.valor}>Cargó {q.nombre}</option>)}
              </select>
            )}
          </div>
          {hayFiltros && (
            <button type="button" className="boton-fantasma" onClick={() => { setParams({}, { replace: true }); setMasFiltros(false) }}>Quitar filtros</button>
          )}
        </div>

        <Seccion
          titulo={`${filtrados.length} ${filtrados.length === 1 ? 'movimiento' : 'movimientos'}${hayFiltros ? ` de ${movsMes.length}` : ''}${nAparte ? ` y ${nAparte} que ${nAparte === 1 ? 'cuenta' : 'cuentan'} en otro mes` : ''}`}
          accion={(
            <span className="text-right text-chico text-suave">
              {total.entro > 0 && <>Entró <Monto valor={total.entro} className="text-tinta" /></>}
              {total.entro > 0 && total.salio > 0 && <br className="sm:hidden" />}
              {total.salio > 0 && <span className="sm:ml-3">Salió <Monto valor={total.salio} className="text-tinta" /></span>}
            </span>
          )}
          className={cargando ? 'opacity-60' : ''}
        >
          <ListaMovimientos
            movimientos={filtrados}
            pendientes={aparte}
            porDia
            sinArea={Boolean(f.area)}
            vacio={hayFiltros ? 'Nada coincide con lo que buscás en este mes.' : 'Todavía no hay movimientos en este mes.'}
          />
        </Seccion>

        {f.q.trim() && !otrosDelMes && (
          <button type="button" className="boton-secundario w-full md:w-auto" onClick={buscarEnOtros} disabled={otros === 'cargando'}>
            {otros === 'cargando' ? 'Buscando…' : `Buscar "${f.q.trim()}" también en los otros meses`}
          </button>
        )}
        {f.q.trim() && otrosDelMes && enOtros.length === 0 && (
          <p className="text-chico text-suave">En los otros meses tampoco hay nada que coincida.</p>
        )}
        {f.q.trim() && otrosDelMes && enOtros.map(([clave, lista]) => (
          <Seccion key={clave} titulo={`${nombreMes(clave)} de ${clave.slice(0, 4)}: ${lista.length} ${lista.length === 1 ? 'movimiento' : 'movimientos'}`}>
            <ListaMovimientos movimientos={lista} porDia sinArea={Boolean(f.area)} />
          </Seccion>
        ))}
      </div>
    </>
  )
}

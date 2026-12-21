import { useState } from 'react'
import { Eye, EyeOff, Pencil, Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { Campo, Hoja, PuntoArea, Segmentado, Tarjeta } from '../components/ui.jsx'
import { AREA, AREAS_CON_INGRESOS, AREAS_DE_CARGA, usaCamiones } from '../lib/areas.js'

// Las de Camiones no se tocan acá: las maneja Mis Cargas, y cambiarlas
// dejaría sin categoría lo que llega de allá.
// Es una función porque el nombre del negocio cambia según el hogar.
const opcionesArea = () => AREAS_DE_CARGA.map((a) => ({ valor: a, nombre: AREA[a].nombre, area: a }))
const OPCIONES_TIPO = [
  { valor: 'gasto', nombre: 'Gastos' },
  { valor: 'ingreso', nombre: 'Ingresos' },
]

function FormCategoria({ categoria, area, tipo, onCerrar }) {
  const crearCategoria = useStore((s) => s.crearCategoria)
  const guardarCategoria = useStore((s) => s.guardarCategoria)
  const borrarCategoria = useStore((s) => s.borrarCategoria)
  const avisar = useStore((s) => s.avisar)
  const [nombre, setNombre] = useState(categoria?.nombre ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState(null)

  async function hacer(accion, aviso) {
    setOcupado(true)
    setError(null)
    try {
      const r = await accion()
      avisar(typeof aviso === 'function' ? aviso(r) : aviso)
      onCerrar()
    } catch (e) {
      setError(e.message)
      setOcupado(false)
    }
  }

  function guardar(e) {
    e.preventDefault()
    if (!nombre.trim()) return setError('Poné un nombre.')
    return hacer(
      () => (categoria ? guardarCategoria(categoria.id, { nombre: nombre.trim() }) : crearCategoria({ area, tipo, nombre })),
      categoria ? 'Cambios guardados' : 'Categoría agregada',
    )
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {!categoria && (
        <p className="text-chico text-suave">
          Va a aparecer al cargar un {tipo} de {AREA[area].nombre.toLowerCase()}.
        </p>
      )}
      <Campo etiqueta="Nombre">
        <input className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={40} placeholder="Ej.: Veterinario" autoFocus />
      </Campo>
      {error && <p role="alert" className="text-base text-negativo">{error}</p>}
      <button type="submit" className="boton-primario w-full py-3.5" disabled={ocupado}>Guardar</button>
      {categoria && !categoria.clave && (
        confirmar ? (
          <div className="space-y-2">
            <p className="text-chico text-suave">Si ya tiene movimientos cargados no se borra: se esconde, y lo cargado queda como está.</p>
            <div className="flex gap-3">
              <button type="button" className="boton-secundario flex-1" onClick={() => setConfirmar(false)}>No</button>
              <button
                type="button"
                className="boton-peligro flex-1"
                disabled={ocupado}
                onClick={() => hacer(() => borrarCategoria(categoria.id), (r) => (r === 'escondida' ? 'Tenía movimientos: quedó escondida' : 'Categoría borrada'))}
              >
                Sí, borrar
              </button>
            </div>
          </div>
        ) : <button type="button" className="boton-peligro w-full" onClick={() => setConfirmar(true)}>Borrar</button>
      )}
    </form>
  )
}

export default function Categorias() {
  const categorias = useStore((s) => s.categorias)
  const guardarCategoria = useStore((s) => s.guardarCategoria)
  const avisar = useStore((s) => s.avisar)
  const [area, setArea] = useState('casa')
  const [tipo, setTipo] = useState('gasto')
  const [hoja, setHoja] = useState(null) // { categoria } | { nueva: true }

  const lista = categorias.filter((c) => c.area === area && c.tipo === tipo)
  const visibles = lista.filter((c) => c.activa)
  const escondidas = lista.filter((c) => !c.activa)

  async function alternar(c) {
    try {
      await guardarCategoria(c.id, { activa: !c.activa })
    } catch (e) {
      avisar(e.message, 'error')
    }
  }

  const fila = (c) => (
    <li key={c.id} className="flex items-center gap-2 py-2.5">
      <PuntoArea area={c.area} />
      <span className={`min-w-0 flex-1 break-words text-base ${c.activa ? '' : 'text-suave'}`}>{c.nombre}</span>
      <button type="button" className="rounded-lg p-2 text-suave hover:bg-fondo" aria-label={`Cambiar el nombre de ${c.nombre}`} onClick={() => setHoja({ categoria: c })}>
        <Pencil size={17} />
      </button>
      <button
        type="button"
        className="rounded-lg p-2 text-suave hover:bg-fondo"
        aria-label={c.activa ? `Esconder ${c.nombre}` : `Volver a mostrar ${c.nombre}`}
        onClick={() => alternar(c)}
      >
        {c.activa ? <Eye size={17} /> : <EyeOff size={17} />}
      </button>
    </li>
  )

  return (
    <>
      <Encabezado titulo="Categorías" volver="/ajustes" conMes={false} />
      <div className="space-y-4 px-3 py-3 md:max-w-2xl md:px-10 md:py-0">
        <p className="text-base text-suave">
          Son los rubros en los que se ordenan los gastos y los ingresos. Agreguen los que usen y escondan (con el ojo) los que no.
          {usaCamiones() && ' Las categorías de los camiones no aparecen acá: llegan solas desde Mis Cargas.'}
        </p>
        <Segmentado opciones={opcionesArea()} valor={area} onCambio={(a) => { setArea(a); if (!AREAS_CON_INGRESOS.includes(a)) setTipo('gasto') }} etiqueta="Área" />
        {AREAS_CON_INGRESOS.includes(area)
          ? <Segmentado opciones={OPCIONES_TIPO} valor={tipo} onCambio={setTipo} etiqueta="Gastos o ingresos" />
          : <p className="text-chico text-suave">{AREA[area].nombre} solo tiene gastos: no lleva categorías de ingresos.</p>}
        <Tarjeta className="px-5 py-2">
          <ul className="divide-y divide-borde">{visibles.map(fila)}</ul>
          <button type="button" className="boton-fantasma my-2 w-full" onClick={() => setHoja({ nueva: true })}>
            <Plus size={18} /> Agregar una categoría
          </button>
        </Tarjeta>
        {escondidas.length > 0 && (
          <Tarjeta className="px-5 py-3">
            <div className="rotulo">Escondidas</div>
            <ul className="divide-y divide-borde">{escondidas.map(fila)}</ul>
          </Tarjeta>
        )}
      </div>
      <Hoja abierta={Boolean(hoja)} onCerrar={() => setHoja(null)} titulo={hoja?.categoria ? 'Editar categoría' : 'Nueva categoría'}>
        {hoja && <FormCategoria key={hoja.categoria?.id ?? 'nueva'} categoria={hoja.categoria} area={area} tipo={tipo} onCerrar={() => setHoja(null)} />}
      </Hoja>
    </>
  )
}

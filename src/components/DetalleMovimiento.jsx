import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { useStore, quienCargo } from '../store/useStore.js'
import { AREA } from '../lib/areas.js'
import { fechaCorta, fechaLarga, hoy, mesDe, nombreMes } from '../lib/fechas.js'
import { plata } from '../lib/formato.js'
import { tituloMovimiento } from '../lib/textos.js'
import Encabezado from './Encabezado.jsx'
import { Monto, Renglon } from './ui.jsx'

/**
 * Ficha de un movimiento: lo que se tocó en una lista se mira primero, sin
 * riesgo de cambiarlo sin querer. Editar y borrar son pasos aparte. Lo que
 * viene de Mis Cargas se muestra igual, pero sin esos botones.
 */
export default function DetalleMovimiento({ mov, alVolver, alEditar, alBorrar }) {
  const categorias = useStore((s) => s.categorias)
  const cuentas = useStore((s) => s.cuentas)
  const cheques = useStore((s) => s.cheques)
  const personas = useStore((s) => s.personas)
  const miembros = useStore((s) => s.miembros)
  const perfiles = useStore((s) => s.perfiles)

  const deMisCargas = mov.origen === 'mis_cargas'
  const categoria = categorias.find((c) => c.id === mov.categoria_id)
  const cuenta = cuentas.find((c) => c.id === mov.cuenta_id)
  const cheque = mov.cheque_id ? cheques.find((c) => c.id === mov.cheque_id) : null
  const persona = personas.find((p) => p.id === mov.persona_id)
  const otroMes = mov.fecha_compra && mesDe(mov.fecha_compra) !== mesDe(mov.fecha)
  const enTarjeta = Boolean(mov.resumen)

  let medio = cuenta?.nombre ?? null
  if (mov.cheque_id) medio = `Cheque${cheque?.numero ? ` n.º ${cheque.numero}` : ''}${cuenta ? `, ${cuenta.nombre}` : ''}`

  const titulo = deMisCargas ? (categoria?.nombre ?? 'Desde Mis Cargas') : tituloMovimiento(mov, categorias)
  const editar = !deMisCargas && (
    <button type="button" className="boton-fantasma px-2" onClick={alEditar}>
      <Pencil size={16} /> Editar
    </button>
  )

  return (
    <>
      <Encabezado
        titulo={mov.tipo === 'ingreso' ? 'Ingreso' : 'Gasto'}
        onVolver={alVolver}
        conMes={false}
        sinCargar
        accionesCelular={editar}
      />
      <div className="space-y-4 px-3 py-3 md:max-w-xl md:px-10 md:py-0">
        <section className="panel p-4">
          <p className="break-words text-base">{titulo}</p>
          <Monto valor={mov.monto} tipo={mov.tipo} className="mt-1 block text-cifra font-semibold" />
          {mov.moneda === 'USD' && (
            <p className="text-chico text-suave">{plata(mov.monto_original, { moneda: 'USD' })} a {plata(mov.cotizacion)}</p>
          )}
          {otroMes && (
            <p className="mt-2 text-chico text-suave">
              {mov.cheque_id ? 'Cuenta en' : 'Entra en el resumen de'} {nombreMes(mesDe(mov.fecha))}, no en el mes en que se hizo.
            </p>
          )}
        </section>

        <section className="panel divide-y divide-borde px-4 py-1">
          <Renglon nombre={otroMes ? (mov.cheque_id ? 'Se hizo el cheque' : 'Se compró') : 'Fecha'}>{fechaLarga(mov.fecha_compra ?? mov.fecha, true)}</Renglon>
          {otroMes && <Renglon nombre={mov.cheque_id ? 'Se paga' : 'Resumen'}>{enTarjeta ? `${nombreMes(mov.resumen)} de ${mov.resumen.slice(0, 4)}` : fechaCorta(mov.fecha)}</Renglon>}
          <Renglon nombre="Área">{AREA[mov.area]?.nombre}</Renglon>
          <Renglon nombre="Categoría">{categoria?.nombre ?? 'Sin categoría'}</Renglon>
          {medio && <Renglon nombre={mov.tipo === 'ingreso' ? 'Entró en' : 'Se pagó con'}>{medio}</Renglon>}
          {mov.cuotas_total > 1 && <Renglon nombre="Cuota">{mov.cuota_numero} de {mov.cuotas_total}</Renglon>}
          {cheque?.contraparte && <Renglon nombre={mov.tipo === 'ingreso' ? 'Lo dio' : 'Se le dio a'}>{cheque.contraparte}</Renglon>}
          {persona && <Renglon nombre="Persona">{persona.nombre}</Renglon>}
          {mov.patente && <Renglon nombre="Camión">{mov.patente}</Renglon>}
          {mov.grupo_id && <Renglon nombre="Reparto">Es una parte de un gasto repartido entre áreas</Renglon>}
          {mov.nota && !deMisCargas && <Renglon nombre="Nota"><span className="break-words">{mov.nota}</span></Renglon>}
        </section>

        {deMisCargas ? (
          <p className="text-base text-suave">
            Este número viene de Mis Cargas y se actualiza solo. Para cambiarlo, corrijan los viajes allá.{' '}
            <Link to="/area/camiones" className="text-acento underline">Ver Camiones</Link>
          </p>
        ) : (
          <>
            <p className="text-chico text-suave">
              {mov.creado_por ? `Lo cargó ${quienCargo(mov, miembros, perfiles) ?? 'alguien del hogar'}` : 'Se cargó solo'} el {fechaCorta(hoy(new Date(mov.created_at)))}.
            </p>
            {/* En la computadora, Editar va junto a la ficha y no en la otra punta de la pantalla. */}
            <div className="flex flex-wrap items-start gap-3">
              <button type="button" className="boton-secundario hidden md:inline-flex" onClick={alEditar}>
                <Pencil size={16} /> Editar
              </button>
              <Borrar mov={mov} alBorrar={alBorrar} />
            </div>
          </>
        )}
      </div>
    </>
  )
}

/** Borrar pide confirmación; en una cuota o una parte, deja elegir cuánto. */
function Borrar({ mov, alBorrar }) {
  const borrarMovimiento = useStore((s) => s.borrarMovimiento)
  const avisar = useStore((s) => s.avisar)
  const [confirmar, setConfirmar] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState(null)

  async function borrar(todo) {
    setBorrando(true)
    setError(null)
    try {
      await borrarMovimiento(mov, { todo })
      avisar(mov.cheque_id ? 'Cheque borrado' : todo ? 'Borrado completo' : 'Movimiento borrado')
      alBorrar()
    } catch (err) {
      setError(err.message)
      setBorrando(false)
    }
  }

  if (!confirmar) {
    return <button type="button" className="boton-peligro" onClick={() => setConfirmar(true)}>Borrar movimiento</button>
  }
  return (
    <div className="space-y-2 md:max-w-md">
      {error && <p role="alert" className="text-base text-negativo">{error}</p>}
      {mov.cheque_id ? (
        <button type="button" className="boton-peligro w-full" onClick={() => borrar(false)} disabled={borrando}>
          {mov.tipo === 'ingreso' ? 'Sí, borrar el cheque y su ingreso' : 'Sí, borrar el cheque y lo que pagó'}
        </button>
      ) : (
        <>
          <button type="button" className="boton-peligro w-full" onClick={() => borrar(false)} disabled={borrando}>
            {mov.compra_id ? 'Borrar solo esta cuota' : mov.grupo_id ? 'Borrar solo esta parte' : 'Sí, borrar'}
          </button>
          {(mov.compra_id || mov.grupo_id) && (
            <button type="button" className="boton-peligro w-full" onClick={() => borrar(true)} disabled={borrando}>
              {mov.compra_id ? 'Borrar la compra entera, con todas sus cuotas (también las de resúmenes que ya pasaron)' : 'Borrar el gasto entero, en todas las áreas'}
            </button>
          )}
        </>
      )}
      <button type="button" className="boton-secundario w-full" onClick={() => setConfirmar(false)}>No, dejarlo</button>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { FormPlata } from '../components/PlataCamiones.jsx'
import { AREA, AREAS_CON_INGRESOS, AREAS_DE_CARGA, conArticulo, negocio, usaCamiones } from '../lib/areas.js'
import { fechaCorta, hoy, nombreMes, sumarMeses, tituloMes } from '../lib/fechas.js'
import { formatearEntrada, leerMonto, montoAEntrada, plata, plataExacta } from '../lib/formato.js'
import { Chips, Interruptor, Monto, Rotulo, Segmentado } from '../components/ui.jsx'
import Comprobantes from '../components/Comprobantes.jsx'
import DetalleMovimiento from '../components/DetalleMovimiento.jsx'
import { Reparto, SelectorMedio } from '../components/Medios.jsx'
import PagoEnPartes from '../components/PagoEnPartes.jsx'
import { faltaEnPartes, parteNueva, partesParaGuardar } from '../lib/pagoEnPartes.js'
import { recientesParaRepetir, usoDeCategorias } from '../lib/calculos.js'
import { esTarjeta, montosDelPago, partesDeReparto, planDeCuotas, repartoValido, resumenDe, resumenVigente } from '../lib/cuentas.js'
import { FUNCIONES } from '../lib/funciones.js'
import { guardarUltimos, leerUltimos } from '../lib/ultimos.js'

const opcionDeArea = (a) => ({ valor: a, nombre: AREA[a].nombre, area: a })
const OPCIONES_TIPO = [
  { valor: 'gasto', nombre: 'Gasto' },
  { valor: 'ingreso', nombre: 'Ingreso' },
]
const CUOTAS_RAPIDAS = [1, 3, 6, 12, 18]

/** 'enero, febrero y marzo' */
function listaDeMeses(resumenes) {
  const nombres = resumenes.map((r) => nombreMes(r))
  if (nombres.length <= 1) return nombres.join('')
  // Si cruza de año se aclara cuál, para que "de febrero a enero" se entienda.
  const conAnio = (r) => `${nombreMes(r)} de ${r.slice(0, 4)}`
  const cruza = resumenes[0].slice(0, 4) !== resumenes.at(-1).slice(0, 4)
  if (nombres.length > 4) return cruza ? `de ${conAnio(resumenes[0])} a ${conAnio(resumenes.at(-1))}` : `de ${nombres[0]} a ${nombres.at(-1)}`
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`
}

/** Cargar o editar un gasto o un ingreso, en una sola pantalla. */
export default function NuevoMovimiento() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const movimientos = useStore((s) => s.movimientos)
  const consultar = useStore((s) => s.consultarMovimientos)
  const enMemoria = id ? movimientos.find((m) => m.id === id) : null
  // Si es de otro mes no está en memoria: se busca en la base.
  const [buscado, setBuscado] = useState({ id: null, mov: undefined })

  useEffect(() => {
    if (!id || enMemoria) return
    let vigente = true
    consultar({ eq: { id } })
      .then((filas) => vigente && setBuscado({ id, mov: filas[0] ?? null }))
      .catch(() => vigente && setBuscado({ id, mov: null }))
    return () => { vigente = false }
  }, [id, enMemoria, consultar])

  // Mientras se guarda, la lista se recarga: se conserva lo último que se vio.
  const existente = !id ? null : enMemoria ?? (buscado.id === id ? buscado.mov : undefined)

  if (id && existente === undefined) return <div className="p-8 text-suave">Cargando…</div>
  if (id && !existente) {
    return (
      <div className="p-8">
        <p>No encontramos ese movimiento. Puede que lo hayan borrado.</p>
        <Link to="/movimientos" className="boton-secundario mt-4">Volver a movimientos</Link>
      </div>
    )
  }
  // Si se entró directo (sin historial dentro de la app), volver atrás
  // sacaría a la persona de la app.
  const directo = ubicacion.key === 'default'
  if (existente && (existente.origen === 'mis_cargas' || params.get('editar') !== '1')) {
    const volver = () => (directo ? navegar('/movimientos') : navegar(-1))
    return (
      <DetalleMovimiento
        mov={existente}
        alVolver={volver}
        alBorrar={volver}
        alEditar={() => navegar(`/movimiento/${existente.id}?editar=1`)}
      />
    )
  }
  return (
    <Formulario
      key={existente?.id ?? 'nuevo'}
      existente={existente}
      tipoInicial={params.get('tipo') === 'ingreso' ? 'ingreso' : 'gasto'}
      areaInicial={AREAS_DE_CARGA.includes(params.get('area')) ? params.get('area') : null}
      cuentaInicial={params.get('cuenta')}
      conChequeInicial={params.get('cheque') === '1'}
      deCamionesInicial={!existente && usaCamiones() && params.get('tipo') === 'ingreso' && params.get('area') === 'camiones'}
      compraAnterior={params.get('anterior') === '1'}
      // Al editar se vuelve a la ficha; al cargar, a donde estaban.
      alTerminar={() => {
        if (!directo) navegar(-1)
        else navegar(existente ? `/movimiento/${existente.id}` : '/', { replace: true })
      }}
    />
  )
}

function Formulario({ existente, tipoInicial, areaInicial, cuentaInicial, conChequeInicial, deCamionesInicial, compraAnterior, alTerminar }) {
  const categorias = useStore((s) => s.categorias)
  const conceptos = useStore((s) => s.conceptos)
  const personas = useStore((s) => s.personas)
  const movimientos = useStore((s) => s.movimientos)
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const configuracion = useStore((s) => s.configuracion)
  const guardarMovimiento = useStore((s) => s.guardarMovimiento)
  const guardarEnPartes = useStore((s) => s.guardarEnPartes)
  const crearCategoria = useStore((s) => s.crearCategoria)
  const subirComprobantes = useStore((s) => s.subirComprobantes)
  const avisar = useStore((s) => s.avisar)
  const usuarioId = useStore((s) => s.usuario?.id)

  const editando = Boolean(existente)
  // Un gasto arranca siempre igual, en Casa y en Efectivo: si recordara lo de
  // la última carga, un gasto de la casa cargado apurado quedaría en el estudio
  // o en la tarjeta. Para un ingreso sí se recuerda dónde entró la última vez.
  const [ultimos] = useState(() => leerUltimos(usuarioId))
  const cuentaDeEntrada = cuentas.find((c) => c.id === (existente?.cuenta_id ?? cuentaInicial))
  const usaDolares = Boolean(configuracion?.usa_dolares) || cuentas.some((c) => c.moneda === 'USD')

  const [tipo, setTipo] = useState(existente?.tipo ?? (esTarjeta(cuentaDeEntrada) ? 'gasto' : tipoInicial))
  // Un cobro de los camiones no es un ingreso nuevo (el flete ya llega de Mis
  // Cargas): se anota a qué cuenta entró, con el mismo formulario que en Camiones.
  const [deCamiones, setDeCamiones] = useState(Boolean(deCamionesInicial))
  const mesVisto = useStore((s) => s.mes)
  const [area, setArea] = useState(() => {
    if (existente) return existente.area
    const elegida = areaInicial ?? 'casa'
    // Un ingreso nuevo siempre es del estudio.
    return tipoInicial === 'ingreso' && !esTarjeta(cuentaDeEntrada) && !AREAS_CON_INGRESOS.includes(elegida) ? AREAS_CON_INGRESOS[0] : elegida
  })
  const cuentaDeSiempre = (queTipo) => {
    if (queTipo === 'gasto') return cuentas.find((x) => x.tipo === 'efectivo' && x.moneda === 'ARS' && x.activa)?.id ?? null
    const c = cuentas.find((x) => x.id === ultimos[queTipo] && x.activa && x.moneda === 'ARS')
    return c && !(queTipo === 'ingreso' && esTarjeta(c)) ? c.id : null
  }
  const [moneda, setMoneda] = useState(existente?.moneda ?? (cuentaDeEntrada?.moneda === 'USD' ? 'USD' : 'ARS'))
  const [montoTexto, setMontoTexto] = useState(existente
    ? montoAEntrada(existente.moneda === 'USD' ? existente.monto_original : existente.monto) : '')
  const [cotizacionTexto, setCotizacionTexto] = useState(
    montoAEntrada(existente?.cotizacion ?? configuracion?.cotizacion_usd ?? 0).replace(/^0$/, ''))
  const [categoriaId, setCategoriaId] = useState(existente?.categoria_id ?? null)
  const [personaId, setPersonaId] = useState(existente?.persona_id ?? null)
  const [patente, setPatente] = useState(existente?.patente ?? '')
  // En una compra con tarjeta o un cheque, la fecha que se muestra es la del
  // día en que se hizo, no la del mes en que cuenta.
  const [fecha, setFecha] = useState(existente?.fecha_compra ?? existente?.fecha ?? hoy())
  const [nota, setNota] = useState(existente?.nota ?? '')
  const [conceptoId, setConceptoId] = useState(existente?.concepto_deducible_id ?? null)
  const [medio, setMedio] = useState({
    cuentaId: cuentaDeEntrada?.id ?? (editando || conChequeInicial || cuentaInicial ? null : cuentaDeSiempre(tipoInicial)),
    cheque: Boolean(existente?.cheque_id) || (!editando && conChequeInicial),
  })
  const [cuotasTexto, setCuotasTexto] = useState('1')
  const [planZ, setPlanZ] = useState(false)
  const [anterior, setAnterior] = useState(!editando && compraAnterior)
  const [pagadasTexto, setPagadasTexto] = useState('')
  const [resumenElegido, setResumenElegido] = useState(existente?.resumen ?? null)
  const [cheque, setCheque] = useState({ numero: '', fecha_pago: '', contraparte: '', banco: '' })
  const [reparto, setReparto] = useState({ activo: false, areas: {} })
  // Pagar en partes: un gasto pagado con varios medios (ver PagoEnPartes).
  const [partesPago, setPartesPago] = useState(null)
  const [repetir, setRepetir] = useState(false)
  const [automatico, setAutomatico] = useState(false)
  const [archivos, setArchivos] = useState([])
  const [nuevaCategoria, setNuevaCategoria] = useState(null) // null = cerrado, texto = escribiendo
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [masOpciones, setMasOpciones] = useState(editando)
  const [todasCategorias, setTodasCategorias] = useState(false)
  const montoRef = useRef(null)

  const enPartes = Boolean(partesPago)
  const cuenta = enPartes ? null : cuentas.find((c) => c.id === medio.cuentaId) ?? null
  const tarjeta = !medio.cheque && esTarjeta(cuenta) ? cuenta : null
  const enDolares = moneda === 'USD'
  // Solo en un gasto nuevo y en pesos (las partes no se pasan a dólares).
  const puedeEnPartes = !editando && tipo === 'gasto' && !enDolares

  function pagarEnPartes(activo) {
    if (activo) {
      setPartesPago([parteNueva(medio), parteNueva()])
      setRepetir(false)
    } else {
      // Al volver a un solo medio queda el de la primera parte.
      if (partesPago?.[0]) setMedio(partesPago[0].medio)
      setPartesPago(null)
    }
  }
  // Lo que ya está en una tarjeta o en un cheque no cambia de medio de pago.
  const medioFijo = editando && Boolean(existente.resumen || existente.cheque_id)

  useEffect(() => {
    if (!editando) montoRef.current?.focus({ preventScroll: true })
  }, [editando])

  // Las que más usan, primero: la que buscan suele estar arriba.
  const uso = useMemo(() => usoDeCategorias(movimientos), [movimientos])
  const opcionesCategoria = useMemo(() => categorias
    .filter((c) => c.area === area && c.tipo === tipo && (c.activa || c.id === categoriaId))
    // Lo de Mis Cargas lo carga solo la sincronización.
    .filter((c) => c.clave !== 'mis_cargas' || c.id === categoriaId)
    .sort((a, b) => (uso.get(b.id)?.veces ?? 0) - (uso.get(a.id)?.veces ?? 0) || a.orden - b.orden)
    .map((c) => ({ valor: c.id, nombre: c.nombre })), [categorias, area, tipo, categoriaId, uso])

  // De entrada, solo las seis que más usan; la elegida no se esconde nunca.
  const hayMasCategorias = opcionesCategoria.length > 7
  const categoriasVisibles = !hayMasCategorias || todasCategorias
    ? opcionesCategoria
    : opcionesCategoria.filter((c, i) => i < 6 || c.valor === categoriaId)

  const recientes = useMemo(() => (editando ? [] : recientesParaRepetir(movimientos, 4)), [movimientos, editando])

  const original = leerMonto(montoTexto)
  const cotizacion = leerMonto(cotizacionTexto)
  // El resumen se arma siempre en pesos.
  const monto = enDolares ? (original && cotizacion ? Math.round(original * cotizacion * 100) / 100 : null) : original

  const cuotas = Math.min(120, Math.max(1, parseInt(cuotasTexto, 10) || 1))
  const pagadas = anterior && cuotas > 1 ? Math.min(cuotas - 1, Math.max(0, parseInt(pagadasTexto, 10) || 0)) : 0
  // Una compra de antes sigue en el resumen que está por venir; una de hoy,
  // en el que le toca por la fecha.
  const resumenSugerido = tarjeta && fecha ? (anterior ? resumenVigente(tarjeta, hoy()) : resumenDe(fecha, tarjeta)) : null
  const primerResumen = tarjeta ? resumenElegido ?? resumenSugerido : null
  const plan = tarjeta && monto && primerResumen && tipo === 'gasto' && !editando
    ? planDeCuotas({ monto, cuotas, pagadas, primerResumen, tarjeta }) : null
  const opcionesResumen = resumenSugerido
    ? [...new Set([-1, 0, 1, 2, 3].map((n) => sumarMeses(resumenSugerido, n)).concat(primerResumen))].sort()
    : []

  function repetirMovimiento(m) {
    setTipo(m.tipo)
    setArea(m.area)
    setCategoriaId(m.categoria_id)
    setMoneda(m.moneda ?? 'ARS')
    setMontoTexto(montoAEntrada(m.moneda === 'USD' ? m.monto_original : m.monto))
    setNota(m.nota ?? '')
    setPersonaId(m.persona_id ?? null)
    setPatente(m.patente ?? '')
    setConceptoId(m.concepto_deducible_id ?? null)
    const c = cuentas.find((x) => x.id === m.cuenta_id && x.activa)
    setMedio({ cuentaId: c?.id ?? null, cheque: false })
    setResumenElegido(null)
    setFecha(hoy())
  }

  const categoria = categorias.find((c) => c.id === categoriaId)
  const esSueldo = categoria && ['sueldo', 'aguinaldo'].includes(categoria.clave)
  const personasDelArea = personas.filter((p) => p.area === area && (p.activa || p.id === personaId))
  const patentesConocidas = [...new Set(movimientos.map((m) => m.patente).filter(Boolean))].sort()

  function cambiarArea(nueva) {
    setArea(nueva)
    setCategoriaId(null)
    setPersonaId(null)
    setReparto({ activo: false, areas: {} })
  }

  function cambiarTipo(nuevo) {
    setTipo(nuevo)
    if (nuevo === 'gasto') setDeCamiones(false)
    // Los ingresos son del estudio: la casa solo tiene gastos.
    if (nuevo === 'ingreso' && !AREAS_CON_INGRESOS.includes(area)) {
      setArea(AREAS_CON_INGRESOS[0])
      setReparto({ activo: false, areas: {} })
    }
    setCategoriaId(null)
    setPersonaId(null)
    if (nuevo === 'ingreso') {
      setRepetir(false)
      setReparto({ activo: false, areas: {} })
      setPartesPago(null)
    }
    // Cada tipo arranca con su cuenta de siempre: lo que se cobra no suele entrar por donde se paga.
    if (!editando && !medio.cheque && !cuentaInicial) setMedio({ cuentaId: cuentaDeSiempre(nuevo), cheque: false })
    else if (nuevo === 'ingreso' && esTarjeta(cuenta)) setMedio({ cuentaId: null, cheque: false })
  }

  function cambiarMoneda(nueva) {
    setMoneda(nueva)
    // Las cuentas son de una sola moneda: la elegida deja de servir.
    if (cuenta && !esTarjeta(cuenta) && cuenta.moneda !== nueva) setMedio({ cuentaId: null, cheque: false })
    if (nueva === 'USD') {
      setMedio((m) => ({ ...m, cheque: false }))
      setPartesPago(null)
    }
  }

  function cambiarMedio(nuevo) {
    setMedio(nuevo)
    setResumenElegido(null)
    const c = cuentas.find((x) => x.id === nuevo.cuentaId)
    if (!esTarjeta(c) || nuevo.cheque) setCuotasTexto('1')
    // El Plan Z es de Naranja: al pasar a otra tarjeta no puede quedar marcado.
    if (!esTarjeta(c) || nuevo.cheque || !/naranja/i.test(`${c.nombre} ${c.banco ?? ''}`)) setPlanZ(false)
    if (nuevo.cheque) setRepetir(false)
  }

  function elegirCategoria(idCat) {
    setCategoriaId(idCat)
    setError(null)
    const cat = categorias.find((c) => c.id === idCat)
    // El concepto deducible se sugiere según la categoría; se puede cambiar.
    if (!editando || !conceptoId) setConceptoId(cat?.concepto_deducible_id ?? null)
    if (cat && ['sueldo', 'aguinaldo'].includes(cat.clave)) {
      const delArea = personas.filter((p) => p.area === area && p.activa)
      if (delArea.length === 1) {
        setPersonaId(delArea[0].id)
        if (!leerMonto(montoTexto) && cat.clave === 'sueldo') setMontoTexto(montoAEntrada(delArea[0].sueldo_mensual))
      }
    } else {
      setPersonaId(null)
    }
  }

  async function agregarCategoria() {
    const nombre = (nuevaCategoria ?? '').trim()
    if (!nombre) return setNuevaCategoria(null)
    try {
      const creada = await crearCategoria({ area, tipo, nombre })
      setCategoriaId(creada.id)
      setNuevaCategoria(null)
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (!original || original <= 0) return setError('Escribí el monto.')
    if (enDolares && !(cotizacion > 0)) return setError('Escribí a cuánto estaba el dólar ese día.')
    if (!categoriaId) return setError('Elegí una categoría.')
    if (!fecha) { setMasOpciones(true); return setError('Elegí la fecha.') }
    const partes = !editando && tipo === 'gasto' ? partesDeReparto({ area, categoriaId, reparto }) : null
    if (reparto.activo && tipo === 'gasto' && !editando) {
      setMasOpciones(true)
      if (!partes) return setError('Para repartir, poné qué porcentaje va a otra área (o apagá "Repartir").')
      if (!repartoValido(partes)) return setError('Revisá el reparto: cada área necesita su categoría, y el área principal tiene que quedarse con una parte (las otras no pueden sumar 100 % o más).')
    }
    if (enPartes) return guardarPartes(partes)
    let datosCheque = null
    if (medio.cheque && !editando) {
      if (tipo === 'gasto' && (!cuenta || cuenta.tipo !== 'banco')) return setError('Elegí de qué cuenta de banco es el cheque.')
      if (!cheque.fecha_pago) return setError(tipo === 'gasto' ? 'Poné para qué fecha es el cheque.' : 'Poné desde qué fecha se puede cobrar el cheque.')
      datosCheque = cheque
    }
    setGuardando(true)
    try {
      const guardado = await guardarMovimiento({
        tipo, area, categoria_id: categoriaId, monto, fecha,
        nota: planZ && tienePlanZ && cuotas === 3 ? (nota.trim() ? `${nota.trim()} (Plan Z)` : 'Plan Z') : nota,
        moneda, monto_original: enDolares ? original : null, cotizacion: enDolares ? cotizacion : null,
        cuenta_id: medio.cheque && tipo === 'ingreso' ? null : medio.cuentaId,
        cuotas, cuotas_pagadas: pagadas, primer_resumen: primerResumen,
        cheque: datosCheque,
        reparto: partes,
        persona_id: esSueldo ? personaId : null,
        patente: area === 'camiones' || partes?.some((p) => p.area === 'camiones') ? patente : null,
        concepto_deducible_id: conceptoId,
        repetir: !editando && tipo === 'gasto' && repetir,
        automatico: repetir && automatico,
        existente,
      }, existente?.id)
      if (archivos.length) {
        try {
          await subirComprobantes(guardado.id, archivos)
        } catch (err) {
          avisar(`Se guardó, pero no se pudo subir el comprobante: ${err.message}`, 'error')
          alTerminar()
          return
        }
      }
      if (!editando && !medio.cheque) guardarUltimos(usuarioId, { area, tipo, cuentaId: medio.cuentaId })
      if (editando) avisar('Cambios guardados')
      else if (tarjeta) {
        const meses = [...new Set(guardado.filas.map((f) => f.resumen))].sort()
        avisar(meses.length > 1
          ? `Guardado en ${meses.length} cuotas: ${listaDeMeses(meses)}`
          : `Guardado: entra en el resumen de ${nombreMes(meses[0])} de ${tarjeta.nombre}`)
      } else if (datosCheque) {
        avisar(`Cheque guardado: cuenta para ${nombreMes(datosCheque.fecha_pago.slice(0, 7))}`)
      } else avisar(tipo === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado')
      alTerminar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  async function guardarPartes(reparticion) {
    const { montos, error: errorMontos } = montosDelPago(monto, partesPago.map((p) => leerMonto(p.montoTexto)))
    if (errorMontos) return setError(errorMontos)
    const falta = faltaEnPartes(partesPago, cuentas)
    if (falta) return setError(falta)
    setGuardando(true)
    try {
      const guardado = await guardarEnPartes({
        tipo, area, categoria_id: categoriaId, fecha, nota, moneda: 'ARS',
        reparto: reparticion,
        persona_id: esSueldo ? personaId : null,
        patente: area === 'camiones' || reparticion?.some((p) => p.area === 'camiones') ? patente : null,
        concepto_deducible_id: conceptoId,
      }, partesParaGuardar(partesPago, montos, cuentas))
      if (archivos.length) {
        try {
          await subirComprobantes(guardado.id, archivos)
        } catch (err) {
          avisar(`Se guardó, pero no se pudo subir el comprobante: ${err.message}`, 'error')
          alTerminar()
          return
        }
      }
      avisar(`Gasto guardado en ${partesPago.length} partes`)
      alTerminar()
    } catch (err) {
      setError(err.message)
      setGuardando(false)
    }
  }

  const titulo = editando
    ? (tipo === 'gasto' ? 'Editar gasto' : 'Editar ingreso')
    : (tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso')

  const simbolo = enDolares ? 'US$' : '$'
  // El Plan Z es de Naranja: se ofrece solo en esas tarjetas.
  const tienePlanZ = Boolean(tarjeta) && /naranja/i.test(`${tarjeta.nombre} ${tarjeta.banco ?? ''}`)
  const disponibleTarjeta = tarjeta && tarjeta.limite !== null && tarjeta.limite !== undefined
    ? Number(tarjeta.limite) - (saldos[tarjeta.id]?.saldo ?? 0) : null
  // Camiones aparece solo si se está corrigiendo algo que ya estaba cargado ahí.
  // En un ingreso, solo el estudio (más el área que ya tenía, si se está corrigiendo uno viejo).
  const opcionesArea = [...new Set([
    ...(tipo === 'ingreso' ? AREAS_CON_INGRESOS : AREAS_DE_CARGA),
    ...(existente && (existente.area === 'camiones' || tipo === 'ingreso') ? [existente.area] : []),
  ])].map(opcionDeArea)
  const resumenOpciones = [
    fecha === hoy() ? 'Hoy' : fechaCorta(fecha),
    repetir ? 'todos los meses' : null,
    reparto.activo ? 'repartido con otra área' : null,
  ].filter(Boolean).join(' · ')

  const encabezado = (
    <header className="sticky top-0 z-30 grid min-h-[3.5rem] grid-cols-[1fr_auto_1fr] items-center border-b border-borde bg-papel px-3 pt-[env(safe-area-inset-top)] md:static md:mb-6 md:min-h-0 md:border-0 md:p-0">
      <button type="button" onClick={alTerminar} className="mr-2 min-h-[2.75rem] justify-self-start px-2 text-base text-suave">Cancelar</button>
      {editando ? <h1 className="text-titulo font-semibold md:text-cifra">{titulo}</h1> : (
        <>
          <h1 className="sr-only">{titulo}</h1>
          <div className="inline-flex gap-1.5">
            {OPCIONES_TIPO.map((o) => (
              <button
                key={o.valor}
                type="button"
                aria-pressed={tipo === o.valor}
                onClick={() => cambiarTipo(o.valor)}
                className={`chip px-4 ${tipo === o.valor ? 'elegido' : 'sin-elegir'}`}
              >
                {o.nombre}
              </button>
            ))}
          </div>
        </>
      )}
      <span />
    </header>
  )
  const eligeDeDonde = !editando && tipo === 'ingreso' && usaCamiones()
  const deDonde = eligeDeDonde && (
    <div>
      <Rotulo className="mb-2">¿De dónde viene la plata?</Rotulo>
      <Segmentado
        opciones={[...AREAS_CON_INGRESOS, 'camiones'].map(opcionDeArea)}
        valor={deCamiones ? 'camiones' : area}
        onCambio={(v) => (v === 'camiones' ? setDeCamiones(true) : (setDeCamiones(false), cambiarArea(v)))}
        etiqueta="De dónde viene la plata"
      />
    </div>
  )

  if (eligeDeDonde && deCamiones) {
    return (
      <div className="min-h-screen bg-papel md:min-h-0 md:px-10 md:py-8">
        <div className="mx-auto md:max-w-xl">
          {encabezado}
          <div className="space-y-6 px-4 py-4 md:panel md:p-6">
            {deDonde}
            <FormPlata
              sentido="entro"
              mes={mesVisto}
              medioInicial={medio.cheque ? 'cheque' : 'cuenta'}
              cuentaInicial={medio.cuentaId ?? undefined}
              montoInicial={enDolares ? '' : montoTexto}
              onCerrar={alTerminar}
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-papel md:min-h-0 md:px-10 md:py-8">
      {/* El aviso de lo que falta se va apenas se corrige algo: si quedara, parecería que sigue mal. */}
      <form onSubmit={guardar} onInput={() => error && setError(null)} className="mx-auto md:max-w-xl">
        {encabezado}

        <div className="space-y-6 px-4 py-4 md:panel md:p-6">
          {editando && (existente.compra_id || existente.grupo_id || existente.pago_id) && (
            <p className="border-l border-control pl-3 text-chico text-suave">
              {existente.compra_id && `Es la cuota ${existente.cuota_numero} de ${existente.cuotas_total} de una compra. `}
              {existente.grupo_id && 'Es una parte de un gasto repartido entre áreas. '}
              {existente.pago_id && 'Es una parte de un gasto pagado en partes. '}
              Lo que cambies acá vale solo para esta fila.
            </p>
          )}

          {deDonde}
          <div>
            <label className="block">
              <span className="rotulo mb-1 block">{tipo === 'gasto' ? '¿Cuánto fue?' : '¿Cuánto entró?'}</span>
              <span className="flex items-baseline gap-2 border-b border-control pb-1">
              <span className="text-cifra font-semibold text-suave">{simbolo}</span>
              <input
                ref={montoRef}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={montoTexto}
                onChange={(e) => setMontoTexto(formatearEntrada(e.target.value, montoTexto))}
                className="num min-w-0 flex-1 bg-transparent text-cifra font-semibold text-tinta placeholder:text-control focus:outline-none"
              />
              </span>
            </label>
            {usaDolares && (
              <div className="mt-2 flex flex-col items-start gap-2">
                <div className="inline-flex gap-1.5" role="radiogroup" aria-label="Moneda">
                  {[['ARS', 'Pesos'], ['USD', 'Dólares']].map(([valor, nombre]) => (
                    <button
                      key={valor}
                      type="button"
                      role="radio"
                      aria-checked={moneda === valor}
                      disabled={medioFijo}
                      onClick={() => cambiarMoneda(valor)}
                      className={`chip px-4 ${moneda === valor ? 'elegido' : 'sin-elegir'}`}
                    >
                      {nombre}
                    </button>
                  ))}
                </div>
                {enDolares && (
                  <label className="flex items-center gap-2 text-base text-suave">
                    Dólar a $
                    <input
                      className="campo num w-28 py-1.5 text-right"
                      inputMode="decimal"
                      aria-label="Cotización del dólar en pesos"
                      placeholder="0"
                      value={cotizacionTexto}
                      onChange={(e) => setCotizacionTexto(formatearEntrada(e.target.value, cotizacionTexto))}
                    />
                    {monto ? <span className="num">= {plata(monto)}</span> : null}
                  </label>
                )}
              </div>
            )}
          </div>

          {eligeDeDonde ? null : opcionesArea.length > 1 ? (
            <div>
              <Rotulo className="mb-2">{tipo === 'gasto' ? '¿De qué es el gasto?' : '¿De dónde entra?'}</Rotulo>
              <Segmentado opciones={opcionesArea} valor={area} onCambio={cambiarArea} etiqueta="Área" />
            </div>
          ) : (
            <p className="text-chico text-suave">
              Es un ingreso {negocio('de')}. {AREAS_DE_CARGA.includes('extra') ? `La casa y ${conArticulo('extra')} no tienen` : 'La casa no tiene'} ingresos.
            </p>
          )}
          <div>
            <Rotulo className="mb-2.5">Categoría{hayMasCategorias && !todasCategorias ? ' · las que más usan' : ''}</Rotulo>
            <Chips opciones={categoriasVisibles} valor={categoriaId} onCambio={elegirCategoria} color={area} />
            {hayMasCategorias && (
              <button type="button" className="boton-fantasma mr-5 mt-1" onClick={() => setTodasCategorias(!todasCategorias)}>
                {todasCategorias ? 'Ver menos' : `Ver las ${opcionesCategoria.length} categorías`}
              </button>
            )}
            {nuevaCategoria === null ? (
              <button type="button" className="boton-fantasma mt-1" onClick={() => setNuevaCategoria('')}>
                Nueva categoría
              </button>
            ) : (
              <div className="mt-2 flex gap-2">
                <input
                  className="campo flex-1 py-2"
                  autoFocus
                  maxLength={40}
                  aria-label="Nombre de la categoría nueva"
                  placeholder={`Nueva categoría de ${AREA[area].nombre}`}
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarCategoria() } }}
                />
                <button type="button" className="boton-secundario" onClick={agregarCategoria}>Agregar</button>
              </div>
            )}
          </div>

          {esSueldo && personasDelArea.length > 0 && (
            <div>
              <Rotulo className="mb-2.5">Persona</Rotulo>
              <Chips
                opciones={personasDelArea.map((p) => ({ valor: p.id, nombre: p.nombre, deseleccionable: true }))}
                valor={personaId}
                onCambio={setPersonaId}
                color={area}
              />
            </div>
          )}

          {!enPartes && <SelectorMedio tipo={tipo} moneda={moneda} valor={medio} onCambio={cambiarMedio} fijarCuenta={medioFijo} sinCheque={editando} />}
          {puedeEnPartes && (
            <div className={`flex min-h-[2.75rem] items-center justify-between gap-3 ${enPartes ? '' : '-mt-3'}`}>
              <span>
                <span className="block">Se pagó con más de un medio</span>
                {!enPartes && <span className="block text-chico text-suave">Ej.: una parte transferencia y otra con tarjeta</span>}
              </span>
              <Interruptor activo={enPartes} onCambio={pagarEnPartes} etiqueta="Pagar en partes" />
            </div>
          )}
          {enPartes && <PagoEnPartes total={monto} fecha={fecha} partes={partesPago} onCambio={setPartesPago} />}
          {!enPartes && !medioFijo && !medio.cuentaId && !medio.cheque && (
            <p className="-mt-3 text-chico text-aviso">
              {tipo === 'gasto' ? 'Sin elegir con qué se pagó' : 'Sin elegir dónde entró'}, queda anotado pero no mueve el saldo de ninguna cuenta.
            </p>
          )}

          {medioFijo && (
            <p className="-mt-3 text-chico text-suave">
              {existente.cheque_id
                ? (tipo === 'ingreso' ? 'Se cobró con cheque' : 'Se pagó con cheque') + ': la fecha en que cuenta la maneja el cheque (en Cheques).'
                : 'Para pasarlo a otro medio de pago, borralo y cargalo de nuevo.'}
            </p>
          )}

          {tarjeta && tipo === 'gasto' && !editando && (
            <div className="space-y-3 border-l border-control pl-3">
              <div>
                <Rotulo className="mb-2">Cuotas</Rotulo>
                <div className="flex flex-wrap items-center gap-2">
                  {CUOTAS_RAPIDAS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={cuotas === n}
                      onClick={() => { setCuotasTexto(String(n)); setPlanZ(false) }}
                      className={`chip min-w-[3rem] ${cuotas === n && !planZ ? 'elegido' : 'sin-elegir'}`}
                    >
                      {n === 1 ? '1 pago' : n}
                    </button>
                  ))}
                  {tienePlanZ && (
                    <button
                      type="button"
                      aria-pressed={planZ}
                      onClick={() => { setCuotasTexto('3'); setPlanZ(true) }}
                      className={`chip px-3 ${planZ ? 'elegido' : 'sin-elegir'}`}
                    >
                      Plan Z
                    </button>
                  )}
                  <input
                    className="campo num w-20 py-1.5 text-center"
                    inputMode="numeric"
                    aria-label="Cantidad de cuotas"
                    value={cuotasTexto}
                    onChange={(e) => { const n = e.target.value.replace(/\D/g, '').slice(0, 3); setCuotasTexto(n && Number(n) > 120 ? '120' : n); setPlanZ(false) }}
                  />
                </div>
              </div>
              {planZ && (
                <p className="text-chico text-suave">
                  Plan Z: queda anotada en 3 cuotas sin interés. Si al llegar el resumen deciden pagarla en 1 o en 2, anoten
                  ese pago: lo que adelanten se descuenta solo de los resúmenes siguientes.
                </p>
              )}
              {cuotas > 1 && (
                <div>
                  <div className="flex items-center justify-between gap-3 text-base">
                    <span>Es una compra de antes, ya pagué cuotas</span>
                    <Interruptor activo={anterior} onCambio={(v) => { setAnterior(v); setResumenElegido(null) }} etiqueta="Es una compra de antes" />
                  </div>
                  {anterior && (
                    <label className="mt-2 flex items-center justify-between gap-3 text-base">
                      <span className="text-suave">Cuotas que ya pagué</span>
                      <input
                        className="campo num w-20 py-1.5 text-center"
                        inputMode="numeric"
                        placeholder="0"
                        value={pagadasTexto}
                        onChange={(e) => setPagadasTexto(e.target.value.replace(/\D/g, '').slice(0, 3))}
                      />
                    </label>
                  )}
                </div>
              )}
              <label className="flex items-center justify-between gap-3 text-base">
                <span>{cuotas > 1 ? (pagadas ? 'La próxima cuota entra en el resumen de' : 'La primera entra en el resumen de') : 'Entra en el resumen de'}</span>
                <select className="campo w-auto py-1.5" value={primerResumen ?? ''} onChange={(e) => setResumenElegido(e.target.value)}>
                  {opcionesResumen.map((r) => <option key={r} value={r}>{tituloMes(r)}</option>)}
                </select>
              </label>
              {plan && (
                <p className="text-chico text-suave">
                  {plan.length > 1
                    ? <>Quedan cargadas {plan.length} cuotas de <span className="num font-semibold text-tinta">{plata(plan.at(-1).monto)}</span>: {listaDeMeses(plan.map((c) => c.resumen))}.</>
                    : <>Cuenta como gasto de {nombreMes(plan[0].resumen)}, que es cuando se paga{cuotas > 1 ? ` (cuota ${plan[0].numero} de ${cuotas})` : ''}.</>}
                </p>
              )}
              {disponibleTarjeta !== null && monto > disponibleTarjeta && (
                <p className="text-chico text-aviso">
                  Con esta compra pasan el límite de {tarjeta.nombre}: {disponibleTarjeta > 0 ? <>quedaban <Monto valor={disponibleTarjeta} /> disponibles.</> : 'ya no quedaba disponible.'}
                </p>
              )}
              {!tarjeta.dia_cierre && (
                <p className="text-chico text-suave">
                  Esta tarjeta no tiene cargado el día de cierre: revisá que el mes del resumen sea el correcto.
                </p>
              )}
            </div>
          )}

          {!enPartes && medio.cheque && !editando && (
            <div className="space-y-3 border-l border-control pl-3">
              {tipo === 'gasto' ? (
                <label className="block">
                  <Rotulo className="mb-2">Cuenta del cheque</Rotulo>
                  <select className="campo" value={cuenta?.tipo === 'banco' ? cuenta.id : ''} onChange={(e) => setMedio({ cuentaId: e.target.value || null, cheque: true })}>
                    <option value="">Elegí la cuenta…</option>
                    {cuentas.filter((c) => c.tipo === 'banco' && c.moneda === 'ARS' && c.activa).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </label>
              ) : (
                <label className="block">
                  <Rotulo className="mb-2">Banco del cheque</Rotulo>
                  <input className="campo" value={cheque.banco} onChange={(e) => setCheque({ ...cheque, banco: e.target.value })} placeholder="Ej.: Banco Macro" maxLength={60} />
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <Rotulo className="mb-2">Número</Rotulo>
                  <input className="campo num" inputMode="numeric" value={cheque.numero} onChange={(e) => setCheque({ ...cheque, numero: e.target.value })} placeholder="Opcional" maxLength={20} />
                </label>
                <label className="block">
                  <Rotulo className="mb-2">{tipo === 'gasto' ? '¿Para qué fecha es el cheque?' : 'Se cobra desde'}</Rotulo>
                  <input type="date" min="2020-01-01" max="2040-12-31" className="campo" value={cheque.fecha_pago} onChange={(e) => setCheque({ ...cheque, fecha_pago: e.target.value })} />
                </label>
              </div>
              <label className="block">
                <Rotulo className="mb-2">{tipo === 'gasto' ? 'A quién se lo dieron' : 'Quién lo entregó'}</Rotulo>
                <input className="campo" value={cheque.contraparte} onChange={(e) => setCheque({ ...cheque, contraparte: e.target.value })} placeholder="Opcional" maxLength={80} />
              </label>
              <p className="text-chico text-suave">
                {tipo === 'gasto'
                  ? 'Queda anotado desde hoy. El gasto cuenta para el mes de la fecha del cheque (si se debita otro mes, pasa a ese) y el saldo del banco baja cuando lo marquen como debitado.'
                  : 'Queda en cartera. El ingreso cuenta para el mes en que se cobra; cuando lo depositen o lo cobren, lo marcan en Cheques.'}
              </p>
            </div>
          )}

          {(area === 'camiones' || (reparto.activo && Number(reparto.areas.camiones?.pct) > 0)) && (
            <label className="block">
              <Rotulo className="mb-2">Patente (opcional)</Rotulo>
              <input className="campo uppercase" list="patentes" value={patente} onChange={(e) => setPatente(e.target.value.toUpperCase())} placeholder="AE 412 KT" />
              <datalist id="patentes">
                {patentesConocidas.map((p) => <option key={p} value={p} />)}
              </datalist>
            </label>
          )}

          <label className="block">
            <Rotulo className="mb-2">Nota (opcional)</Rotulo>
            <input className="campo" value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === 'ingreso' ? 'Ej.: Sucesión Ramírez' : 'Ej.: compra del mes'} maxLength={140} />
          </label>

          <div className="border-y border-control">
            <button
              type="button"
              aria-expanded={masOpciones}
              onClick={() => setMasOpciones(!masOpciones)}
              className="flex min-h-[3.5rem] w-full items-center justify-between gap-3 py-2 text-left"
            >
              <span className="min-w-0">
                <span className="block text-base font-semibold">Más opciones</span>
                <span className="block text-chico text-suave">{resumenOpciones}</span>
              </span>
              <ChevronDown size={20} className={`shrink-0 text-suave transition-transform ${masOpciones ? 'rotate-180' : ''}`} />
            </button>
            {masOpciones && (
              <div className="space-y-5 border-t border-borde py-4">
          {tipo === 'gasto' && !editando && (
            <Reparto area={area} categoriaId={categoriaId} monto={monto} valor={reparto} onCambio={setReparto} />
          )}
          {!(editando && existente.cheque_id) && !(editando && existente.resumen) && (
            <label className="block">
              <Rotulo className="mb-2">{tarjeta ? 'Fecha de la compra' : medio.cheque && !enPartes ? (tipo === 'ingreso' ? 'Fecha en que lo recibieron' : 'Fecha en que lo entregaron') : 'Fecha'}</Rotulo>
              <input type="date" min="2020-01-01" max="2040-12-31" className="campo" value={fecha} onChange={(e) => { setFecha(e.target.value); setResumenElegido(null) }} required />
            </label>
          )}

          {editando && existente.resumen && (
            <label className="block">
              <Rotulo className="mb-2">Resumen en el que entra</Rotulo>
              <select className="campo" value={resumenElegido ?? existente.resumen} onChange={(e) => setResumenElegido(e.target.value)}>
                {[...new Set([-2, -1, 0, 1, 2].map((n) => sumarMeses(existente.resumen, n)))].map((r) => <option key={r} value={r}>{tituloMes(r)}</option>)}
              </select>
              <span className="mt-1.5 block text-chico text-suave">Comprado el {fechaCorta(existente.fecha_compra ?? existente.fecha)}.</span>
            </label>
          )}

          {FUNCIONES.deducibles && tipo === 'gasto' && (
            <label className="block">
              <Rotulo className="mb-2">Deducible de Ganancias</Rotulo>
              <select className="campo" value={conceptoId ?? ''} onChange={(e) => setConceptoId(e.target.value || null)}>
                <option value="">No</option>
                {conceptos.filter((c) => c.activo || c.id === conceptoId).map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
              {conceptoId && (
                <span className="mt-1.5 block text-chico text-suave">Si se puede deducir o no, lo confirma el contador.</span>
              )}
            </label>
          )}

          {tipo === 'gasto' && !editando && cuotas === 1 && !medio.cheque && !enPartes && (
            <div>
              <Rotulo className="mb-2">Repetir</Rotulo>
              <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
                <span>Todos los meses</span>
                <Interruptor activo={repetir} onCambio={setRepetir} etiqueta="Repetir todos los meses" />
              </div>
              {repetir && (
                <>
                  <div className="flex min-h-[2.75rem] items-center justify-between gap-3">
                    <span>Que se cargue solo</span>
                    <Interruptor activo={automatico} onCambio={setAutomatico} etiqueta="Que se cargue solo" />
                  </div>
                  <p className="mt-1.5 text-chico text-suave">
                    {automatico
                      ? 'Cada mes se carga solo el día que vence, por este monto. Si cambia, lo corrigen en Movimientos.'
                      : 'Queda en Vencimientos para el mes que viene; lo pagan con un toque.'}
                  </p>
                </>
              )}
            </div>
          )}

          {FUNCIONES.comprobantes && <Comprobantes movimientoId={existente?.id} nuevos={archivos} onNuevos={setArchivos} />}

          {recientes.length > 0 && (
            <div>
              <Rotulo className="mb-2">Repetir uno reciente</Rotulo>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {recientes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => repetirMovimiento(m)}
                    className="chip sin-elegir justify-between text-left"
                  >
                    <span className="min-w-0 break-words">{m.nota || categorias.find((c) => c.id === m.categoria_id)?.nombre}</span>
                    <span className="num text-suave">{plata(m.monto)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

              </div>
            )}
          </div>

          <div className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t border-control bg-papel px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
          {error && <p role="alert" className="rounded-xl px-4 py-3 text-base text-negativo">{error}</p>}

          <button type="submit" disabled={guardando} className="boton-primario w-full py-4 text-base">
            {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : `Guardar ${tipo}${original > 0 ? ` de ${plataExacta(original, { moneda })}` : ''}`}
          </button>

          </div>

        </div>
      </form>
    </div>
  )
}

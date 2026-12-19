import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { useStore, quienCargo } from '../store/useStore.js'
import { agruparParaLista, textoDias, unaPorCompra } from '../lib/calculos.js'
import { AREA } from '../lib/areas.js'
import { diaMes, fechaLarga, mesDe, nombreMes } from '../lib/fechas.js'
import { tituloMovimiento } from '../lib/textos.js'
import { plata } from '../lib/formato.js'
import { Monto, Vacio } from './ui.jsx'

/** Lo que distingue un movimiento de otro, más allá del título. */
function datosDe(mov, { miembros, personas, cuentas, perfiles }) {
  const cuenta = cuentas.find((c) => c.id === mov.cuenta_id)
  const medio = mov.cheque_id ? `Cheque${cuenta ? ` ${cuenta.nombre}` : ''}` : cuenta?.nombre ?? ''
  const quien = mov.origen === 'mis_cargas' ? 'Mis Cargas' : quienCargo(mov, miembros, perfiles) ?? (mov.origen === 'fijo' ? 'Se anotó solo' : '')
  const extras = []
  if (mov.cuotas_total > 1) extras.push(`cuota ${mov.cuota_numero} de ${mov.cuotas_total}`)
  if (mov.fecha_compra && mesDe(mov.fecha_compra) !== mesDe(mov.fecha)) extras.push(`${mov.cheque_id ? (mov.tipo === 'ingreso' ? 'recibido' : 'entregado') : 'comprado'} el ${diaMes(mov.fecha_compra)}`)
  const persona = personas.find((p) => p.id === mov.persona_id)
  if (persona) extras.push(persona.nombre)
  if (mov.patente) extras.push(mov.patente)
  if (mov.moneda === 'USD') extras.push(plata(mov.monto_original, { moneda: 'USD' }))
  if (mov.grupo_id) extras.push('repartido entre áreas')
  if (mov.pago_id) extras.push('pagado en partes')
  if (mov.origen === 'fijo' && mov.creado_por) extras.push('gasto fijo')
  return { medio, quien, extras }
}

/** "Tarjeta: entra en el resumen de enero", para lo que se compró este mes y cuenta después. */
function avisoPendiente(mov) {
  const mes = nombreMes(mesDe(mov.fecha))
  if (mov.cheque_id) return `Cheque: cuenta en ${mes}`
  if (!(mov.cuotas_total > 1)) return `Tarjeta: entra en el resumen de ${mes}`
  return mov.cuota_numero === 1
    ? `Tarjeta: ${mov.cuotas_total} cuotas, la primera en el resumen de ${mes}`
    : `Tarjeta: la cuota ${mov.cuota_numero} de ${mov.cuotas_total} entra en el resumen de ${mes}`
}

/**
 * Lista de movimientos. En el celular, filas de dos renglones sin recortar
 * nada; en la computadora, una tabla con columnas.
 *   pendientes: compras con tarjeta y cheques del mes que cuentan en otro;
 *   se muestran el día en que se hicieron, con el mismo signo y color que
 *   cualquier gasto o ingreso, y un renglón que dice en qué mes cuentan.
 */
export function ListaMovimientos({ movimientos, pendientes = [], limite, porDia = false, vacio = 'Todavía no hay movimientos en este mes.', sinArea = false }) {
  const categorias = useStore((s) => s.categorias)
  const miembros = useStore((s) => s.miembros)
  const personas = useStore((s) => s.personas)
  const cuentas = useStore((s) => s.cuentas)
  const perfiles = useStore((s) => s.perfiles)
  const contexto = { miembros, personas, cuentas, perfiles }

  const aparte = unaPorCompra(pendientes)
    .map((m) => ({ clase: 'pendiente', fecha: m.fecha_compra, mov: m }))
  const filas = [...agruparParaLista(movimientos), ...aparte]
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
    .slice(0, limite)
  if (!filas.length) return <Vacio>{vacio}</Vacio>

  const clave = (f) => (f.clase === 'mis_cargas' ? `mc-${f.mes}` : `${f.clase}-${f.mov.id}`)
  const destino = (f) => (f.clase === 'mis_cargas' ? '/area/camiones' : `/movimiento/${f.mov.id}`)
  const titulo = (f) => (f.clase === 'mis_cargas' ? 'Lo que dejaron los camiones' : tituloMovimiento(f.mov, categorias))
  const area = (f) => (f.clase === 'mis_cargas' ? 'Camiones' : AREA[f.mov.area].nombre)
  const monto = (f, className) => (f.clase === 'mis_cargas'
    ? <Monto valor={f.monto} saldo className={className} />
    : f.clase === 'pendiente'
      ? <Monto valor={f.mov.monto} tipo={f.mov.tipo} className={className} />
      : <Monto valor={f.mov.monto} tipo={f.mov.tipo} className={className} />)

  return (
    <>
      {/* Celular */}
      <ul className="divide-y divide-borde md:hidden">
        {filas.map((f, i) => {
          const separador = porDia && (i === 0 || filas[i - 1].fecha !== f.fecha)
          const d = f.clase === 'mis_cargas' ? { medio: '', quien: 'Mis Cargas', extras: [`${f.camiones} ${f.camiones === 1 ? 'camión' : 'camiones'}`] } : datosDe(f.mov, contexto)
          const primera = [sinArea ? null : area(f), d.medio].filter(Boolean).join(' · ')
          return (
            <li key={clave(f)}>
              {separador && <div className="-mx-4 bg-banda px-4 py-1.5 text-chico text-suave">{fechaLarga(f.fecha)}</div>}
              <Link to={destino(f)} className="flex items-start gap-3 py-2.5">
                {!porDia && <span className="num w-11 shrink-0 pt-0.5 text-chico text-suave">{diaMes(f.fecha)}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{titulo(f)}</span>
                  <span className="block break-words text-chico text-suave">
                    {primera}{d.quien ? `${primera ? ' (' : ''}${d.quien}${primera ? ')' : ''}` : ''}
                  </span>
                  {d.extras.length > 0 && <span className="block break-words text-chico text-suave">{d.extras.join(', ')}</span>}
                  {f.clase === 'pendiente' && <span className="block break-words text-chico text-suave"><Clock size={12} aria-hidden="true" className="mr-1 inline align-[-1px]" />{avisoPendiente(f.mov)}</span>}
                </span>
                {monto(f, 'shrink-0')}
              </Link>
            </li>
          )
        })}
      </ul>

      {/* Computadora */}
      <table className="-mx-4 -my-1 hidden w-[calc(100%+2rem)] border-collapse text-left md:table">
        <thead>
          <tr className="border-b border-borde text-chico text-suave">
            <th className="w-20 px-4 py-2 font-normal">Fecha</th>
            <th className="px-3 py-2 font-normal">Concepto</th>
            {!sinArea && <th className="w-28 px-3 whitespace-nowrap py-2 font-normal">Área</th>}
            <th className="w-40 px-3 whitespace-nowrap py-2 font-normal">Cuenta</th>
            <th className="w-32 px-3 whitespace-nowrap py-2 font-normal">Cargó</th>
            <th className="w-36 px-4 py-2 text-right font-normal">Importe</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const d = f.clase === 'mis_cargas' ? { medio: '', quien: 'Mis Cargas', extras: [] } : datosDe(f.mov, contexto)
            return (
              <tr key={clave(f)} className="border-b border-borde align-top last:border-0 hover:bg-banda">
                <td className="num whitespace-nowrap px-4 py-2 text-suave">{diaMes(f.fecha)}</td>
                {/* w-full + max-w-0: la columna del concepto se queda con lo que sobra y corta un texto largo sin espacios. */}
                <td className="w-full max-w-0 px-3 py-2">
                  <Link to={destino(f)} className="block break-words">{titulo(f)}</Link>
                  {d.extras.length > 0 && <span className="block text-chico text-suave">{d.extras.join(', ')}</span>}
                  {f.clase === 'pendiente' && <span className="block text-chico text-suave"><Clock size={12} aria-hidden="true" className="mr-1 inline align-[-1px]" />{avisoPendiente(f.mov)}</span>}
                </td>
                {!sinArea && <td className="min-w-[6rem] px-3 py-2">{area(f)}</td>}
                <td className="min-w-[8rem] px-3 py-2">{d.medio}</td>
                <td className="min-w-[6.5rem] px-3 py-2 text-suave">{d.quien}</td>
                <td className="whitespace-nowrap px-4 py-2 text-right">{monto(f, '')}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

/** Lo que vence en una semana o menos apura: se marca en color. */
export const APURA_DIAS = 7
const colorDeDias = (dias) => (dias < 0 ? 'text-negativo' : dias <= APURA_DIAS ? 'text-aviso' : 'text-suave')

/** Cuánto falta, en palabras; en color solo cuando apura. */
export function Faltan({ dias, limite = APURA_DIAS }) {
  if (dias > limite) return null
  return <span className={colorDeDias(dias)}>{textoDias(dias)}</span>
}

/**
 * Vencimientos: fecha, qué es y cuánto, con el monto en columna a la derecha.
 * Tocar la fila abre el detalle; `onPagar` agrega el botón en la misma fila.
 */
export function ListaVencimientos({ vencimientos, onElegir, onPagar, mostrarDias = APURA_DIAS, vacio = 'No hay nada por vencer.' }) {
  if (!vencimientos.length) return <Vacio>{vacio}</Vacio>
  return (
    <ul className="divide-y divide-borde">
      {vencimientos.map((v) => {
        const segunda = [v.subtitulo ?? AREA[v.area].nombre, v.automatico ? 'se anota solo' : v.detalle && !v.patente ? v.detalle : null].filter(Boolean).join(' · ')
        const cuerpo = (
          <>
            <span className={`num w-11 shrink-0 pt-0.5 text-chico ${v.dias <= APURA_DIAS ? `font-semibold ${colorDeDias(v.dias)}` : 'text-suave'}`}>{diaMes(v.proximo_vencimiento)}</span>
            <span className="min-w-0 flex-1">
              <span className="block break-words">{v.concepto}{v.patente ? `, ${v.patente}` : ''}</span>
              <span className="block break-words text-chico text-suave">{segunda}</span>
              {v.dias <= mostrarDias && <span className="block text-chico"><Faltan dias={v.dias} limite={mostrarDias} /></span>}
            </span>
            {v.monto ? <Monto valor={v.monto} tipo={v.entra ? 'ingreso' : undefined} className="shrink-0" /> : <span className="shrink-0 text-chico text-suave">sin monto</span>}
          </>
        )
        return (
          <li key={v.id} className="flex items-center gap-2">
            {onElegir
              ? <button type="button" onClick={() => onElegir(v)} className="flex min-w-0 flex-1 items-start gap-3 py-2.5 text-left">{cuerpo}</button>
              : <div className="flex min-w-0 flex-1 items-start gap-3 py-2.5">{cuerpo}</div>}
            {/* El botón aparece cuando ya toca; lo que se anota solo no se paga a mano. */}
            {onPagar && v.dias <= mostrarDias && !v.automatico && (
              <button type="button" className="boton-secundario shrink-0 px-3" onClick={() => onPagar(v)}>
                {v.entra ? 'Cobrado' : 'Pagar'}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

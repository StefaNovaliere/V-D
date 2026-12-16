import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { HojaCuenta, HojaPagarTarjeta, HojaPase } from '../components/Cuentas.jsx'
import { Monto, Renglon, Seccion } from '../components/ui.jsx'
import { plata } from '../lib/formato.js'
import { detalleCuenta, esTarjeta, estadoTarjeta, notaDeNegativo, totalDisponible } from '../lib/cuentas.js'
import { textoDias } from '../lib/calculos.js'
import { diaMes, hoy } from '../lib/fechas.js'

function BarraUso({ usado, limite }) {
  const pct = limite > 0 ? Math.min(100, Math.max(0, (usado / limite) * 100)) : 0
  return (
    <div className="h-1.5 w-full bg-borde" role="img" aria-label={`Usado ${Math.round(pct)} % del límite`}>
      <div className={`h-full ${pct >= 90 ? 'bg-negativo' : 'bg-acento'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

function FilaCuenta({ cuenta, saldo }) {
  const pendientes = saldo?.cheques_pendientes ?? 0
  const despues = (saldo?.saldo ?? 0) - pendientes
  const tope = -(Number(cuenta.descubierto) || 0)
  return (
    <Link to={`/cuenta/${cuenta.id}`} className={`block ${cuenta.activa ? '' : 'text-suave'}`}>
      <Renglon
        nombre={`${cuenta.nombre}${cuenta.activa ? '' : ' (sin uso)'}`}
        detalle={(
          <>
            {detalleCuenta(cuenta)}
            {notaDeNegativo(cuenta, saldo?.saldo ?? 0, plata) && (
              <span className="block text-negativo">{cuenta.tipo === 'efectivo' ? 'Falta decir cuánto efectivo tenían' : notaDeNegativo(cuenta, saldo?.saldo ?? 0, plata)}</span>
            )}
            {pendientes > 0 && (
              <span className={`block ${despues < tope ? 'text-negativo' : ''}`}>
                Faltan debitarse cheques por <Monto valor={pendientes} />{despues < tope && ': no alcanza'}
              </span>
            )}
          </>
        )}
      >
        <Monto valor={saldo?.saldo ?? 0} moneda={cuenta.moneda} className={(saldo?.saldo ?? 0) < 0 ? 'text-negativo' : ''} />
      </Renglon>
    </Link>
  )
}

function FilaTarjeta({ tarjeta, onPagar }) {
  const deuda = useStore((s) => s.saldos[tarjeta.id]?.saldo ?? 0)
  const resumenes = useStore((s) => s.resumenes)
  const e = estadoTarjeta(tarjeta, deuda, resumenes.filter((r) => r.cuenta_id === tarjeta.id), hoy())
  return (
    <div className={`py-3 ${tarjeta.activa ? '' : 'text-suave'}`}>
      <Link to={`/cuenta/${tarjeta.id}`} className="block">
        <span className="block font-semibold">{tarjeta.nombre}{!tarjeta.activa && ' (sin uso)'}</span>
        <span className="block break-words text-chico text-suave">{detalleCuenta(tarjeta)}</span>
      </Link>
      <div className="mt-1 max-w-md">
        {e.limite === null
          ? <Renglon nombre="Disponible" detalle="Falta cargar el límite de la tarjeta"><span className="text-suave">sin dato</span></Renglon>
          : <Renglon nombre="Disponible" detalle={<>de <Monto valor={e.limite} /> de límite</>}><Monto valor={e.disponible} className={e.disponible < 0 ? 'text-negativo' : ''} /></Renglon>}
        {e.limite !== null && <BarraUso usado={e.deuda} limite={e.limite} />}
        <Renglon nombre="Deben en total" detalle="Con las cuotas que faltan"><Monto valor={e.deuda} /></Renglon>
        <div className="flex items-center justify-between gap-3 border-t border-borde pt-2">
          <span className="min-w-0">
            {e.aPagar > 0 ? (
              <>
                <span className="block">Próximo resumen: <Monto valor={e.aPagar} /></span>
                <span className={`block text-chico ${e.dias < 0 ? 'text-negativo' : e.dias <= 7 ? 'text-aviso' : 'text-suave'}`}>Vence el {diaMes(e.vence)}. {textoDias(e.dias)}</span>
              </>
            ) : <span className="text-suave">Nada para pagar en el próximo resumen.</span>}
          </span>
          {e.aPagar > 0 && <button type="button" className="boton-secundario shrink-0" onClick={() => onPagar(tarjeta)}>Pagar</button>}
        </div>
      </div>
    </div>
  )
}

export default function Cuentas() {
  const cuentas = useStore((s) => s.cuentas)
  const saldos = useStore((s) => s.saldos)
  const [alta, setAlta] = useState(null) // 'banco' | 'tarjeta'
  const [pase, setPase] = useState(false)
  const [pagar, setPagar] = useState(null)

  const plataEn = cuentas.filter((c) => !esTarjeta(c))
  const tarjetas = cuentas.filter(esTarjeta)
  const total = totalDisponible(cuentas, saldos)
  const hayDolares = plataEn.some((c) => c.moneda === 'USD')

  return (
    <>
      <Encabezado titulo="Cuentas y tarjetas" tituloCelular="Cuentas" conMes={false} />
      <div className="space-y-4 px-3 py-3 md:max-w-4xl md:px-10 md:py-0">
        {plataEn.length > 0 && (
          <div className="panel divide-y divide-borde px-4 py-1">
            <Renglon nombre="Tienen en pesos" fuerte><Monto valor={total.ARS} className={total.ARS < 0 ? 'text-negativo' : ''} /></Renglon>
            {hayDolares && <Renglon nombre="Tienen en dólares" fuerte><Monto valor={total.USD} moneda="USD" /></Renglon>}
            {total.chequesPendientes > 0 && <Renglon nombre="Cheques que faltan debitarse"><Monto valor={total.chequesPendientes} /></Renglon>}
            {tarjetas.length > 0 && <Renglon nombre="Deben en tarjetas"><Monto valor={total.deudaTarjetas} /></Renglon>}
          </div>
        )}

        <Seccion
          titulo="Efectivo y bancos"
          accion={(
            <span className="flex gap-4">
              {plataEn.length > 1 && <button type="button" className="boton-fantasma" onClick={() => setPase(true)}>Pasar plata</button>}
              <button type="button" className="boton-fantasma" onClick={() => setAlta('banco')}>Agregar</button>
            </span>
          )}
        >
          {plataEn.length ? (
            <ul className="divide-y divide-borde">
              {plataEn.map((c) => <li key={c.id}><FilaCuenta cuenta={c} saldo={saldos[c.id]} /></li>)}
            </ul>
          ) : (
            <div className="py-3">
              <p className="text-suave">Carguen sus cuentas de banco y el efectivo con el saldo de hoy. Desde ahí la app lleva la cuenta sola.</p>
              <button type="button" className="boton-primario mt-3" onClick={() => setAlta('banco')}>Agregar la primera</button>
            </div>
          )}
        </Seccion>

        <Seccion titulo="Tarjetas de crédito" accion={<button type="button" className="boton-fantasma" onClick={() => setAlta('tarjeta')}>Agregar</button>}>
          {tarjetas.length ? (
            <div className="divide-y divide-borde">
              {tarjetas.map((t) => <FilaTarjeta key={t.id} tarjeta={t} onPagar={setPagar} />)}
            </div>
          ) : (
            <div className="py-3">
              <p className="text-suave">Con el límite y los días de cierre y vencimiento, la app muestra cuánto queda disponible y cuánto viene en cada resumen.</p>
              <button type="button" className="boton-secundario mt-3" onClick={() => setAlta('tarjeta')}>Agregar una tarjeta</button>
            </div>
          )}
        </Seccion>

        <Link to="/cheques" className="panel flex min-h-[2.75rem] items-center justify-between px-4 text-acento hover:text-acento-oscuro"><span>Cheques: los que dimos y los que nos dieron</span><span aria-hidden="true">›</span></Link>
      </div>

      <HojaCuenta abierta={Boolean(alta)} tipoInicial={alta ?? 'banco'} onCerrar={() => setAlta(null)} />
      <HojaPase abierta={pase} onCerrar={() => setPase(false)} />
      <HojaPagarTarjeta tarjeta={pagar} onCerrar={() => setPagar(null)} />
    </>
  )
}

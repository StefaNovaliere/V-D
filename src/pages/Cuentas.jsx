import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftRight, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import Encabezado from '../components/Encabezado.jsx'
import { HojaCuenta, HojaPagarTarjeta, HojaPase } from '../components/Cuentas.jsx'
import { IconoCuenta } from '../components/Medios.jsx'
import { Monto, Rotulo, Tarjeta } from '../components/ui.jsx'
import { detalleCuenta, esTarjeta, estadoTarjeta, totalDisponible } from '../lib/cuentas.js'
import { textoDias } from '../lib/calculos.js'
import { diaMes, hoy } from '../lib/fechas.js'

function BarraUso({ usado, limite }) {
  const pct = limite > 0 ? Math.min(100, Math.max(0, (usado / limite) * 100)) : 0
  const color = pct >= 90 ? 'bg-negativo' : pct >= 70 ? 'bg-camiones' : 'bg-acento'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eceef1]" role="img" aria-label={`Usado ${Math.round(pct)} % del límite`}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

function FilaCuenta({ cuenta, saldo }) {
  const pendientes = saldo?.cheques_pendientes ?? 0
  const despues = (saldo?.saldo ?? 0) - pendientes
  const tope = -(Number(cuenta.descubierto) || 0)
  return (
    <Link to={`/cuenta/${cuenta.id}`} className={`flex items-center gap-3 py-3.5 hover:bg-fondo/60 md:-mx-2 md:rounded-lg md:px-2 ${cuenta.activa ? '' : 'opacity-55'}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fondo text-suave"><IconoCuenta cuenta={cuenta} size={20} /></span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] font-medium">{cuenta.nombre}{!cuenta.activa && ' (sin uso)'}</div>
        <div className="truncate text-[14px] text-suave">{detalleCuenta(cuenta)}</div>
        {pendientes > 0 && (
          <div className={`text-[13px] ${despues < tope ? 'font-semibold text-negativo' : 'text-suave'}`}>
            Cheques por debitarse: <Monto valor={pendientes} /> · quedarían <Monto valor={despues} />
            {despues < tope && ' · no alcanza'}
          </div>
        )}
      </div>
      <Monto valor={saldo?.saldo ?? 0} moneda={cuenta.moneda} saldo={(saldo?.saldo ?? 0) < 0} className="text-[17px] font-semibold" />
      <ChevronRight size={18} className="shrink-0 text-suave" />
    </Link>
  )
}

function CajaTarjeta({ tarjeta, onPagar }) {
  const deuda = useStore((s) => s.saldos[tarjeta.id]?.saldo ?? 0)
  const resumenes = useStore((s) => s.resumenes)
  const e = estadoTarjeta(tarjeta, deuda, resumenes.filter((r) => r.cuenta_id === tarjeta.id), hoy())
  return (
    <Tarjeta className={`p-5 ${tarjeta.activa ? '' : 'opacity-55'}`}>
      <Link to={`/cuenta/${tarjeta.id}`} className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fondo text-suave"><IconoCuenta cuenta={tarjeta} size={20} /></span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{tarjeta.nombre}{!tarjeta.activa && ' (sin uso)'}</div>
          <div className="truncate text-[14px] text-suave">{detalleCuenta(tarjeta)}</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-suave" />
      </Link>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <Rotulo>Disponible</Rotulo>
          {e.limite === null
            ? <div className="mt-1 text-[14px] text-suave">Falta cargar el límite</div>
            : <Monto valor={e.disponible} saldo={e.disponible < 0} className="mt-1 block text-[20px] font-semibold" />}
        </div>
        <div className="text-right">
          <Rotulo>Deben en total</Rotulo>
          <Monto valor={e.deuda} className="mt-1 block text-[20px] font-semibold" />
        </div>
      </div>
      {e.limite !== null && (
        <div className="mt-3">
          <BarraUso usado={e.deuda} limite={e.limite} />
          <div className="mt-1 text-[13px] text-suave">Límite <Monto valor={e.limite} /></div>
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-borde pt-4">
        <div className="min-w-0 text-[14px]">
          {e.aPagar > 0 ? (
            <>
              <div>Próximo resumen: <Monto valor={e.aPagar} className="font-semibold" /></div>
              <div className={e.dias < 0 ? 'font-semibold text-negativo' : 'text-suave'}>Vence el {diaMes(e.vence)} · {textoDias(e.dias)}</div>
            </>
          ) : (
            <span className="text-suave">Nada para pagar en el próximo resumen.</span>
          )}
        </div>
        {e.aPagar > 0 && <button type="button" className="boton-secundario shrink-0" onClick={() => onPagar(tarjeta)}>Pagar</button>}
      </div>
    </Tarjeta>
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
      <div className="space-y-5 px-4 py-4 md:px-10 md:py-0">
        {plataEn.length > 0 && (
          <div className={`grid gap-3 ${hayDolares ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2 md:grid-cols-3'}`}>
            <Tarjeta className="p-4">
              <Rotulo>Tienen en pesos</Rotulo>
              <Monto valor={total.ARS} saldo={total.ARS < 0} className="mt-1.5 block text-[21px] font-semibold" />
            </Tarjeta>
            {hayDolares && (
              <Tarjeta className="p-4">
                <Rotulo>En dólares</Rotulo>
                <Monto valor={total.USD} moneda="USD" className="mt-1.5 block text-[21px] font-semibold" />
              </Tarjeta>
            )}
            <Tarjeta className="p-4">
              <Rotulo>Deben en tarjetas</Rotulo>
              <Monto valor={total.deudaTarjetas} className="mt-1.5 block text-[21px] font-semibold" />
            </Tarjeta>
            {total.chequesPendientes > 0 && (
              <Tarjeta className={`p-4 ${hayDolares ? '' : 'col-span-2 md:col-span-1'}`}>
                <Rotulo>Cheques por debitarse</Rotulo>
                <Monto valor={total.chequesPendientes} className="mt-1.5 block text-[21px] font-semibold" />
              </Tarjeta>
            )}
          </div>
        )}

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 px-1">
            <h2 className="whitespace-nowrap text-[17px] font-semibold">Efectivo y bancos</h2>
            <div className="flex gap-1 whitespace-nowrap">
              {plataEn.length > 1 && (
                <button type="button" className="boton-fantasma px-2.5 py-1.5 text-[15px]" onClick={() => setPase(true)}>
                  <ArrowLeftRight size={16} /> Pasar plata
                </button>
              )}
              <button type="button" className="boton-fantasma px-2.5 py-1.5 text-[15px]" onClick={() => setAlta('banco')}>
                <Plus size={16} /> Agregar
              </button>
            </div>
          </div>
          <Tarjeta className="px-5 md:px-6">
            {plataEn.length ? (
              <ul className="divide-y divide-borde">
                {plataEn.map((c) => <li key={c.id}><FilaCuenta cuenta={c} saldo={saldos[c.id]} /></li>)}
              </ul>
            ) : (
              <div className="py-7 text-center">
                <p className="text-[15px] text-suave">Carguen sus cuentas de banco y el efectivo con el saldo de hoy. Desde ahí la app lleva la cuenta sola.</p>
                <button type="button" className="boton-primario mt-4" onClick={() => setAlta('banco')}><Plus size={18} /> Agregar la primera</button>
              </div>
            )}
          </Tarjeta>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between gap-3 px-1">
            <h2 className="text-[17px] font-semibold">Tarjetas de crédito</h2>
            <button type="button" className="boton-fantasma px-2.5 py-1.5 text-[15px]" onClick={() => setAlta('tarjeta')}>
              <Plus size={16} /> Agregar
            </button>
          </div>
          {tarjetas.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {tarjetas.map((t) => <CajaTarjeta key={t.id} tarjeta={t} onPagar={setPagar} />)}
            </div>
          ) : (
            <Tarjeta className="px-5 py-7 text-center">
              <p className="text-[15px] text-suave">Con el límite y los días de cierre y vencimiento, la app muestra cuánto queda disponible y cuánto viene en cada resumen.</p>
              <button type="button" className="boton-primario mt-4" onClick={() => setAlta('tarjeta')}><Plus size={18} /> Agregar una tarjeta</button>
            </Tarjeta>
          )}
        </section>

        <Link to="/cheques" className="tarjeta flex items-center justify-between gap-3 px-5 py-4 text-[16px] hover:bg-fondo/60">
          <span>Cheques emitidos y recibidos</span>
          <ChevronRight size={18} className="text-suave" />
        </Link>
      </div>

      <HojaCuenta abierta={Boolean(alta)} tipoInicial={alta ?? 'banco'} onCerrar={() => setAlta(null)} />
      <HojaPase abierta={pase} onCerrar={() => setPase(false)} />
      <HojaPagarTarjeta tarjeta={pagar} onCerrar={() => setPagar(null)} />
    </>
  )
}

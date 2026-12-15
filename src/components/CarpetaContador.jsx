import { useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { useStore } from '../store/useStore.js'
import { delMes } from '../lib/calculos.js'
import { descargarCarpetaContador } from '../lib/carpetaContador.js'
import { db } from '../lib/db/index.js'

/** Apagado por ahora (FUNCIONES.carpetaContador): Excel del mes para el contador. */
export function BotonCarpetaContador({ className = '' }) {
  const mes = useStore((s) => s.mes)
  const avisar = useStore((s) => s.avisar)
  const [armando, setArmando] = useState(false)
  async function descargar() {
    setArmando(true)
    try {
      const s = useStore.getState()
      const movimientos = delMes(s.movimientos, mes)
      const comprobantes = await s.comprobantesDe(movimientos.map((m) => m.id))
      const r = await descargarCarpetaContador({
        mes, movimientos, categorias: s.categorias, conceptos: s.conceptos, personas: s.personas, miembros: s.miembros,
      }, comprobantes, (ruta) => db.bajarArchivo(ruta))
      if (r.faltaron) avisar(`No se pudieron bajar ${r.faltaron} comprobantes; el resto está en la carpeta.`, 'error')
    } catch (e) {
      avisar(`No se pudo armar el Excel: ${e.message}`, 'error')
    } finally {
      setArmando(false)
    }
  }
  return (
    <button type="button" onClick={descargar} disabled={armando} className={`boton-secundario ${className}`}>
      <FileSpreadsheet size={18} /> {armando ? 'Armando…' : 'Carpeta para el contador'}
    </button>
  )
}

// Backend de demostración: la misma interfaz que supabase.js pero con los
// datos guardados en el navegador. Se usa cuando no hay variables de entorno
// de Supabase, para ver y probar la app sin cuenta.

import { hoy, sumarMeses } from '../fechas.js'
import { siguienteVencimiento } from '../calculos.js'
import { calcularResumenes, calcularSaldos, repartir, resumenDe, vencimientoDeResumen } from '../cuentas.js'
import { crearSemilla, DADORES_DEMO, detalleDemoMisCargas, HOGAR, ANA, nuevoId, PATENTES_DEMO } from './semilla.js'

// v3: suma cuentas, tarjetas, cheques y pases entre cuentas.
const CLAVE = 'cuentas-familia-demo-v12'
const CLAVE_VACIA = 'cuentas-familia-demo-vacia'
const CLAVE_ARCHIVOS = 'cuentas-familia-demo-archivos'

function leer() {
  try {
    const guardado = localStorage.getItem(CLAVE)
    if (guardado) return JSON.parse(guardado)
  } catch {
    // localStorage bloqueado o datos rotos: se arranca de cero
  }
  return null
}

function guardar(datos) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos))
  } catch {
    // sin almacenamiento la demo funciona igual, solo no recuerda los cambios
  }
}

const esperar = (ms = 120) => new Promise((r) => setTimeout(r, ms))
const copia = (x) => JSON.parse(JSON.stringify(x))

function cumple(fila, { eq = {}, gte = {}, lte = {}, no = {}, en = {} }) {
  for (const [k, v] of Object.entries(en)) if (!v.includes(fila[k])) return false
  for (const [k, v] of Object.entries(eq)) if ((fila[k] ?? null) !== v) return false
  for (const [k, v] of Object.entries(no)) if ((fila[k] ?? null) === v) return false
  for (const [k, v] of Object.entries(gte)) if (!(fila[k] >= v)) return false
  for (const [k, v] of Object.entries(lte)) if (!(fila[k] <= v)) return false
  return true
}

export function crearDemo() {
  let datos = leer()
  if (!datos) {
    const vacia = localStorage.getItem(CLAVE_VACIA) === '1'
    const tablas = crearSemilla()
    if (vacia) {
      // "Empezar de cero": queda el hogar con sus categorías y nada más,
      // como la van a encontrar el primer día.
      const quedan = new Set(['households', 'household_members', 'categorias', 'conceptos_deducibles', 'configuracion'])
      for (const t of Object.keys(tablas)) if (!quedan.has(t)) tablas[t] = []
      tablas.configuracion = tablas.configuracion.map((c) => ({
        ...c, usa_dolares: false, cotizacion_usd: null, pasos_omitidos: [], guia_cerrada: false,
      }))
    }
    datos = {
      tablas,
      misCargas: vacia ? { conectado: false, url: null, syncs: [] } : { conectado: true, url: 'https://demo.mis-cargas.app', syncs: [] },
    }
    guardar(datos)
  }
  const t = datos.tablas
  for (const tabla of ['por_cobrar', 'comprobantes', 'push_suscripciones', 'cuentas', 'cheques', 'transferencias', 'perfiles']) t[tabla] ??= []
  const persistir = () => guardar(datos)

  // Los archivos de la demo van al navegador como data URL; si no entran
  // (el almacenamiento es chico), quedan solo en memoria hasta recargar.
  const archivos = new Map()
  const archivosGuardados = () => {
    try { return JSON.parse(localStorage.getItem(CLAVE_ARCHIVOS) || '{}') } catch { return {} }
  }
  const blobADataUrl = (blob) => new Promise((ok, mal) => {
    const lector = new FileReader()
    lector.onload = () => ok(lector.result)
    lector.onerror = mal
    lector.readAsDataURL(blob)
  })

  // Reglas que en Supabase pone la base: completar hogar, firma y fechas.
  function completar(tabla, fila) {
    const ahora = new Date().toISOString()
    const base = { id: nuevoId(), household_id: HOGAR, created_at: ahora, ...fila }
    if (tabla === 'movimientos') {
      return {
        nota: null, persona_id: null, gasto_fijo_id: null, patente: null,
        concepto_deducible_id: null, ref_externa: null, origen: 'manual', periodo: null,
        cuenta_id: null, moneda: 'ARS', monto_original: null, cotizacion: null, fecha_compra: null,
        resumen: null, compra_id: null, cuota_numero: null, cuotas_total: null, grupo_id: null,
        cheque_id: null, creado_por: ANA, updated_at: ahora, ...base,
      }
    }
    if (tabla === 'perfiles') return { user_id: ANA, orden: 0, ...base }
    if (tabla === 'gastos_fijos') {
      return {
        tipo: 'gasto', detalle: null, patente: null, persona_id: null,
        frecuencia: 'mensual', es_impositivo: false, activo: true, automatico: false,
        cuenta_id: null, reparto: null, ...base,
      }
    }
    if (tabla === 'cuentas') {
      return {
        banco: null, clase: null, moneda: 'ARS', saldo_inicial: 0, descubierto: null, limite: null,
        dia_cierre: null, dia_vencimiento: null, cuenta_pago_id: null, activa: true, orden: 0, ...base,
      }
    }
    if (tabla === 'cheques') {
      return {
        cuenta_id: null, banco: null, numero: null, fecha_emision: null, contraparte: null,
        estado: 'pendiente', fecha_estado: null, nota: null, de_camiones: false, mes_camiones: null, creado_por: ANA, ...base,
      }
    }
    if (tabla === 'transferencias') {
      return { tipo: 'transferencia', resumen: null, nota: null, mes_camiones: null, creado_por: ANA, ...base }
    }
    if (tabla === 'categorias') {
      return { clave: null, orden: 50, activa: true, cuenta_monotributo: false, concepto_deducible_id: null, ...base }
    }
    if (tabla === 'por_cobrar') {
      return {
        detalle: null, fecha_estimada: null, origen: 'manual', ref_externa: null,
        movimiento_id: null, cobrado_el: null, ...base,
      }
    }
    if (tabla === 'personas') return { activa: true, fecha_alta: null, ...base }
    if (tabla === 'conceptos_deducibles') return { activo: true, orden: 0, ...base }
    return base
  }

  function validar(tabla, fila) {
    if (tabla === 'movimientos') {
      if (!(Number(fila.monto) > 0)) throw new Error('El monto tiene que ser mayor a cero.')
      const cat = t.categorias.find((c) => c.id === fila.categoria_id)
      if (!cat || cat.area !== fila.area || cat.tipo !== fila.tipo) {
        throw new Error('La categoría no corresponde a esa área.')
      }
      if (fila.gasto_fijo_id && fila.periodo && t.movimientos.some(
        (m) => m.id !== fila.id && m.gasto_fijo_id === fila.gasto_fijo_id && m.periodo === fila.periodo && m.area === fila.area,
      )) {
        throw new Error('Ese vencimiento ya figura pagado. Fijate en los movimientos del mes.')
      }
      if (fila.moneda === 'USD' && !(Number(fila.monto_original) > 0 && Number(fila.cotizacion) > 0)) {
        throw new Error('Falta el monto en dólares o la cotización.')
      }
    }
    if (tabla === 'cuentas') {
      if (t.cuentas.some((c) => c.id !== fila.id && c.nombre.toLowerCase() === fila.nombre.toLowerCase())) {
        throw new Error('Ya hay una cuenta o tarjeta con ese nombre.')
      }
    }
    if (tabla === 'categorias') {
      if (t.categorias.some((c) => c.id !== fila.id && c.area === fila.area && c.tipo === fila.tipo
        && c.nombre.toLowerCase() === fila.nombre.toLowerCase())) {
        throw new Error('Ya hay una categoría con ese nombre en esa área.')
      }
    }
    if (tabla === 'transferencias' && fila.origen_id && fila.origen_id === fila.destino_id) {
      throw new Error('Elegí dos cuentas distintas.')
    }
  }

  return {
    demo: true,

    async sesion() {
      return { usuario: { id: ANA, email: 'ana@demo' } }
    },
    alCambiarSesion() {
      return () => {}
    },
    async entrar() {},
    async salir() {},
    enlace: { tipo: null, error: null },
    async recuperar() {},
    async cambiarContrasena() {},

    async listar(tabla, opciones = {}) {
      await esperar(60)
      const { orden, asc = true } = opciones
      let filas = (t[tabla] ?? []).filter((f) => cumple(f, opciones))
      if (orden) {
        filas = [...filas].sort((a, b) => {
          const r = a[orden] < b[orden] ? -1 : a[orden] > b[orden] ? 1 : 0
          return asc ? r : -r
        })
      }
      return copia(filas)
    },

    async insertar(tabla, fila) {
      await esperar()
      const nueva = completar(tabla, fila)
      validar(tabla, nueva)
      t[tabla] ??= []
      t[tabla].push(nueva)
      persistir()
      return copia(nueva)
    },

    async insertarVarios(tabla, filas) {
      await esperar()
      const nuevas = filas.map((f) => completar(tabla, f))
      // Entran todas o ninguna, como en la base.
      nuevas.forEach((n) => validar(tabla, n))
      t[tabla] ??= []
      t[tabla].push(...nuevas)
      persistir()
      return copia(nuevas)
    },

    async actualizarDonde(tabla, eq, cambios) {
      await esperar()
      const filas = t[tabla].filter((f) => cumple(f, { eq }))
      filas.forEach((f) => Object.assign(f, cambios))
      persistir()
      return copia(filas)
    },

    async borrarDonde(tabla, eq) {
      const ids = t[tabla].filter((f) => cumple(f, { eq })).map((f) => f.id)
      for (const id of ids) await this.borrar(tabla, id)
    },

    async actualizar(tabla, id, cambios, campoId = 'id') {
      await esperar()
      const fila = t[tabla].find((f) => f[campoId] === id)
      if (!fila) throw new Error('No se encontró el registro.')
      const nueva = { ...fila, ...cambios }
      if (tabla === 'movimientos') {
        nueva.creado_por = fila.creado_por
        nueva.updated_at = new Date().toISOString()
      }
      validar(tabla, nueva)
      Object.assign(fila, nueva)
      persistir()
      return copia(fila)
    },

    async borrar(tabla, id) {
      await esperar()
      if (tabla === 'categorias' && (t.movimientos.some((m) => m.categoria_id === id) || t.gastos_fijos.some((g) => g.categoria_id === id))) {
        const e = new Error('No se puede borrar porque está en uso.')
        e.enUso = true
        throw e
      }
      t[tabla] = t[tabla].filter((f) => f.id !== id)
      if (tabla === 'cheques') {
        t.movimientos = t.movimientos.filter((m) => m.cheque_id !== id)
      }
      if (tabla === 'cuentas') {
        t.movimientos.forEach((m) => { if (m.cuenta_id === id) m.cuenta_id = null })
        t.gastos_fijos.forEach((g) => { if (g.cuenta_id === id) g.cuenta_id = null })
        t.cheques.forEach((q) => { if (q.cuenta_id === id) q.cuenta_id = null })
        t.cuentas.forEach((c) => { if (c.cuenta_pago_id === id) c.cuenta_pago_id = null })
        t.transferencias = t.transferencias.filter((x) => x.origen_id !== id && x.destino_id !== id)
      }
      // Lo que hace ON DELETE en la base
      if (tabla === 'personas') {
        t.gastos_fijos = t.gastos_fijos.filter((g) => g.persona_id !== id)
        t.movimientos.forEach((m) => { if (m.persona_id === id) m.persona_id = null })
      }
      if (tabla === 'gastos_fijos') {
        t.movimientos.forEach((m) => { if (m.gasto_fijo_id === id) m.gasto_fijo_id = null })
      }
      if (tabla === 'movimientos') {
        const rutas = t.comprobantes.filter((c) => c.movimiento_id === id).map((c) => c.ruta)
        t.comprobantes = t.comprobantes.filter((c) => c.movimiento_id !== id)
        t.por_cobrar.forEach((p) => { if (p.movimiento_id === id) p.movimiento_id = null })
        this.borrarArchivos(rutas)
      }
      if (tabla === 'conceptos_deducibles') {
        t.movimientos.forEach((m) => { if (m.concepto_deducible_id === id) m.concepto_deducible_id = null })
        t.categorias.forEach((c) => { if (c.concepto_deducible_id === id) c.concepto_deducible_id = null })
      }
      persistir()
    },

    async rpc(nombre, args) {
      await esperar()
      if (nombre === 'estado_mis_cargas') {
        const ultima = datos.misCargas.syncs.at(-1)
        return [{
          conectado: datos.misCargas.conectado,
          url: datos.misCargas.url,
          ultima_sync: ultima?.created_at ?? null,
          ultima_ok: ultima?.ok ?? null,
          ultimo_detalle: ultima?.detalle ?? null,
        }]
      }
      if (nombre === 'saldos_cuentas') {
        const s = calcularSaldos(t.cuentas, t.movimientos, t.transferencias, t.cheques, hoy())
        return Object.entries(s).map(([cuenta_id, v]) => ({ cuenta_id, ...v }))
      }
      if (nombre === 'resumenes_tarjetas') {
        return calcularResumenes(t.cuentas, t.movimientos, args.p_desde)
      }
      if (nombre === 'cargar_fijos_vencidos') {
        // Lo mismo que cargar_fijos_vencidos_de() en 11_integridad.sql
        const hoyIso = hoy()
        let cargados = 0
        for (const g of t.gastos_fijos) {
          if (!g.activo || !g.automatico || !(Number(g.monto) > 0)) continue
          // Una cuenta de otra moneda no sirve: se carga sin cuenta.
          const deLaCuenta = t.cuentas.find((c) => c.id === g.cuenta_id)
          const cuenta = deLaCuenta && (deLaCuenta.tipo === 'tarjeta' || deLaCuenta.moneda === 'ARS') ? deLaCuenta : null
          let vueltas = 0
          while (g.proximo_vencimiento <= hoyIso && vueltas < 24) {
            // Como el índice único de la base: un pago por período y por área.
            const ya = (area) => t.movimientos.some((m) => m.gasto_fijo_id === g.id && m.periodo === g.proximo_vencimiento && m.area === area)
            // Con tarjeta cuenta el día en que vence el resumen, como cualquier compra.
            const resumen = cuenta?.tipo === 'tarjeta' ? resumenDe(g.proximo_vencimiento, cuenta) : null
            const comun = {
              tipo: 'gasto', fecha: resumen ? vencimientoDeResumen(resumen, cuenta) : g.proximo_vencimiento,
              fecha_compra: resumen ? g.proximo_vencimiento : null,
              nota: g.concepto, creado_por: null, origen: 'fijo',
              gasto_fijo_id: g.id, periodo: g.proximo_vencimiento, cuenta_id: cuenta?.id ?? null, resumen,
            }
            let nuevo = false
            if (Array.isArray(g.reparto) && g.reparto.length > 1) {
              const grupo = nuevoId()
              const montos = repartir(g.monto, g.reparto)
              const areaPersona = t.personas.find((x) => x.id === g.persona_id)?.area
              g.reparto.forEach((p, i) => {
                if (!(montos[i] > 0) || ya(p.area)) return
                t.movimientos.push(completar('movimientos', {
                  ...comun, area: p.area, categoria_id: p.categoria_id, monto: montos[i], grupo_id: grupo,
                  patente: p.area === 'camiones' ? g.patente : null,
                  persona_id: p.area === areaPersona ? g.persona_id : null,
                  concepto_deducible_id: t.categorias.find((c) => c.id === p.categoria_id)?.concepto_deducible_id ?? null,
                }))
                nuevo = true
              })
            } else if (!ya(g.area)) {
              const cat = t.categorias.find((c) => c.id === g.categoria_id)
              t.movimientos.push(completar('movimientos', {
                ...comun, area: g.area, categoria_id: g.categoria_id, monto: g.monto,
                persona_id: g.persona_id, patente: g.patente,
                concepto_deducible_id: cat?.concepto_deducible_id ?? null,
              }))
              nuevo = true
            }
            if (nuevo) cargados++
            g.proximo_vencimiento = siguienteVencimiento(g.proximo_vencimiento, g.frecuencia, g.dia_del_mes)
            vueltas++
          }
        }
        if (cargados) persistir()
        return cargados
      }
      if (nombre === 'guardar_conexion_mis_cargas') {
        datos.misCargas.conectado = Boolean(args.p_token?.trim())
        datos.misCargas.url = datos.misCargas.conectado ? args.p_url : null
        persistir()
        return null
      }
      throw new Error(`Función desconocida: ${nombre}`)
    },

    // Imita la Edge Function sincronizar-mis-cargas con números inventados.
    async funcion(nombre, cuerpo) {
      if (nombre !== 'sincronizar-mis-cargas') throw new Error(`Función desconocida: ${nombre}`)
      await esperar(600)
      if (!datos.misCargas.conectado) throw new Error('Falta conectar Mis Cargas en Ajustes.')
      const meses = []
      for (let m = cuerpo.desde; m <= cuerpo.hasta; m = sumarMeses(m, 1)) meses.push(m)
      let actualizados = 0
      for (const mes of meses) {
        PATENTES_DEMO.forEach((p, i) => {
          for (const d of detalleDemoMisCargas(mes, i)) {
            const cat = t.categorias.find((c) => c.area === 'camiones' && c.tipo === d.tipo && c.clave === d.clave)
            const fila = {
              tipo: d.tipo, area: 'camiones', categoria_id: cat.id, monto: d.monto, fecha: d.fecha, nota: d.nota,
              origen: 'mis_cargas', patente: d.patente, ref_externa: d.ref_externa, creado_por: null,
            }
            const existente = t.movimientos.find((m) => m.ref_externa === d.ref_externa)
            if (existente) Object.assign(existente, fila, { updated_at: new Date().toISOString() })
            else t.movimientos.push(completar('movimientos', fila))
            actualizados++
          }
        })
      }
      // Lo que deben los dadores (en Mis Cargas, viajes sin liquidar)
      t.por_cobrar = t.por_cobrar.filter((p) => p.origen !== 'mis_cargas')
      for (const d of DADORES_DEMO) {
        t.por_cobrar.push(completar('por_cobrar', {
          area: 'camiones', quien: d.dador, detalle: `${d.viajes} viajes sin liquidar`, monto: d.monto,
          origen: 'mis_cargas', ref_externa: `mis_cargas:dador:${d.dador}`,
        }))
      }
      const detalle = `${actualizados} registros de ${meses.length} meses`
      datos.misCargas.syncs.push({ created_at: new Date().toISOString(), ok: true, detalle })
      persistir()
      return { ok: true, actualizados, detalle }
    },

    async subirArchivo(ruta, blob) {
      archivos.set(ruta, blob)
      try {
        const guardados = archivosGuardados()
        guardados[ruta] = await blobADataUrl(blob)
        localStorage.setItem(CLAVE_ARCHIVOS, JSON.stringify(guardados))
      } catch {
        // no entra en el navegador: queda en memoria
      }
    },

    async urlArchivo(ruta) {
      if (archivos.has(ruta)) return URL.createObjectURL(archivos.get(ruta))
      const dataUrl = archivosGuardados()[ruta]
      if (dataUrl) return dataUrl
      throw new Error('En la demostración este archivo ya no está (se pierde al recargar si es grande).')
    },

    async bajarArchivo(ruta) {
      if (archivos.has(ruta)) return archivos.get(ruta)
      const dataUrl = archivosGuardados()[ruta]
      if (!dataUrl) throw new Error('Archivo no disponible en la demostración.')
      return (await fetch(dataUrl)).blob()
    },

    async borrarArchivos(rutas) {
      const guardados = archivosGuardados()
      for (const r of rutas) {
        archivos.delete(r)
        delete guardados[r]
      }
      try { localStorage.setItem(CLAVE_ARCHIVOS, JSON.stringify(guardados)) } catch { /* nada */ }
    },

    reiniciar({ vacia = false } = {}) {
      if (vacia) localStorage.setItem(CLAVE_VACIA, '1')
      else localStorage.removeItem(CLAVE_VACIA)
      localStorage.removeItem(CLAVE)
      localStorage.removeItem(CLAVE_ARCHIVOS)
    },
  }
}

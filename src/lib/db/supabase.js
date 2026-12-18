import { createClient } from '@supabase/supabase-js'
import { leerEnlace } from '../enlace.js'

// PostgREST devuelve como máximo 1000 filas por consulta; un año de
// movimientos de la familia puede pasarse, así que se pide por páginas.
const PAGINA = 1000

// Columna única para ordenar y paginar sin que las páginas se pisen. Las
// tablas que no tienen `id` usan su clave primaria.
const CLAVE_ORDEN = { configuracion: 'household_id', household_members: 'user_id' }

const BUCKET = 'comprobantes'

function traducirError(error) {
  const msg = error?.message || String(error)
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return new Error('No hay conexión. Revisá internet y probá de nuevo.')
  }
  if (/Invalid login credentials/i.test(msg)) {
    return new Error('El email o la contraseña no son correctos.')
  }
  if (/Email not confirmed/i.test(msg)) {
    return new Error('Falta confirmar el email de esta cuenta.')
  }
  if (/cuentas_household_id_nombre_key/i.test(msg)) {
    return new Error('Ya hay una cuenta o tarjeta con ese nombre.')
  }
  if (/categorias_household_id_area_tipo_nombre_key/i.test(msg)) {
    return new Error('Ya hay una categoría con ese nombre en esa área.')
  }
  if (/update or delete on table .* violates foreign key constraint/i.test(msg)) {
    const e = new Error('No se puede borrar porque está en uso.')
    e.enUso = true
    return e
  }
  if (/mis_cargas_conexion_url_check/i.test(msg)) {
    return new Error('La dirección tiene que ser la de Mis Cargas: https://….supabase.co/functions/v1/ingreso-mensual')
  }
  if (/movimientos_un_pago_por_periodo/i.test(msg)) {
    return new Error('Ese vencimiento ya figura pagado. Fijate en los movimientos del mes.')
  }
  if (/mime type|invalid_mime/i.test(msg)) {
    return new Error('Solo se pueden adjuntar fotos o PDF.')
  }
  if (/exceeded the maximum allowed size|Payload too large/i.test(msg)) {
    return new Error('El archivo pesa más de 10 MB.')
  }
  if (/should be at least|weak.?password/i.test(msg)) {
    return new Error('La contraseña es muy corta o muy fácil. Probá con una más larga.')
  }
  if (/should be different from the old/i.test(msg)) {
    return new Error('Tiene que ser distinta de la anterior.')
  }
  if (/rate limit|only request this after|security purposes/i.test(msg)) {
    return new Error('Ya se mandó un mail hace poco. Esperá unos minutos y probá de nuevo.')
  }
  if (/JWT expired|invalid JWT/i.test(msg)) {
    return new Error('La sesión venció. Volvé a entrar.')
  }
  return new Error(msg)
}

function aplicarFiltros(q, { eq = {}, gte = {}, lte = {}, no = {}, en = {} }) {
  for (const [k, v] of Object.entries(en)) q = q.in(k, v)
  for (const [k, v] of Object.entries(eq)) q = v === null ? q.is(k, null) : q.eq(k, v)
  for (const [k, v] of Object.entries(no)) q = v === null ? q.not(k, 'is', null) : q.neq(k, v)
  for (const [k, v] of Object.entries(gte)) q = q.gte(k, v)
  for (const [k, v] of Object.entries(lte)) q = q.lte(k, v)
  return q
}

export function crearSupabase(url, clave) {
  // Antes de crear el cliente: la librería lee el link del mail y borra el #.
  const enlace = typeof window === 'undefined' ? { tipo: null, error: null } : leerEnlace(window.location.hash)
  if (enlace.error && typeof window !== 'undefined') {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }
  const cliente = createClient(url, clave, {
    auth: { persistSession: true, autoRefreshToken: true },
  })

  return {
    demo: false,

    async sesion() {
      const { data, error } = await cliente.auth.getSession()
      if (error) throw traducirError(error)
      return data.session ? { usuario: data.session.user } : null
    },

    alCambiarSesion(cb) {
      const { data } = cliente.auth.onAuthStateChange((_evento, sesion) => {
        cb(sesion ? { usuario: sesion.user } : null)
      })
      return () => data.subscription.unsubscribe()
    },

    async entrar(email, contrasena) {
      const { error } = await cliente.auth.signInWithPassword({ email, password: contrasena })
      if (error) throw traducirError(error)
    },

    async salir() {
      await cliente.auth.signOut()
    },

    /** Si la app se abrió desde el link de un mail: { tipo: 'invite' | 'recovery' | null, error }. */
    enlace,

    /** Manda el mail para elegir una contraseña nueva. Vuelve a esta misma app. */
    async recuperar(email) {
      const { error } = await cliente.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      if (error) throw traducirError(error)
    },

    async cambiarContrasena(contrasena) {
      const { error } = await cliente.auth.updateUser({ password: contrasena })
      if (error) throw traducirError(error)
    },

    async listar(tabla, opciones = {}) {
      const { orden, asc = true } = opciones
      const filas = []
      for (let desde = 0; ; desde += PAGINA) {
        let q = aplicarFiltros(cliente.from(tabla).select('*'), opciones)
        if (orden) q = q.order(orden, { ascending: asc })
        q = q.order(CLAVE_ORDEN[tabla] ?? 'id', { ascending: true })
        const { data, error } = await q.range(desde, desde + PAGINA - 1)
        if (error) throw traducirError(error)
        filas.push(...data)
        if (data.length < PAGINA) return filas
      }
    },

    async insertar(tabla, fila) {
      const { data, error } = await cliente.from(tabla).insert(fila).select().single()
      if (error) throw traducirError(error)
      return data
    },

    /** Varias filas en una sola operación: entran todas o ninguna. */
    async insertarVarios(tabla, filas) {
      if (!filas.length) return []
      const { data, error } = await cliente.from(tabla).insert(filas).select()
      if (error) throw traducirError(error)
      return data
    },

    async actualizarDonde(tabla, eq, cambios) {
      let q = cliente.from(tabla).update(cambios)
      for (const [k, v] of Object.entries(eq)) q = q.eq(k, v)
      const { data, error } = await q.select()
      if (error) throw traducirError(error)
      return data
    },

    async borrarDonde(tabla, eq) {
      let q = cliente.from(tabla).delete()
      for (const [k, v] of Object.entries(eq)) q = q.eq(k, v)
      const { error } = await q
      if (error) throw traducirError(error)
    },

    async actualizar(tabla, id, cambios, campoId = 'id') {
      const { data, error } = await cliente.from(tabla).update(cambios).eq(campoId, id).select().single()
      if (error) throw traducirError(error)
      return data
    },

    async borrar(tabla, id) {
      const { error } = await cliente.from(tabla).delete().eq('id', id)
      if (error) throw traducirError(error)
    },

    async rpc(nombre, args = {}) {
      const { data, error } = await cliente.rpc(nombre, args)
      if (error) throw traducirError(error)
      return data
    },

    // Archivos de comprobantes (Storage, bucket privado)
    async subirArchivo(ruta, blob, tipo) {
      const { error } = await cliente.storage.from(BUCKET).upload(ruta, blob, { contentType: tipo, upsert: false })
      if (error) throw traducirError(error)
    },

    async urlArchivo(ruta) {
      const { data, error } = await cliente.storage.from(BUCKET).createSignedUrl(ruta, 60 * 60)
      if (error) throw traducirError(error)
      return data.signedUrl
    },

    async bajarArchivo(ruta) {
      const { data, error } = await cliente.storage.from(BUCKET).download(ruta)
      if (error) throw traducirError(error)
      return data
    },

    async borrarArchivos(rutas) {
      if (!rutas.length) return
      const { error } = await cliente.storage.from(BUCKET).remove(rutas)
      if (error) throw traducirError(error)
    },

    async funcion(nombre, cuerpo = {}) {
      let { data, error } = await cliente.functions.invoke(nombre, { body: cuerpo })
      // Con la pestaña abierta mucho tiempo (o la compu suspendida), el permiso
      // de la sesión puede vencer justo antes: se renueva y se prueba otra vez.
      if (error?.context?.status === 401) {
        const { error: sinRenovar } = await cliente.auth.refreshSession()
        if (!sinRenovar) ({ data, error } = await cliente.functions.invoke(nombre, { body: cuerpo }))
      }
      if (error) {
        // El detalle útil viene en el cuerpo de la respuesta de la función.
        let detalle = error.message
        try {
          const json = await error.context?.json?.()
          if (json?.error) detalle = json.error
        } catch {
          // sin cuerpo legible: queda el mensaje genérico
        }
        throw traducirError(new Error(detalle))
      }
      return data
    },
  }
}

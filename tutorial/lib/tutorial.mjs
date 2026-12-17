// Herramientas comunes para grabar el tutorial con Playwright.
//
// Cada escena abre un iPhone 15 emulado, graba un video y deja el
// localStorage de la demo en tutorial/estado/<id>.json para que la escena
// siguiente siga desde ahí. Encima de la app se dibuja una capa (foco,
// cartel y toque) con page.evaluate: el código de la app no se toca.

import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
export const URL_APP = process.env.TUTORIAL_URL ?? 'http://127.0.0.1:5180'
export const ESTADOS = join(RAIZ, 'estado')
export const CRUDOS = join(RAIZ, 'salida', 'crudos')
// Playwright viene instalado de forma global (no es dependencia del proyecto).
const { chromium, devices } = createRequire(import.meta.url)('playwright')
// Los campos de fecha toman el formato del idioma del sistema, no el de la
// página: sin esto se ven como mm/dd/aaaa.
const LANZAR = {
  args: ['--lang=es-AR'],
  env: { ...process.env, LANG: 'es_AR.UTF-8', LANGUAGE: 'es_AR:es', LC_ALL: 'es_AR.UTF-8' },
}
const CAPA = readFileSync(join(RAIZ, 'lib', 'capa.js'), 'utf8')

// Todas las escenas pasan el mismo día: así las fechas de la demo (y lo que
// vence "en 2 días") se ven siempre igual, aunque se regenere otro día.
export const HOY = new Date('2026-12-30T10:00:00-03:00')

// iPhone 15: 393 × 659 puntos de pantalla útil en Safari, a ×3. El video
// final queda de 1080 de ancho, vertical, con la misma proporción.
export const DISPOSITIVO = devices['iPhone 15']
export const VIDEO = { ancho: 1080, alto: 1812 }

// TUTORIAL_RAPIDO=1: prueba las escenas sin video y con pausas cortas.
const RAPIDO = process.env.TUTORIAL_RAPIDO === '1'
const pausa = (ms) => new Promise((r) => setTimeout(r, RAPIDO ? Math.min(ms, 700) : ms))

/** Cuánto dejar un cartel a la vista según lo que hay que leer. */
export function tiempoDeLectura(texto) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean).length
  return Math.max(1300, Math.min(4200, 500 + palabras * 240))
}

/**
 * Prepara la demo sin grabar: datos de ejemplo o "empezar de cero", con el
 * hogar sin la palabra "demostración" (el de ellos tiene su propio nombre).
 */
export async function prepararEstado(tipo, archivo, { perfiles = [] } = {}) {
  const navegador = await chromium.launch(LANZAR)
  const contexto = await navegador.newContext({ ...DISPOSITIVO, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' })
  await contexto.clock.setFixedTime(HOY)
  const page = await contexto.newPage()
  await page.goto(URL_APP)
  await page.evaluate((vacia) => {
    localStorage.clear()
    if (vacia) localStorage.setItem('cuentas-familia-demo-vacia', '1')
  }, tipo === 'vacio')
  await page.goto(URL_APP)
  await page.waitForSelector('main', { timeout: 15000 })
  await page.evaluate((ejemplo) => {
    const clave = 'cuentas-familia-demo-v12'
    const datos = JSON.parse(localStorage.getItem(clave))
    datos.tablas.households[0].nombre = 'Familia'
    // Con unas semanas de uso, la guía ya la cerraron.
    if (ejemplo) datos.tablas.configuracion = datos.tablas.configuracion.map((c) => ({ ...c, guia_cerrada: true }))
    localStorage.setItem(clave, JSON.stringify(datos))
  }, tipo === 'ejemplo')
  await page.reload()
  await page.waitForSelector('main')
  for (const nombre of perfiles) {
    await page.evaluate(async (n) => {
      const { useStore } = await import('/src/store/useStore.js')
      await useStore.getState().agregarPerfil(n)
    }, nombre)
  }
  mkdirSync(dirname(archivo), { recursive: true })
  await contexto.storageState({ path: archivo })
  await navegador.close()
}

/**
 * Graba una escena. `desde` es el archivo de estado con el que arranca;
 * al terminar se guarda el estado en tutorial/estado/<id>.json.
 *
 * El video se toma con el screencast de Chromium a la resolución real del
 * iPhone (×3): el recordVideo de Playwright graba a 393 × 659 y no agranda.
 * Llegan cuadros solo cuando algo cambia; con la hora de cada uno se arma
 * después un video parejo a 30 cuadros por segundo.
 */
export async function grabarEscena(escena) {
  const { id } = escena
  mkdirSync(CRUDOS, { recursive: true })
  mkdirSync(ESTADOS, { recursive: true })
  const dirCuadros = join(CRUDOS, id)
  rmSync(dirCuadros, { recursive: true, force: true })
  mkdirSync(dirCuadros, { recursive: true })
  const desde = escena.desde ? join(ESTADOS, `${escena.desde}.json`) : undefined
  if (desde && !existsSync(desde)) throw new Error(`Falta el estado ${escena.desde}: grabá antes esa escena.`)

  const navegador = await chromium.launch(LANZAR)
  const contexto = await navegador.newContext({
    ...DISPOSITIVO,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    storageState: desde,
  })
  await contexto.clock.setFixedTime(HOY)
  await contexto.addInitScript(CAPA)
  const page = await contexto.newPage()
  page.on('pageerror', (e) => console.error(`  [${id}] error en la página: ${e.message}`))

  // Cuadros: [segundos, archivo]
  const cuadros = []
  const cdp = await contexto.newCDPSession(page)
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const archivo = `${String(cuadros.length).padStart(6, '0')}.jpg`
    writeFileSync(join(dirCuadros, archivo), Buffer.from(data, 'base64'))
    cuadros.push([metadata.timestamp ?? Date.now() / 1000, archivo])
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  const ancho = Math.round(DISPOSITIVO.viewport.width * DISPOSITIVO.deviceScaleFactor)
  const alto = Math.round(DISPOSITIVO.viewport.height * DISPOSITIVO.deviceScaleFactor)
  if (!RAPIDO) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: ancho, maxHeight: alto, everyNthFrame: 1 })

  const t = herramientas(page)
  let comienzo = null
  t.comenzar = async () => {
    await t.capa()
    await pausa(400)
    comienzo = Date.now() / 1000
  }
  try {
    await escena.correr(t)
    await pausa(1200)
  } catch (e) {
    await page.screenshot({ path: join(CRUDOS, `${id}-error.png`) }).catch(() => {})
    await navegador.close()
    throw e
  }
  const fin = Date.now() / 1000
  await cdp.send('Page.stopScreencast').catch(() => {})
  await contexto.storageState({ path: join(ESTADOS, `${id}.json`) })
  await contexto.close()
  await navegador.close()
  rmSync(join(CRUDOS, `${id}-error.png`), { force: true })
  if (RAPIDO) { rmSync(dirCuadros, { recursive: true, force: true }); return { id, duracion: 0 } }
  const duracion = armarVideoDeCuadros(id, cuadros, comienzo ?? cuadros[0]?.[0] ?? fin, fin)
  rmSync(dirCuadros, { recursive: true, force: true })
  writeFileSync(join(CRUDOS, `${id}.json`), JSON.stringify({ id, parte: escena.parte, titulo: escena.titulo, duracion }, null, 2))
  return { id, duracion }
}

/** Arma crudos/<id>.mp4 (30 cuadros por segundo, sin audio) desde `inicio` hasta `fin`. */
function armarVideoDeCuadros(id, cuadros, inicio, fin) {
  // La hora de los cuadros viene del navegador; se alinea con el reloj de acá
  // usando el último cuadro antes de empezar como punto de partida.
  const lista = []
  let previo = null
  for (const [ts, archivo] of cuadros) {
    if (ts < inicio) { previo = [inicio, archivo]; continue }
    if (previo) { lista.push(previo); previo = null }
    lista.push([ts, archivo])
  }
  if (previo) lista.push(previo)
  if (!lista.length) throw new Error(`${id}: no llegó ningún cuadro`)
  let texto = 'ffconcat version 1.0\n'
  for (let i = 0; i < lista.length; i++) {
    const hasta = i + 1 < lista.length ? lista[i + 1][0] : fin
    const dur = Math.max(0.001, hasta - lista[i][0])
    texto += `file '${join(CRUDOS, id, lista[i][1])}'\nduration ${dur.toFixed(4)}\n`
  }
  texto += `file '${join(CRUDOS, id, lista.at(-1)[1])}'\n`
  const archivoLista = join(CRUDOS, id, 'lista.txt')
  writeFileSync(archivoLista, texto)
  const salida = join(CRUDOS, `${id}.mp4`)
  const r = spawnSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', archivoLista,
    '-vf', `scale=${VIDEO.ancho}:${VIDEO.alto}:flags=lanczos,fps=30,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-an', salida,
  ], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error(`${id}: ffmpeg falló`)
  return Math.round((fin - lista[0][0]) * 10) / 10
}

/** Las acciones que usan las escenas. */
export function herramientas(page) {
  const t = { page }

  /** Asegura que la capa esté en la página (después de cada recarga). */
  t.capa = async () => {
    await page.waitForFunction(() => Boolean(window.__tuto))
    await page.evaluate(() => window.__tuto.instalar())
  }

  t.esperar = (ms) => pausa(ms)

  /** Un elemento: por texto visible, por rol o por selector CSS. */
  // Siempre el primero que se ve: en el celular hay partes de la pantalla de
  // computadora que están en la página pero ocultas.
  t.el = (que) => {
    if (typeof que !== 'string') return que
    if (que.startsWith('css=')) return page.locator(que.slice(4)).filter({ visible: true }).first()
    if (que.startsWith('lbl=')) return page.getByLabel(que.slice(4)).filter({ visible: true }).first()
    if (que.startsWith('rol=')) {
      const [rol, nombre] = que.slice(4).split(':')
      return page.getByRole(rol, { name: nombre, exact: true }).filter({ visible: true }).first()
    }
    return page.getByText(que, { exact: true }).filter({ visible: true }).first()
  }

  /** Lleva el elemento al centro de la pantalla y espera a que se quede quieto. */
  t.traer = async (que) => {
    const loc = t.el(que)
    await loc.waitFor({ state: 'visible', timeout: 15000 })
    await loc.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    let previa = null
    for (let i = 0; i < 40; i++) {
      await pausa(120)
      const caja = await loc.boundingBox()
      if (caja && previa && Math.abs(caja.x - previa.x) < 1 && Math.abs(caja.y - previa.y) < 1 && Math.abs(caja.height - previa.height) < 1) break
      previa = caja
    }
    return loc
  }

  /** Ilumina un elemento con un mensaje y lo deja a la vista. */
  t.mostrar = async (que, texto, { ms, margen = 6 } = {}) => {
    const loc = await t.traer(que)
    await t.capa()
    const caja = await loc.boundingBox()
    await page.evaluate(({ caja, texto, margen }) => window.__tuto.foco(caja, texto, margen), { caja, texto, margen })
    await pausa(ms ? Math.round(ms * 0.7) : tiempoDeLectura(texto))
    return loc
  }

  /** Ilumina, muestra el dedo y toca. */
  t.tocar = async (que, texto, { despues = 1500, ms } = {}) => {
    const loc = texto ? await t.mostrar(que, texto, { ms }) : await t.traer(que)
    const caja = await loc.boundingBox()
    await t.capa()
    await page.evaluate(({ x, y }) => window.__tuto.toque(x, y), { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 })
    await pausa(350)
    await page.evaluate(() => window.__tuto.limpiar())
    await loc.tap()
    // Las pausas de cada escena se pensaron largas: el video va más ágil.
    await pausa(Math.round(despues * 0.6))
    return loc
  }

  /** Escribe despacio en un campo, con el foco puesto. */
  t.escribir = async (que, valor, texto, { despues = 400 } = {}) => {
    const loc = texto ? await t.mostrar(que, texto) : await t.traer(que)
    await t.capa()
    await loc.tap()
    await loc.fill('')
    await loc.pressSequentially(String(valor), { delay: 55 })
    await pausa(300)
    await page.evaluate(() => window.__tuto.limpiar())
    await pausa(despues)
    return loc
  }

  /** Elige una opción de una lista desplegable. */
  t.elegir = async (que, opcion, texto, { despues = 500 } = {}) => {
    const loc = texto ? await t.mostrar(que, texto) : await t.traer(que)
    if (typeof opcion === 'string') {
      // Por el texto que se ve: exacto, o el primero que empieza así.
      const valor = await loc.evaluate((sel, txt) => {
        const ops = [...sel.options]
        const o = ops.find((x) => x.text.trim() === txt) ?? ops.find((x) => x.text.trim().startsWith(txt))
        return o ? o.value : null
      }, opcion)
      if (valor === null) throw new Error(`No hay una opción "${opcion}"`)
      await loc.selectOption(valor)
    } else await loc.selectOption(opcion)
    await pausa(400)
    await page.evaluate(() => window.__tuto.limpiar())
    await pausa(despues)
    return loc
  }

  /** Pone una fecha en un campo de fecha. */
  t.fecha = async (que, iso, texto, { despues = 500 } = {}) => {
    const loc = texto ? await t.mostrar(que, texto) : await t.traer(que)
    await loc.fill(iso)
    await pausa(400)
    await page.evaluate(() => window.__tuto.limpiar())
    await pausa(despues)
    return loc
  }

  /** Un cartel sin foco: para presentar o cerrar un tema. */
  t.cartel = async (texto, { ms } = {}) => {
    await t.capa()
    await page.evaluate((x) => window.__tuto.cartel(x), texto)
    await pausa(ms ?? tiempoDeLectura(texto) + 200)
    await page.evaluate(() => window.__tuto.limpiar())
    await pausa(300)
  }

  /** Toca una pestaña de la barra de abajo. */
  t.pestana = (nombre, texto, op) => t.tocar(`css=nav[aria-label="Secciones"] :is(a,button):has-text("${nombre}")`, texto, op)

  /** Toca la flecha de volver del encabezado. */
  t.volver = (texto, op) => t.tocar('css=header [aria-label="Volver"], main [aria-label="Volver"], [aria-label="Volver"]', texto, op)

  /** En Primeros pasos: abre el paso n si está cerrado. */
  t.abrirPaso = async (n, texto = 'Tocá el paso para abrirlo.') => {
    const sel = `css=ol > li:nth-child(${n}) button[aria-expanded]`
    await t.traer(sel)
    if ((await t.el(sel).getAttribute('aria-expanded')) !== 'true') await t.tocar(sel, texto)
  }

  /** En el formulario de carga: elige una categoría, abriendo la lista entera si hace falta. */
  t.categoria = async (nombre, texto) => {
    const chip = `css=form .chip:text-is("${nombre}")`
    if (!(await t.el(chip).isVisible())) await t.tocar('css=form button:has-text("Ver las")', 'Si no está entre las primeras, "Ver las … categorías".')
    await t.tocar(chip, texto)
  }

  t.limpiar = () => page.evaluate(() => window.__tuto.limpiar())

  /** Ir a una pantalla sin mostrar el camino (solo para preparar). */
  t.ir = async (ruta) => {
    await page.goto(`${URL_APP}${ruta}`)
    await page.waitForSelector('main, form, h1', { timeout: 15000 })
    await pausa(600)
    await t.capa()
  }

  /** Abre una lámina (tutorial/laminas/laminas.html#nombre) y pasa al paso indicado. */
  t.lamina = async (nombre) => {
    await page.goto(`file://${join(RAIZ, 'laminas', 'laminas.html')}#${nombre}`)
    await page.waitForLoadState('load')
    await pausa(500)
    await t.capa()
  }
  t.paso = async (n, ms = 700) => {
    await page.evaluate((x) => window.paso(x), n)
    await pausa(ms)
  }

  /** Corre algo del store de la app, fuera de cámara (preparación). */
  t.store = (fn, arg) => page.evaluate(async ({ cuerpo, arg }) => {
    const { useStore } = await import('/src/store/useStore.js')
    return new Function('s', 'arg', `return (${cuerpo})(s, arg)`)(useStore.getState(), arg)
  }, { cuerpo: fn.toString(), arg })

  /** Desplaza la pantalla (para que se vea que hay más abajo). */
  t.bajar = async (px = 400) => {
    await page.evaluate((d) => window.scrollBy({ top: d, behavior: 'smooth' }), px)
    await pausa(900)
  }

  t.arriba = async () => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
    await pausa(800)
  }

  return t
}

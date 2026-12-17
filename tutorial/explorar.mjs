// Ayuda para escribir escenas: saca capturas de página entera de varias rutas
// con un estado dado. node tutorial/explorar.mjs <estado> <carpeta> /ruta1 /ruta2 …
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ESTADOS, URL_APP, HOY, DISPOSITIVO, prepararEstado } from './lib/tutorial.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [estado, carpeta, ...rutas] = process.argv.slice(2)
const archivo = join(ESTADOS, `${estado}.json`)
if (!existsSync(archivo) && estado === 'base-ejemplo') await prepararEstado('ejemplo', archivo, { perfiles: ['Ana', 'Pablo'] })
const nav = await chromium.launch()
const ctx = await nav.newContext({ ...DISPOSITIVO, deviceScaleFactor: 1, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', storageState: archivo })
await ctx.clock.setFixedTime(HOY)
const page = await ctx.newPage()
for (const r of rutas) {
  await page.goto(URL_APP + r)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: join(carpeta, r.replace(/[^a-z0-9]+/gi, '_') + '.png'), fullPage: true })
}
await nav.close()

// Arma el video completo y uno por parte con lo que grabó grabar.mjs.
//
//   node tutorial/armar.mjs
//
// Sale en tutorial/salida/:
//   tutorial-completo.mp4   portada + las 14 partes, con capítulos
//   partes/NN-….mp4         cada parte sola, para mandar por WhatsApp
//   CAPITULOS.md            el índice con los tiempos
// Todo vertical, 1080 × 1812, H.264, 30 cuadros por segundo y sin audio.

import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { RAIZ, CRUDOS, VIDEO } from './lib/tutorial.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const SALIDA = join(RAIZ, 'salida')
const PLACAS = join(SALIDA, 'placas')
const PARTES_DIR = join(SALIDA, 'partes')

export const PARTES = {
  1: 'Dejar la app en el iPhone',
  2: 'La cuenta y la primera entrada',
  3: 'Quién es cada uno',
  4: 'Primeros pasos',
  5: 'El Resumen',
  6: 'Movimientos',
  7: 'Cuentas y pases de plata',
  8: 'Tarjetas de crédito',
  9: 'Cheques',
  10: 'Gastos fijos y vencimientos',
  11: 'Sueldos',
  12: 'Camiones',
  13: 'Ajustes',
  14: 'Para terminar',
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error(`ffmpeg falló: ${args.join(' ')}`)
}

function duracion(archivo) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', archivo], { encoding: 'utf8' })
  return Number(r.stdout.trim())
}

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function reloj(seg) {
  const s = Math.round(seg)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Las placas se dibujan en HTML, con la letra y los colores de la app.
// La página se arma con setContent (about:blank), que no puede leer file://:
// fuentes e ícono van embebidos.
const datos = (ruta, tipo) => `data:${tipo};base64,${readFileSync(ruta).toString('base64')}`
const FUENTES = join(RAIZ, '..', 'node_modules', '@fontsource', 'ibm-plex-sans', 'files')
const ESTILO = `
@font-face { font-family: Plex; font-weight: 400; src: url('${datos(join(FUENTES, 'ibm-plex-sans-latin-400-normal.woff2'), 'font/woff2')}'); }
@font-face { font-family: Plex; font-weight: 600; src: url('${datos(join(FUENTES, 'ibm-plex-sans-latin-600-normal.woff2'), 'font/woff2')}'); }
html, body { margin: 0; width: ${VIDEO.ancho}px; height: ${VIDEO.alto}px; }
body { background: #f2ede6; color: #26231f; font-family: Plex, sans-serif; display: flex; flex-direction: column;
  justify-content: center; padding: 0 110px; box-sizing: border-box; }
.icono { width: 190px; height: 190px; border-radius: 44px; box-shadow: 0 12px 40px rgba(0,0,0,.18); margin-bottom: 70px; }
.chico { font-size: 44px; color: #6c665d; font-weight: 400; margin: 0 0 24px; }
h1 { font-size: 104px; line-height: 1.08; margin: 0; font-weight: 600; }
.num { font-size: 230px; line-height: 1; font-weight: 600; color: #33658a; margin: 0 0 30px; }
.raya { width: 150px; height: 12px; background: #ffd54a; border-radius: 6px; margin: 60px 0 0; }
.pie { position: absolute; left: 110px; right: 110px; bottom: 120px; font-size: 38px; color: #6c665d; }
`

async function dibujarPlacas(partes) {
  mkdirSync(PLACAS, { recursive: true })
  const navegador = await chromium.launch()
  const page = await navegador.newPage({ viewport: { width: VIDEO.ancho, height: VIDEO.alto } })
  const rutaIcono = join(RAIZ, '..', 'public', 'icons', 'icon-512.png')
  const iconoOk = existsSync(rutaIcono)
  const icono = iconoOk ? datos(rutaIcono, 'image/png') : ''
  await page.setContent(`<style>${ESTILO}</style>
    ${iconoOk ? `<img class="icono" src="${icono}">` : ''}
    <p class="chico">Video tutorial</p>
    <h1>Cómo usar Cuentas de la familia</h1>
    <div class="raya"></div>
    <p class="pie">${partes.length} partes · en el iPhone · sin sonido</p>`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(PLACAS, 'portada.png') })
  for (const n of partes) {
    await page.setContent(`<style>${ESTILO}</style>
      <p class="num">${n}</p>
      <h1>${PARTES[n]}</h1>
      <div class="raya"></div>
      <p class="pie">Parte ${n} de ${partes.length}</p>`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(200)
    await page.screenshot({ path: join(PLACAS, `parte-${String(n).padStart(2, '0')}.png`) })
  }
  await navegador.close()
}

function clipDePlaca(png, segundos, salida) {
  ffmpeg(['-loop', '1', '-t', String(segundos), '-i', png,
    '-vf', `scale=${VIDEO.ancho}:${VIDEO.alto},fps=30,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-an', salida])
}

function unir(archivos, salida, extra = []) {
  const lista = join(SALIDA, `lista-${slug(salida)}.txt`)
  writeFileSync(lista, archivos.map((a) => `file '${a}'`).join('\n') + '\n')
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', lista, ...extra, '-c', 'copy', '-an', '-movflags', '+faststart', salida])
  rmSync(lista)
}

// --- Escenas grabadas, agrupadas por parte ---
const escenas = readdirSync(CRUDOS)
  .filter((a) => a.endsWith('.json'))
  .map((a) => JSON.parse(readFileSync(join(CRUDOS, a), 'utf8')))
  .filter((e) => existsSync(join(CRUDOS, `${e.id}.mp4`)))
  .sort((a, b) => a.id.localeCompare(b.id))
const porParte = new Map()
for (const e of escenas) {
  if (!porParte.has(e.parte)) porParte.set(e.parte, [])
  porParte.get(e.parte).push(e)
}
const partes = [...porParte.keys()].sort((a, b) => a - b)
const faltan = Object.keys(PARTES).map(Number).filter((n) => !porParte.has(n))
if (faltan.length) console.warn(`Atención: faltan grabar las partes ${faltan.join(', ')}`)

await dibujarPlacas(partes)
mkdirSync(PARTES_DIR, { recursive: true })
const portada = join(PLACAS, 'portada.mp4')
clipDePlaca(join(PLACAS, 'portada.png'), 4, portada)

const capitulos = []
const archivosCompleto = [portada]
let t = duracion(portada)
const filasEscenas = []
for (const n of partes) {
  const placa = join(PLACAS, `parte-${String(n).padStart(2, '0')}.mp4`)
  clipDePlaca(join(PLACAS, `parte-${String(n).padStart(2, '0')}.png`), 2, placa)
  const videos = porParte.get(n).map((e) => join(CRUDOS, `${e.id}.mp4`))
  const archivoParte = join(PARTES_DIR, `${String(n).padStart(2, '0')}-${slug(PARTES[n])}.mp4`)
  unir([placa, ...videos], archivoParte)
  const dParte = duracion(archivoParte)
  capitulos.push({ n, titulo: PARTES[n], inicio: t, duracion: dParte, archivo: archivoParte })
  let tEscena = t + duracion(placa)
  for (const e of porParte.get(n)) {
    const d = duracion(join(CRUDOS, `${e.id}.mp4`))
    filasEscenas.push({ ...e, inicio: tEscena, dur: d })
    tEscena += d
  }
  archivosCompleto.push(archivoParte)
  t += dParte
}

// Capítulos dentro del MP4 (los muestran VLC, QuickTime y otros reproductores).
const meta = [';FFMETADATA1', 'title=Cómo usar Cuentas de la familia']
for (const c of capitulos) {
  meta.push('[CHAPTER]', 'TIMEBASE=1/1000', `START=${Math.round(c.inicio * 1000)}`, `END=${Math.round((c.inicio + c.duracion) * 1000)}`, `title=${c.n}. ${c.titulo}`)
}
const archivoMeta = join(SALIDA, 'capitulos.ffmeta')
writeFileSync(archivoMeta, meta.join('\n') + '\n')
const sinCapitulos = join(SALIDA, 'sin-capitulos.mp4')
unir(archivosCompleto, sinCapitulos)
const completo = join(SALIDA, 'tutorial-completo.mp4')
ffmpeg(['-i', sinCapitulos, '-i', archivoMeta, '-map', '0', '-map_metadata', '1', '-map_chapters', '1', '-c', 'copy', '-movflags', '+faststart', completo])
rmSync(sinCapitulos)
rmSync(archivoMeta)

const mb = (a) => (Number(spawnSync('stat', ['-c', '%s', a], { encoding: 'utf8' }).stdout) / 1e6).toFixed(1)
let md = '# Cómo usar Cuentas de la familia — índice\n\n'
md += `Video completo: \`tutorial-completo.mp4\` (${reloj(duracion(completo))}, ${mb(completo)} MB). Vertical, sin sonido.\n\n`
md += '| Parte | Empieza en | Dura | Video suelto |\n|---|---|---|---|\n'
for (const c of capitulos) md += `| ${c.n}. ${c.titulo} | ${reloj(c.inicio)} | ${reloj(c.duracion)} | \`partes/${c.archivo.split('/').pop()}\` (${mb(c.archivo)} MB) |\n`
md += '\n## Escenas\n\n| Escena | Parte | Empieza en | Dura |\n|---|---|---|---|\n'
for (const e of filasEscenas) md += `| ${e.id} — ${e.titulo} | ${e.parte} | ${reloj(e.inicio)} | ${reloj(e.dur)} |\n`
writeFileSync(join(SALIDA, 'CAPITULOS.md'), md)
console.log(md)

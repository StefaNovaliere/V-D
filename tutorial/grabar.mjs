// Graba las escenas del tutorial, en orden.
//
//   node tutorial/grabar.mjs            todas
//   node tutorial/grabar.mjs 06 07      solo las que empiezan con 06 o 07
//
// Necesita la app corriendo en modo demostración (sin variables de
// Supabase): npx vite --port 5180 --strictPort --host 127.0.0.1

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ESTADOS, RAIZ, grabarEscena, prepararEstado } from './lib/tutorial.mjs'

const filtros = process.argv.slice(2)
const archivos = readdirSync(join(RAIZ, 'escenas')).filter((a) => a.endsWith('.mjs')).sort()
const elegidas = archivos.filter((a) => !filtros.length || filtros.some((f) => a.startsWith(f)))

// Los dos puntos de partida: el primer día (sin nada) y la app con unas
// semanas de uso (los datos de ejemplo, con los dos nombres de la cuenta).
const BASES = {
  'base-vacio': () => prepararEstado('vacio', join(ESTADOS, 'base-vacio.json')),
  'base-ejemplo': () => prepararEstado('ejemplo', join(ESTADOS, 'base-ejemplo.json'), { perfiles: ['Ana', 'Pablo'] }),
}
const preparadas = new Set()

for (const archivo of elegidas) {
  const { default: escena } = await import(pathToFileURL(join(RAIZ, 'escenas', archivo)).href)
  if (escena.desde in BASES && !preparadas.has(escena.desde)) {
    await BASES[escena.desde]()
    preparadas.add(escena.desde)
  }
  const inicio = Date.now()
  process.stdout.write(`${escena.id}  ${escena.titulo} … `)
  await grabarEscena(escena)
  console.log(`${Math.round((Date.now() - inicio) / 1000)} s`)
}

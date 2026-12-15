// Uso: npm run dev (sin variables de entorno, en modo demostración) y, en otra
// terminal, node scripts/revisar-pantallas.cjs. Necesita Playwright.
// Recorre las pantallas y avisa de textos recortados, fuera de pantalla o pisados.
const { chromium } = require('playwright')
const U = process.env.APP_URL || 'http://localhost:5173'
const dir = require('os').tmpdir() + '/cuentas-familia-capturas/'
require('fs').mkdirSync(dir, { recursive: true })

function revisar() {
  const problemas = []
  const vw = window.innerWidth
  if (document.documentElement.scrollWidth > vw + 1) problemas.push(`la página se desborda a lo ancho (${document.documentElement.scrollWidth} > ${vw})`)
  const visible = (el) => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }
  const fijo = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return e } return null }
  const cajas = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const txt = n.textContent.trim()
    if (!txt) continue
    const el = n.parentElement
    if (!el || !visible(el) || el.closest('.sr-only, option, script, style')) continue
    let oculto = false
    for (let e = el; e && e !== document.body; e = e.parentElement) if (!visible(e)) { oculto = true; break }
    if (oculto) continue
    // lo que está en una fila que se desliza con el dedo no cuenta
    let desliza = false
    for (let e = el; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll') { desliza = true; break } }
    if (desliza) continue
    const r = document.createRange(); r.selectNodeContents(n)
    for (const c of r.getClientRects()) {
      if (c.width < 2 || c.height < 2) continue
      cajas.push({ txt: txt.slice(0, 40), el, x1: c.left, y1: c.top, x2: c.right, y2: c.bottom, fijo: fijo(el) })
      if (c.right > vw + 1 || c.left < -1) problemas.push(`fuera de pantalla: "${txt.slice(0, 40)}"`)
    }
    // recortado con puntos suspensivos o por un contenedor que esconde lo que sobra
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e)
      if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) {
        problemas.push(`recortado: "${txt.slice(0, 40)}" (${e.clientWidth} de ${e.scrollWidth} px)`); break
      }
      if (s.display !== 'inline') { if (s.overflowX === 'visible') break }
    }
  }
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
    const a = cajas[i], b = cajas[j]
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
    if (a.fijo !== b.fijo) continue // lo fijo (encabezado, barra) pasa por encima del resto a propósito
    const dx = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1), dy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)
    if (dx > 2 && dy > 3) problemas.push(`se pisan: "${a.txt}" y "${b.txt}"`)
  }
  return [...new Set(problemas)]
}

;(async () => {
  const b = await chromium.launch()
  let total = 0
  for (const [nombre, vp] of [['cel', { width: 390, height: 844 }], ['chico', { width: 320, height: 640 }], ['pc', { width: 1280, height: 850 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: nombre === 'cel' ? 2 : 1, locale: 'es-AR' })
    const p = await ctx.newPage()
    const errores = []
    p.on('pageerror', (e) => errores.push(e.message))
    const paso = async (n, foto = true) => {
      await p.waitForTimeout(500)
      const pr = await p.evaluate(revisar)
      if (pr.length) { total += pr.length; console.log(`\n[${nombre}] ${n}`); pr.slice(0, 12).forEach((x) => console.log('  ·', x)) }
      if (foto && nombre !== 'chico') await p.screenshot({ path: `${dir}${nombre}_${n}.png`, fullPage: true })
    }
    const rutas = { inicio: '/', movimientos: '/movimientos', cuentas: '/cuentas', vencimientos: '/vencimientos', ajustes: '/ajustes', cheques: '/cheques', categorias: '/categorias', sueldos: '/sueldos', casa: '/area/casa', estudio: '/area/estudio', camiones: '/area/camiones', guia: '/primeros-pasos', nuevo: '/nuevo' }
    for (const [n, r] of Object.entries(rutas)) { await p.goto(U + r); await paso(n) }
    const clic = (loc) => loc.locator('visible=true').first().click()
    await p.goto(U + '/nuevo'); await p.waitForTimeout(300)
    await p.getByPlaceholder('0').first().fill('300000')
    await clic(p.getByRole('button', { name: 'Supermercado', exact: true })); await clic(p.getByRole('button', { name: 'Visa Galicia', exact: true }))
    await clic(p.getByRole('button', { name: '3', exact: true })); await clic(p.getByRole('button', { name: /Más opciones/ }))
    await clic(p.getByRole('switch', { name: /varias áreas/i })); await paso('nuevo_completo')
    await p.goto(U + '/nuevo?cheque=1&tipo=ingreso&area=estudio'); await paso('nuevo_cheque')
    await p.goto(U + '/movimientos'); await p.waitForTimeout(300)
    if (nombre !== 'pc') { await clic(p.getByRole('button', { name: /Más filtros/ })); await paso('movimientos_filtros') }
    await p.goto(U + '/cuentas'); await p.waitForTimeout(300)
    await clic(p.locator('a[href^="/cuenta/"]', { hasText: 'Visa' })); await paso('tarjeta')
    await clic(p.getByRole('button', { name: 'Pagar' })); await paso('tarjeta_pagar', false)
    await p.goto(U + '/cuentas'); await p.waitForTimeout(300); await clic(p.locator('a[href^="/cuenta/"]', { hasText: 'Galicia' })); await paso('banco')
    await p.goto(U + '/cuentas'); await p.waitForTimeout(300); await clic(p.getByRole('button', { name: /Agregar/ })); await paso('cuenta_nueva', false)
    await p.goto(U + '/vencimientos'); await p.waitForTimeout(300); await clic(p.getByRole('button', { name: /Nuevo/ })); await paso('vencimiento_nuevo', false)
    await p.goto(U + '/cheques'); await p.waitForTimeout(300); await clic(p.getByRole('button', { name: /Repuestos|Cheque propio/ })); await paso('cheque_acciones', false)
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cuentas-familia-demo-vacia', '1') })
    await p.goto(U + '/'); await paso('vacio_inicio'); await p.goto(U + '/primeros-pasos'); await paso('vacio_guia'); await p.goto(U + '/cuentas'); await paso('vacio_cuentas'); await p.goto(U + '/nuevo'); await paso('vacio_nuevo')
    if (errores.length) { total += errores.length; console.log(`\n[${nombre}] ERRORES`, [...new Set(errores)].join(' | ')) }
    await ctx.close()
  }
  console.log(total ? `\n${total} problemas` : '\nSIN PROBLEMAS')
  await b.close()
})().catch((e) => { console.error('FALLO', e.message.slice(0, 500)); process.exit(1) })

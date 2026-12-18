// Capa del tutorial: se inyecta en cada página (addInitScript). Dibuja el
// foco (un recuadro amarillo que late alrededor de lo que se señala), el
// cartel con el mensaje y un círculo donde "toca el dedo". La pantalla no
// se oscurece: se ve entera, para no perder de vista dónde se está. No
// recibe toques: todo pasa a la app de abajo.
(() => {
  if (window.__tuto) return
  const Z = 2147483000
  const css = `
    #tuto-raiz { position: fixed; inset: 0; z-index: ${Z}; pointer-events: none; font-family: 'IBM Plex Sans', system-ui, sans-serif; }
    #tuto-raiz .tuto-velo { position: fixed; background: rgba(0,0,0,.6); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
      opacity: 0; transition: opacity .35s ease, top .4s ease, left .4s ease, width .4s ease, height .4s ease; }
    #tuto-raiz .tuto-aro { position: fixed; border-radius: 14px; border: 4px solid #f5b800; opacity: 0;
      background: rgba(255,213,74,.10); box-shadow: 0 0 0 0 rgba(245,184,0,.7); transition: opacity .3s ease, top .4s ease, left .4s ease, width .4s ease, height .4s ease; }
    #tuto-raiz.con-foco .tuto-aro { opacity: 1; animation: tuto-late 1.6s ease-out infinite; }
    @keyframes tuto-late { 0% { box-shadow: 0 0 0 0 rgba(245,184,0,.8); } 70% { box-shadow: 0 0 0 16px rgba(245,184,0,0); } 100% { box-shadow: 0 0 0 0 rgba(245,184,0,0); } }
    #tuto-raiz .tuto-cartel { position: fixed; left: 14px; right: 14px; padding: 14px 18px; border-radius: 16px;
      background: #fffdf7; color: #1f1d1a; font-size: 21px; line-height: 1.32; font-weight: 600;
      box-shadow: 0 8px 28px rgba(0,0,0,.30), 0 0 0 1px rgba(0,0,0,.08); border-left: 7px solid #f5b800; opacity: 0; transform: translateY(8px);
      transition: opacity .3s ease, transform .3s ease; }
    #tuto-raiz .tuto-cartel.visible { opacity: 1; transform: none; }
    #tuto-raiz .tuto-cartel.centro { top: 50%; transform: translateY(-50%); font-size: 23px; text-align: center; border-left: 0; border-top: 7px solid #f5b800; }
    #tuto-raiz .tuto-dedo { position: fixed; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
      background: rgba(255,213,74,.55); border: 3px solid #fff; box-shadow: 0 2px 10px rgba(0,0,0,.4);
      animation: tuto-toque .7s ease-out forwards; }
    @keyframes tuto-toque { 0% { transform: scale(1.5); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 100% { transform: scale(.7); opacity: 0; } }
  `
  let raiz, velos, aro, cartel

  function instalar() {
    if (document.getElementById('tuto-raiz')) return
    const estilo = document.createElement('style')
    estilo.textContent = css
    document.head.appendChild(estilo)
    raiz = document.createElement('div')
    raiz.id = 'tuto-raiz'
    velos = [0, 1, 2, 3].map(() => {
      const v = document.createElement('div')
      v.className = 'tuto-velo'
      raiz.appendChild(v)
      return v
    })
    aro = document.createElement('div')
    aro.className = 'tuto-aro'
    raiz.appendChild(aro)
    cartel = document.createElement('div')
    cartel.className = 'tuto-cartel'
    raiz.appendChild(cartel)
    document.body.appendChild(raiz)
  }

  const px = (n) => `${Math.round(n)}px`
  function caja(el, x, y, w, h) {
    el.style.left = px(x); el.style.top = px(y); el.style.width = px(Math.max(0, w)); el.style.height = px(Math.max(0, h))
  }

  function foco(c, texto, margen = 6) {
    instalar()
    const W = window.innerWidth
    const H = window.innerHeight
    const x = Math.max(2, c.x - margen)
    const y = Math.max(2, c.y - margen)
    const w = Math.min(W - 4, c.width + margen * 2)
    const h = Math.min(H - 4, c.height + margen * 2)
    caja(velos[0], 0, 0, W, y)
    caja(velos[1], 0, y + h, W, H - y - h)
    caja(velos[2], 0, y, x, h)
    caja(velos[3], x + w, y, W - x - w, h)
    caja(aro, x, y, w, h)
    raiz.classList.remove('con-cartel')
    raiz.classList.add('con-foco')
    ponerCartel(texto, { arriba: y + h / 2 > H / 2, espacioArriba: y, espacioAbajo: H - y - h })
  }

  function ponerCartel(texto, { arriba, centro = false }) {
    cartel.className = 'tuto-cartel'
    cartel.style.top = ''
    cartel.style.bottom = ''
    if (!texto) return
    cartel.textContent = texto
    if (centro) cartel.classList.add('centro')
    else if (arriba) cartel.style.top = '16px'
    else cartel.style.bottom = '18px'
    requestAnimationFrame(() => cartel.classList.add('visible'))
  }

  function mostrarCartel(texto) {
    instalar()
    const W = window.innerWidth
    const H = window.innerHeight
    caja(velos[0], 0, 0, W, H)
    for (const v of velos.slice(1)) caja(v, 0, 0, 0, 0)
    raiz.classList.remove('con-foco')
    raiz.classList.add('con-cartel')
    ponerCartel(texto, { centro: true })
  }

  function toque(x, y) {
    instalar()
    const d = document.createElement('div')
    d.className = 'tuto-dedo'
    d.style.left = px(x)
    d.style.top = px(y)
    raiz.appendChild(d)
    setTimeout(() => d.remove(), 900)
  }

  function limpiar() {
    if (!raiz) return
    raiz.classList.remove('con-foco', 'con-cartel')
    cartel.classList.remove('visible')
  }

  // Lo que solo existe en la demostración no va en el video: en la app de
  // la familia esos lugares no están (o dicen otra cosa).
  const SOLO_DEMO = ['Modo demostración: los datos son de ejemplo', 'En la demostración no hay avisos.']
  function ocultarDemo() {
    for (const el of document.querySelectorAll('p, div')) {
      if (el.children.length > 3) continue
      const texto = el.textContent ?? ''
      if (SOLO_DEMO.some((s) => texto.startsWith(s))) el.style.display = 'none'
    }
  }
  new MutationObserver(ocultarDemo).observe(document, { childList: true, subtree: true })

  window.__tuto = { instalar, foco, cartel: mostrarCartel, toque, limpiar }
})()

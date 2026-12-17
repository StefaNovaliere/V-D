# Video tutorial

Un video sin sonido, vertical, que muestra toda la app en un iPhone, desde
dejarla en la pantalla de inicio hasta la última función. Se graba solo, con
Playwright, sobre el modo demostración (sin Supabase): no aparece ningún dato real.

- `INVENTARIO.md` — cada función de la app y en qué escena se ve.
- `escenas/` — una escena por archivo (`NN…mjs`); el número es la parte.
  Cada una arranca del estado en que terminó la anterior (`desde`).
- `laminas/laminas.html` — dibujos genéricos para lo que no se puede grabar
  (el menú Compartir de Safari, el permiso de avisos del iPhone, el alta de la cuenta).
- `lib/tutorial.mjs` — grabar una escena y las acciones (mostrar, tocar, escribir…).
- `lib/capa.js` — la capa que se dibuja encima de la app: el foco con el resto
  oscurecido, el cartel con el texto y el dedo. No toca el código de la app.
- `grabar.mjs` — graba las escenas. `armar.mjs` — arma el video final.

## Cómo se regenera

```sh
npm install
npx vite --port 5180 --strictPort --host 127.0.0.1   # sin .env: modo demostración
node tutorial/grabar.mjs            # todas las escenas (≈ 1 hora)
node tutorial/grabar.mjs 08 09      # solo algunas (necesitan el estado de la anterior)
TUTORIAL_RAPIDO=1 node tutorial/grabar.mjs   # prueba rápida, sin video
node tutorial/armar.mjs             # portada, placas, video completo y por parte
```

Necesita Chromium para Playwright y `ffmpeg`. Todas las escenas pasan el
30/12/2026 a las 10 de la mañana (reloj fijo), así las fechas se ven igual
cada vez que se regenera.

Sale en `tutorial/salida/` (no se sube al repo): `tutorial-completo.mp4` con
capítulos, `partes/` con un video por parte y `CAPITULOS.md` con los tiempos.

`node tutorial/explorar.mjs base-ejemplo <carpeta> /ruta …` saca capturas de
página entera, para escribir escenas nuevas.

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // El registro lo hace la app (src/lib/actualizacion.js), para buscar
      // versiones nuevas cada vez que se abre y recargar sola.
      injectRegister: false,
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png', 'sw-push.js'],
      workbox: {
        // Los avisos al celular (public/sw-push.js) se suman al service worker.
        importScripts: ['sw-push.js'],
        navigateFallbackDenylist: [/^\/api\//],
        // La versión nueva se activa apenas se descarga (sin esto queda
        // "esperando" hasta que se cierren todas las pestañas, cosa que en
        // una app instalada casi nunca pasa) y se borra la caché de la vieja.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Las fuentes van dentro de la app (@fontsource): se guardan las del
        // alfabeto latino, así la app instalada se ve igual sin señal.
        globPatterns: ['**/*.{js,css,html}', 'assets/*-latin-{400,600}-normal-*.woff2', 'assets/*-latin-ext-{400,600}-normal-*.woff2'],
      },
      manifest: {
        name: 'Cuentas de la familia',
        short_name: 'Cuentas',
        description: 'La plata de la casa, el estudio y los camiones en un solo lugar',
        lang: 'es-AR',
        theme_color: '#efebe4',
        background_color: '#efebe4',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Separado del anterior: Android recorta el maskable en círculo y
          // necesita margen.
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    // Lo mismo que hace vercel.json en producción.
    proxy: {
      '/api/ipc': {
        target: 'https://apis.datos.gob.ar',
        changeOrigin: true,
        rewrite: () => '/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&format=json&limit=60&sort=desc',
      },
    },
  },
})

import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
// GitHub Pages serveix a /<repositori>/. El flux de desplegament passa BASE; en local és l'arrel.
const base = process.env.BASE ?? '/';

/** Pantalles d'arrencada d'iOS: mides en punts i densitat dels iPhone actuals */
const IPHONES: [number, number, number][] = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
const arrencada = (): Plugin => ({
  name: 'arrencada',
  transformIndexHtml: (html) => html.replace('<!--ARRENCADA-->', IPHONES.map(([w, h, d]) => `<link rel="apple-touch-startup-image" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)" href="${base}arrencada/${w * d}x${h * d}.png" />`).join('\n    ')),
});

/** El relleu dels camps amb forats situats va amb l'app. El dels altres es desa la primera vegada que s'obre el camp */

/** El motor de MediaPipe surt del paquet instal·lat, sense copiar-lo al repositori */
const mediapipe = (): Plugin => ({
  name: 'mediapipe',
  configureServer: (s) => { s.middlewares.use((q, r, n) => { const m = q.url?.match(/models\/pose-1\/(vision_wasm_internal\.(?:js|wasm))/); if (!m) return n(); r.setHeader('content-type', m[1]!.endsWith('js') ? 'text/javascript' : 'application/wasm'); r.end(readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${m[1]}`)); }); },
  generateBundle() { for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) this.emitFile({ type: 'asset', fileName: `models/pose-1/${f}`, source: readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${f}`) }); },
});

/** Només en construir: el servidor de desenvolupament necessita scripts en línia. */
const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://geoserveis.icgc.cat", "media-src 'self' blob:", `connect-src 'self' https://geoserveis.icgc.cat https://api.open-meteo.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com${process.env.PROVES === '1' ? ' http://127.0.0.1:9099 http://127.0.0.1:8085' : ''}`, "worker-src 'self' blob:", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
const seguretat = (): Plugin => ({
  name: 'seguretat', apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta charset`),
});

export default defineConfig({
  base,
  define: { __VERSIO__: JSON.stringify(version), __PROVES__: JSON.stringify(process.env.PROVES === '1') },
  worker: { format: 'es' },
  // El marcador de camps és una pàgina a part, per a ordinador. No va amb l'app del telèfon
  build: { target: 'safari16.4', chunkSizeWarningLimit: 1300, rolldownOptions: { input: { index: 'index.html', marcador: 'marcador.html' } } },
  plugins: [
    react(),
    arrencada(),
    seguretat(),
    mediapipe(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icona.svg', 'apple-touch-icon.png', 'icona-192.png'],
      manifest: {
        id: base, name: "Riu's Golf", short_name: "Riu's Golf", description: 'Tarjeta, campos y estadísticas de golf y pitch and putt de Cataluña.',
        lang: 'es', dir: 'ltr', start_url: base, scope: base, display: 'standalone', orientation: 'portrait',
        background_color: '#0b3d25', theme_color: '#f1f3ef', categories: ['sports'],
        icons: [
          { src: 'icona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icona-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icona-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globIgnores: ['models/**', '**/marcador*', '**/viuMotor*', '**/vision_bundle*', '**/nuvol*', '**/tslib*', '**/cinema*'],
        globPatterns: ['**/*.{js,mjs,css,html,svg,webmanifest}', 'cataleg.json', 'limits.json', 'mapa/llocs.json', 'mapa/{7,8}/**/*.webp', 'icona-*.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/\/marcador\.html/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [{
          // Model del cos: es baixa un sol cop, quan es fa servir l'anàlisi
          urlPattern: /\/models\/pose-1\/[^/]+$/,
          handler: 'CacheFirst',
          options: { cacheName: 'model-cos', expiration: { maxEntries: 6 }, cacheableResponse: { statuses: [200] } },
        }, {
          urlPattern: /\/(relleu|contorns|arbres)\/[^/]+$/,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'dades-camps', expiration: { maxEntries: 120, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }, {
          // Golfista: la carpeta porta la versió, i el contingut d'una versió no canvia mai
          urlPattern: /\/avatar\/v\d+\/[^/]+$/,
          handler: 'CacheFirst',
          options: { cacheName: 'golfista', expiration: { maxEntries: 60, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }, {
          // Codi que no tothom fa servir (partides compartides, anàlisi del swing, vídeo): es desa quan es demana per primer cop
          urlPattern: /\/assets\/[^/]+\.js$/,
          handler: 'CacheFirst',
          options: { cacheName: 'codi-extra', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 86400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }, {
          urlPattern: /\/(portades|fotos)\/[^/]+\.webp$/,
          handler: 'CacheFirst',
          options: { cacheName: 'fotos-1', expiration: { maxEntries: 160, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }, {
          // Mapa general propi: els mosaics no canvien mai de contingut dins d'una mateixa versió
          urlPattern: /\/mapa\/(\d+\/\d+\/\d+|camps\/[\w-]+)\.webp$/,
          handler: 'CacheFirst',
          options: { cacheName: 'mapa-general-1', expiration: { maxEntries: 600, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }, {
          // Només els mosaics que l'usuari ja ha vist. Cap descàrrega en massa.
          urlPattern: /^https:\/\/geoserveis\.icgc\.cat\/(servei\/catalunya\/(mapa-base\/wmts|mapa-base2\/vt|contextmaps-terreny-5m-rgb)|vector-tiles\/simbologia\/glyphs)\/.*\.(png|pbf)$/,
          handler: 'CacheFirst',
          options: { cacheName: 'mapes-icgc', expiration: { maxEntries: 1200, maxAgeSeconds: 90 * 86400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
        }],
      },
    }),
  ],
});

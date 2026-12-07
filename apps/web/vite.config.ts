import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Configurazione Vite. Il brand (nome, colori) e' letto dalle variabili
 * d'ambiente cosi' non e' hardcoded nelle stringhe.
 */
const APP_NAME = process.env.APP_NAME ?? 'Glicemate';
const APP_MIN_AGE = process.env.APP_MIN_AGE ?? '16';
const webPackage = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version?: string };
const APP_VERSION = process.env.APP_VERSION ?? webPackage.version ?? '0.1.0';
const GIT_COMMIT = process.env.GIT_COMMIT ?? 'dev';

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      // Service worker custom: oltre al precaching gestisce gli eventi push.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // Nessun asset esterno: tutte le risorse sono servite dall'app.
      includeAssets: ['logo.svg', 'icons/icon.svg', 'icons/icon-maskable.svg'],
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description:
          'Monitoraggio glicemico personale: glicemie, insulina, carboidrati e dispositivi.',
        lang: 'it',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#fbfaf7',
        theme_color: '#2b52e8',
        icons: [
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  define: {
    // Espone il brand al client senza hardcodarlo nelle stringhe.
    'import.meta.env.VITE_APP_NAME': JSON.stringify(APP_NAME),
    'import.meta.env.VITE_APP_MIN_AGE': JSON.stringify(APP_MIN_AGE),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(APP_VERSION),
    'import.meta.env.VITE_GIT_COMMIT': JSON.stringify(GIT_COMMIT),
  },
  server: {
    port: Number(process.env.WEB_DEV_PORT ?? 5173),
    watch: {
      // Ignora i file temporanei creati dagli editor (su Windows il watcher
      // può fallire con EBUSY se prova ad aprire una directory temporanea).
      ignored: ['**/*.tmpdir/**', '**/*.tmp', '**/.git/**'],
    },
    proxy: {
      '/api': {
        target: process.env.API_BASE_URL ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});

/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

const API_PROXY = process.env.API_PROXY ?? 'https://lian-music-app-free.pages.dev';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Neue Versionen werden erst nach Bestätigung aktiviert (Hinweis in der App)
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['logo.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Tonfluss – Musik & Radio',
        short_name: 'Tonfluss',
        description: 'Songs über YouTube, zehntausende Radiosender und deine eigenen Audiodateien – kostenlos, ohne Konto.',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0e0b16',
        theme_color: '#0e0b16',
        categories: ['music', 'entertainment'],
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [
          { name: 'Suche', url: '/search', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
          { name: 'Bibliothek', url: '/library', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // App-Shell offline verfügbar
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Eigener YouTube-Zwischenserver: zuerst Netz, offline zuletzt gesehene Listen (nur Metadaten, nie Video/Ton)
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/api/youtube',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'youtube-api',
              networkTimeoutSeconds: 8,
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Cover-Bilder (YouTube-Vorschaubilder, Senderlogos): aus dem Cache, im Hintergrund aktualisieren
            urlPattern: ({ url, request, sameOrigin }) => request.destination === 'image' && !sameOrigin && url.protocol === 'https:',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'cover-images',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Audio-Streams und YouTube-Videos werden bewusst NICHT gecacht (groß, Lizenz, YouTube-Richtlinien)
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    // /api/* im Dev-Server: standardmässig an die Live-App (echte YouTube-Daten ohne eigenen Schlüssel).
    // Mit eigener lokaler Function: API_PROXY=http://localhost:8788 npm run dev (dazu npm run dev:api).
    proxy: { '/api': { target: API_PROXY, changeOrigin: true, secure: true } },
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Alle Laufzeit-Abhängigkeiten beim Start vorbündeln. Sonst bündelt Vite neu entdeckte Pakete im
  // laufenden Dev-Server nach, und offene Tabs mischen alte/neue React-Chunks ("Invalid hook call").
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      'react/jsx-dev-runtime',
      'react-router-dom',
      'zustand',
      'zustand/middleware',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      // wird per dynamic import() geladen – sonst entdeckt Vite es erst beim ersten Import
      'music-metadata',
      'workbox-window',
    ],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});

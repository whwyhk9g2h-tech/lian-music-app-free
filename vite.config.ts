/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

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
        name: 'Tonfluss – freie Musik',
        short_name: 'Tonfluss',
        description: 'Creative-Commons-Musik von Jamendo und deine eigenen Audiodateien – kostenlos, ohne Konto.',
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
        // App-Shell + Demo-Tracks offline verfügbar
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'demo/*.wav'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // API: zuerst Netz, offline zuletzt gesehene Antworten
            urlPattern: ({ url }) => url.hostname === 'api.jamendo.com',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'jamendo-api',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Audius-API (ohne den Stream-Endpunkt!): zuerst Netz, offline zuletzt gesehene Antworten
            urlPattern: ({ url }) => url.hostname === 'api.audius.co' && !url.pathname.endsWith('/stream'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'audius-api',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Cover-Bilder externer Quellen (Jamendo, Audius-Content-Server): aus dem Cache, im Hintergrund aktualisieren
            urlPattern: ({ url, request, sameOrigin }) => request.destination === 'image' && !sameOrigin && url.protocol === 'https:',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'cover-images',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Audio-Streams werden bewusst NICHT gecacht (groß, Range-Requests, Lizenz/Fair Use)
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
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
    include: ['src/**/*.test.ts'],
  },
});

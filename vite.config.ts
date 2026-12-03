import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  build: {
    // Dedicated `innovations-data` chunk holds 214 trilingual (EN/NL/FR) product descriptions (~690 kB raw / ~237 kB gzip).
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        // Split large, rarely changing data and vendor libraries into separate chunks so browsers
        // can cache them independently from app code updates and parse the initial screen faster.
        manualChunks(id) {
          if (id.includes('innovations.json')) return 'innovations-data';
          if (id.includes('node_modules/motion')) return 'motion';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Architect@Work — Frankfurt 2026',
        short_name: 'Architect@Work',
        description: 'Explore curated product innovations and stand routes at Architect@Work Frankfurt 2026.',
        theme_color: '#0A0A0C',
        background_color: '#0A0A0C',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'icons/apple-touch-icon.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/exhibitorgate\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'aaw-exhibitor-images',
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 14, // 14 days
              },
              // Include status 0 because cross-origin exhibitor images without CORS headers return
              // opaque responses; without 0, Workbox would skip caching them for offline use.
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});

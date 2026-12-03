import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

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
  ],
});

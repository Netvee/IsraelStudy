import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' keeps all asset paths relative, so the build works from any sub-folder
// (e.g. GitHub Pages) as well as from the domain root.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // React + Leaflet + the 150-place dataset make one ~480 kB (≈145 kB gzip) bundle – fine for this app.
  build: { chunkSizeWarningLimit: 700 },
});

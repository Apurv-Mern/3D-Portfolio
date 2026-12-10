import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works on any static host or sub-path (GitHub Pages, Netlify, Vercel)
  build: { chunkSizeWarningLimit: 900 },
});

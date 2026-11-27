// Astro, static output: every page is prerendered HTML per language (production-build-plan.md).
// Interactive parts (terrain figures, lesson player, search) are plain TypeScript modules that
// hydrate the prerendered markup. three.js is imported dynamically and gets its own chunk.
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  server: { port: 4321 },
  vite: {
    build: { target: 'es2022', sourcemap: true },
  },
});

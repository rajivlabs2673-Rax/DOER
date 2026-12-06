import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// One HTML file per page (/, /privacy/, /support/), each pre-rendered by scripts/prerender.mjs.
// GitHub Pages serves the repo's docs/ folder at https://rajivlabs2673-rax.github.io/DOER/,
// so the site is built into ../docs with /DOER/ in front of every address.
const pages = JSON.parse(readFileSync(resolve(import.meta.dirname, 'pages.json'), 'utf8'));

export default defineConfig({
  base: '/DOER/',
  plugins: [react()],
  build: {
    outDir: '../docs',
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(import.meta.dirname, p === 'index' ? 'index.html' : p + '/index.html')])),
    },
  },
});

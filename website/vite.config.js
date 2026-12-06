import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// One HTML file per page (/, /privacy/, /support/), each pre-rendered by scripts/prerender.mjs.
//
// Two places host the site:
// - GitHub Pages serves the repo's docs/ folder at https://rajivlabs2673-rax.github.io/DOER/,
//   so by default the site is built into ../docs with /DOER/ in front of every address.
// - Vercel (it sets VERCEL=1 while building) serves it at the root of its own domain,
//   so there it's built into dist/ with no prefix.
const vercel = Boolean(process.env.VERCEL);
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
// The site's full address, for canonical links and share previews (import.meta.env.VITE_SITE_URL).
process.env.VITE_SITE_URL = vercel
  ? (vercelHost ? `https://${vercelHost}` : '')
  : 'https://rajivlabs2673-rax.github.io/DOER';

const pages = JSON.parse(readFileSync(resolve(import.meta.dirname, 'pages.json'), 'utf8'));

export default defineConfig({
  base: vercel ? '/' : '/DOER/',
  plugins: [react()],
  build: {
    outDir: vercel ? 'dist' : '../docs',
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(import.meta.dirname, p === 'index' ? 'index.html' : p + '/index.html')])),
    },
  },
});

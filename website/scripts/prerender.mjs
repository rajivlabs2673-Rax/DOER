// Fills each built page with its rendered HTML, so pages load instantly,
// read well without JavaScript, and show up properly in search results.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Same choice as vite.config.js: dist/ on Vercel, the repo's docs/ folder for GitHub Pages.
const out = process.env.VERCEL ? join(root, 'dist') : join(root, '..', 'docs');
const { render } = await import(join(root, '.ssr', 'ssr.js'));

const names = JSON.parse(readFileSync(join(root, 'pages.json'), 'utf8'));
for (const name of names) {
  const file = join(out, name === 'index' ? 'index.html' : name + '/index.html');
  const { html, head } = render(name);
  const page = readFileSync(file, 'utf8').replace('<!--head-->', head).replace('<!--app-->', html);
  writeFileSync(file, page);
  console.log('prerendered', name);
}
rmSync(join(root, '.ssr'), { recursive: true, force: true });

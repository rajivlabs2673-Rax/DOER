import { renderToString } from 'react-dom/server';
import { MotionConfig } from 'motion/react';
import { site } from './config';
import { pages } from './pages';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Renders one page to HTML for scripts/prerender.mjs. */
export function render(name) {
  const { Component, meta } = pages[name];
  const html = renderToString(<MotionConfig reducedMotion="user"><Component /></MotionConfig>);
  const title = name === 'index' ? meta.title : meta.title + ' · DOER';
  const url = site.url + (name === 'index' ? '/' : `/${name}/`);
  const head = `<title>${esc(title)}</title>
  <meta name="description" content="${esc(meta.description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(meta.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${site.url}/img/icon.png">`;
  return { html, head };
}

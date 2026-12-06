import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { pages } from './pages';
import '@fontsource-variable/inter';
import './styles.css';

const root = document.getElementById('root');
const { Component } = pages[root.dataset.page] ?? pages.index;
const app = (
  <StrictMode>
    <MotionConfig reducedMotion="user"><Component /></MotionConfig>
  </StrictMode>
);
// Built pages arrive already rendered (scripts/prerender.mjs); in `npm run dev` they start empty.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);

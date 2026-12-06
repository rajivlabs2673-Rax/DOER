import { useEffect, useState } from 'react';
import { motion, useInView } from 'motion/react';

const ease = [0.22, 1, 0.36, 1];

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({ children, delay = 0, y = 24, className, as = 'div', ...rest }) {
  const M = motion[as];
  return (
    <M className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }} transition={{ duration: 0.7, ease, delay }} {...rest}>
      {children}
    </M>
  );
}

/** Seconds since the element first scrolled into view (0 before that, and on the server). */
export function useSecondsInView(ref, max = 3600) {
  const seen = useInView(ref, { once: true, margin: '0px 0px -15% 0px' });
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const start = Date.now();
    const id = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      setT(s);
      if (s > max) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [seen, max]);
  return t;
}

/** "4:59:59"-style countdown text, the way the app shows it. */
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.min(9, Math.floor(total / 3600));
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

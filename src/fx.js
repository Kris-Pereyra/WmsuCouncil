import { createElement, useEffect, useRef, useState } from 'react';

// Small interaction helpers for the public pages. Everything degrades gracefully:
// with reduced motion (or no IntersectionObserver) content simply shows up, with no animation.

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Fade/slide elements in once they scroll into view.
 * Mark elements with  data-reveal  (optionally  style={{'--d': '120ms'}}  for a stagger).
 * The hidden state is only applied after this hook runs (html.js-reveal), so nothing stays invisible without JS.
 */
export function useReveal(rootRef, deps = []) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const items = [...root.querySelectorAll('[data-reveal]')];
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'));
      return undefined;
    }
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach((el) => io.observe(el));
    return () => { io.disconnect(); document.documentElement.classList.remove('js-reveal'); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Glass "spotlight": elements with data-spot get --mx/--my so a soft light follows the pointer. */
export function useSpotlight(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return undefined;
    let raf = 0;
    const onMove = (e) => {
      const el = e.target.closest?.('[data-spot]');
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    return () => { root.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, [rootRef]);
}

/** True once the page is scrolled a little; also writes --sp (0..1 scroll progress) on <html> for the progress bar. */
export function useScrollState(threshold = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY || 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      document.documentElement.style.setProperty('--sp', String(Math.min(1, y / max)));
      setScrolled(y > threshold);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
      document.documentElement.style.removeProperty('--sp');
    };
  }, [threshold]);
  return scrolled;
}

/** A number that counts up the first time it is visible. Renders  prefix + value + suffix. */
export function Count({ to, prefix = '', suffix = '', duration = 1100, decimals = 0, as = 'span', ...rest }) {
  const ref = useRef(null);
  const [value, setValue] = useState(prefersReducedMotion() ? to : 0);
  const done = useRef(prefersReducedMotion());

  useEffect(() => {
    const el = ref.current;
    if (!el || done.current) { setValue(to); return undefined; }
    if (!('IntersectionObserver' in window)) { setValue(to); return undefined; }
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      done.current = true;
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        setValue(to * eased);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to, duration]);

  const shown = value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return createElement(as, { ref, ...rest }, `${prefix}${shown}${suffix}`);
}

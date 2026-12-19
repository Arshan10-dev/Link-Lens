import { useEffect, useState, useCallback } from 'react';
import { useReducedMotion } from 'framer-motion';

/** true when the OS or the in-app setting asks for reduced motion */
export function useReduced() {
  const os = useReducedMotion();
  const [override, setOverride] = useState(() => document.documentElement.dataset.motion === 'reduce');
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setOverride(el.dataset.motion === 'reduce'));
    obs.observe(el, { attributes: true, attributeFilter: ['data-motion'] });
    return () => obs.disconnect();
  }, []);
  return Boolean(os || override);
}

export function useMotionSetting() {
  const [reduce, set] = useState(() => localStorage.getItem('linklens.motion') === 'reduce');
  const toggle = useCallback((v) => {
    set(v);
    try { localStorage.setItem('linklens.motion', v ? 'reduce' : 'system'); } catch { /* ignore */ }
    if (v) document.documentElement.dataset.motion = 'reduce'; else delete document.documentElement.dataset.motion;
  }, []);
  return [reduce, toggle];
}

export function useTheme() {
  const [theme, set] = useState(() => document.documentElement.dataset.theme || 'dark');
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('linklens.theme', next); } catch { /* ignore */ }
    set(next);
  }, [theme]);
  return [theme, toggle];
}

export function useMediaQuery(query) {
  const [m, set] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = () => set(mq.matches);
    fn();
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, [query]);
  return m;
}

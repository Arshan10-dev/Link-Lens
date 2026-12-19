import { useEffect, useState } from 'react';

/** Resolves a theme CSS variable to a concrete colour for SVG libraries that cannot read var(). */
export const cssColor = (name, alpha) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace(/\s+/g, ' ') || '128 128 128';
  return alpha != null ? `rgb(${v} / ${alpha})` : `rgb(${v})`;
};
export function useThemeKey() {
  const [k, set] = useState(document.documentElement.dataset.theme);
  useEffect(() => {
    const o = new MutationObserver(() => set(document.documentElement.dataset.theme));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => o.disconnect();
  }, []);
  return k;
}

import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Link2, Mail, Globe2, FlaskConical, History, FileText, Settings, ChevronsRight, ChevronsLeft, Ellipsis } from 'lucide-react';
import { useReduced } from '../../hooks/useMotion.js';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/url', label: 'URL Investigation', icon: Link2 },
  { to: '/email', label: 'Email Investigation', icon: Mail },
  { to: '/domain', label: 'Domain Intelligence', icon: Globe2 },
  { to: '/lab', label: 'Phishing Lab', icon: FlaskConical },
  { to: '/history', label: 'Investigation History', icon: History },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function DockLink({ item, expanded, layoutId }) {
  const reduced = useReduced();
  return (
    <NavLink to={item.to} end={item.end} className="group relative flex h-11 items-center rounded-xl text-muted outline-offset-2 transition-colors hover:text-ink aria-[current=page]:text-ink" aria-label={expanded ? undefined : item.label}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-xl bg-accent/18 ring-1 ring-accent/40" transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }} />}
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center"><item.icon className="h-5 w-5" aria-hidden="true" /></span>
          {expanded && <span className="relative whitespace-nowrap pr-4 text-sm font-semibold">{item.label}</span>}
          {!expanded && (
            <span role="tooltip" className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-lg bg-raised px-2.5 py-1.5 text-xs font-semibold text-ink opacity-0 shadow-float transition group-hover:opacity-100 group-focus-visible:opacity-100 md:block">{item.label}</span>
          )}
        </>
      )}
    </NavLink>
  );
}

export default function FloatingDock() {
  const [expanded, setExpanded] = useState(() => localStorage.getItem('linklens.dock') === 'open');
  const [more, setMore] = useState(false);
  const loc = useLocation();
  const moreRef = useRef(null);
  const reduced = useReduced();
  useEffect(() => { setMore(false); }, [loc.pathname]);
  useEffect(() => {
    if (!more) return undefined;
    const k = (e) => e.key === 'Escape' && setMore(false);
    const d = (e) => moreRef.current && !moreRef.current.contains(e.target) && setMore(false);
    document.addEventListener('keydown', k); document.addEventListener('pointerdown', d);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('pointerdown', d); };
  }, [more]);
  const toggle = () => setExpanded((v) => { try { localStorage.setItem('linklens.dock', v ? 'closed' : 'open'); } catch { /* ignore */ } return !v; });

  return (
    <>
      {/* Desktop and tablet: vertical floating dock */}
      <nav aria-label="Primary" className="fixed left-3 top-1/2 z-40 hidden -translate-y-1/2 md:block">
        <motion.div layout={!reduced} transition={{ type: 'spring', stiffness: 400, damping: 34 }} className="panel panel-raised flex flex-col gap-1 p-1.5">
          {NAV.map((n) => <DockLink key={n.to} item={n} expanded={expanded} layoutId="dock-active" />)}
          <button type="button" onClick={toggle} aria-pressed={expanded} aria-label={expanded ? 'Collapse navigation labels' : 'Expand navigation labels'} className="mt-1 flex h-9 items-center justify-center rounded-xl text-muted hover:bg-white/5 hover:text-ink">
            {expanded ? <ChevronsLeft className="h-4 w-4" aria-hidden="true" /> : <ChevronsRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </motion.div>
      </nav>

      {/* Mobile: bottom bar with overflow sheet */}
      <nav aria-label="Primary" className="fixed inset-x-3 bottom-3 z-40 md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div ref={moreRef} className="relative">
          <AnimatePresence>
            {more && (
              <motion.ul id="more-nav" initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, y: 10 }} className="panel panel-raised absolute bottom-full left-0 right-0 mb-2 grid grid-cols-2 gap-1 p-2">
                {NAV.slice(4).map((n) => (
                  <li key={n.to}><NavLink to={n.to} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted aria-[current=page]:bg-accent/18 aria-[current=page]:text-ink"><n.icon className="h-5 w-5" aria-hidden="true" />{n.label.replace('Investigation ', '')}</NavLink></li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
          <ul className="panel panel-raised flex items-center justify-around p-1.5">
            {NAV.slice(0, 4).map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} aria-label={n.label} className="flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-xl text-muted aria-[current=page]:bg-accent/18 aria-[current=page]:text-ink">
                  <n.icon className="h-5 w-5" aria-hidden="true" /><span className="text-[10px] font-semibold">{n.label.replace(' Investigation', '').replace('Domain Intelligence', 'Domain').replace('Phishing ', '')}</span>
                </NavLink>
              </li>
            ))}
            <li>
              <button type="button" aria-label="More navigation" aria-expanded={more} aria-controls={more ? 'more-nav' : undefined} onClick={() => setMore((m) => !m)} className="flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-xl text-muted hover:text-ink">
                <Ellipsis className="h-5 w-5" aria-hidden="true" /><span className="text-[10px] font-semibold">More</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </>
  );
}

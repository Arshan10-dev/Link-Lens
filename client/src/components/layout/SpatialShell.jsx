import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import AmbientBackground from './AmbientBackground.jsx';
import FloatingDock from './FloatingDock.jsx';
import CommandBar from './CommandBar.jsx';
import { useReduced } from '../../hooks/useMotion.js';

export default function SpatialShell() {
  const loc = useLocation();
  const reduced = useReduced();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <AmbientBackground />
      <CommandBar />
      <FloatingDock />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-3 pb-28 pt-24 outline-none md:pb-10 md:pl-20 md:pr-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={loc.pathname} initial={reduced ? false : { opacity: 0, y: 10, scale: 0.995 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? undefined : { opacity: 0, y: -6 }} transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.8 }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </>
  );
}

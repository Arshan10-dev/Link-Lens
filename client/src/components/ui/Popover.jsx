import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useReduced } from '../../hooks/useMotion.js';

/** Accessible disclosure popover: click/touch/keyboard, Escape and outside-press to close, focus returns to trigger. */
export default function Popover({ label, icon: Icon, badge, children, width = 'sm:w-80', trigger }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef(null);
  const btn = useRef(null);
  const reduced = useReduced();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const onDown = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  return (
    <div ref={root} className="sm:relative">
      <button ref={btn} type="button" className={trigger ? undefined : 'icon-btn relative'} aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        {trigger || <Icon className="h-[18px] w-[18px]" aria-hidden="true" />}
        {badge > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white" aria-hidden="true">{badge}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id} role="dialog" aria-label={label}
            initial={reduced ? false : { opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`panel panel-raised fixed inset-x-3 top-[4.75rem] z-50 max-h-[70dvh] overflow-auto p-3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 ${width}`}
          >
            {typeof children === 'function' ? children(() => setOpen(false)) : children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { statusMeta } from '../../lib/risk.js';
import { STAGE_ICON, StatusIcon } from './StageIcons.jsx';

/** Linear, motion-free alternative to the map. Used for reduced motion and small screens. */
export default function StageList({ stages, selectedId, onSelect }) {
  return (
    <ol className="relative space-y-1.5" aria-label="Investigation stages">
      {stages.map((s, i) => {
        const m = statusMeta(s.status);
        const Icon = STAGE_ICON[s.id];
        const sel = s.id === selectedId;
        return (
          <li key={s.id} className="relative">
            {i < stages.length - 1 && <span aria-hidden="true" className="absolute left-[1.55rem] top-12 h-3 w-px" style={{ background: `rgb(var(${m.var}) / 0.5)` }} />}
            <button type="button" data-stage={s.id} onClick={() => onSelect(s.id)} aria-pressed={sel} aria-label={`${s.label}: ${m.label}. ${s.summary || ''}`}
              className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${sel ? 'bg-accent/12 ring-2 ring-cyan' : 'bg-raised/40 hover:bg-raised/70'}`} style={{ borderColor: `rgb(var(${m.var}) / 0.4)` }}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `rgb(var(${m.var}) / 0.15)`, color: `rgb(var(${m.var}))` }}><Icon className="h-4 w-4" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{s.label}</span><span className="block truncate text-xs text-muted">{s.summary}</span></span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold" style={{ color: `rgb(var(${m.var}))` }}><StatusIcon status={s.status} />{m.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

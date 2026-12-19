import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SeverityBadge } from '../ui/primitives.jsx';

const fmt = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 1));

export function FindingItem({ f, defaultOpen = false, active, onSelect }) {
  const [open, setOpen] = useState(defaultOpen);
  const evidence = Object.entries(f.evidence || {});
  return (
    <li className={`panel-quiet ${active ? 'ring-2 ring-cyan' : ''}`}>
      <button type="button" aria-expanded={open} onClick={() => { setOpen((o) => !o); onSelect?.(f); }} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left">
        <SeverityBadge severity={f.severity} />
        <span className="min-w-0 flex-1 text-sm font-semibold">{f.title}</span>
        {f.points > 0 && <span className="shrink-0 text-xs text-muted">+{f.points}</span>}
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-2 px-3.5 pb-3.5 text-sm">
          <p className="text-muted">{f.explanation}</p>
          {evidence.length > 0 && (
            <dl className="mono space-y-1 rounded-xl bg-bg/60 p-2.5">
              {evidence.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="shrink-0 text-muted">{k}:</dt><dd className="min-w-0 whitespace-pre-wrap break-all">{fmt(v)}</dd></div>)}
            </dl>
          )}
        </div>
      )}
    </li>
  );
}

export default function FindingsList({ findings = [], emptyText = 'No findings were recorded.', activeId, ...rest }) {
  if (!findings.length) return <p className="text-sm text-muted">{emptyText}</p>;
  const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  return <ul className="space-y-2">{[...findings].sort((a, b) => order[a.severity] - order[b.severity] || b.points - a.points).map((f, i) => <FindingItem key={`${f.id}-${i}`} f={f} active={activeId === f.id} {...rest} />)}</ul>;
}

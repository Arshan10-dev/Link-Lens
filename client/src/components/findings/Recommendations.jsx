import { ShieldCheck } from 'lucide-react';

const tone = { high: 'text-danger', medium: 'text-warn', low: 'text-cyan' };
export default function Recommendations({ items = [] }) {
  return (
    <ul className="space-y-2">
      {items.map((r) => (
        <li key={r.id} className="flex gap-3 text-sm"><ShieldCheck className={`mt-0.5 h-4 w-4 shrink-0 ${tone[r.priority] || 'text-muted'}`} aria-hidden="true" /><span><span className="sr-only">{r.priority} priority: </span>{r.text}</span></li>
      ))}
    </ul>
  );
}

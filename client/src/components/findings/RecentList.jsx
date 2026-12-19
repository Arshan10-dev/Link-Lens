import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { investigationService } from '../../services/api.js';
import { onRefresh } from '../../lib/events.js';
import { LevelBadge } from '../ui/primitives.jsx';
import { timeAgo, truncate } from '../../lib/format.js';

export default function RecentList({ type, activeId }) {
  const [items, setItems] = useState(null);
  const nav = useNavigate();
  const load = useCallback(() => investigationService.list({ type, limit: 6 }).then((d) => setItems(d.items)).catch(() => setItems([])), [type]);
  useEffect(() => { load(); return onRefresh(load); }, [load]);
  if (!items) return <p className="text-sm text-muted">Loading history…</p>;
  if (!items.length) return <p className="text-sm text-muted">Nothing here yet. Your investigations will appear in this list.</p>;
  return (
    <ul className="space-y-1">
      {items.map((i) => (
        <li key={i.id}><button type="button" onClick={() => nav(`/${i.type}?open=${i.id}`)} aria-current={i.id === activeId ? 'true' : undefined} className={`flex min-h-12 w-full items-center gap-2.5 rounded-xl px-2.5 text-left hover:bg-white/5 ${i.id === activeId ? 'bg-accent/10' : ''}`}>
          <span className="min-w-0 flex-1"><span className="mono block truncate">{truncate(i.target, 40)}</span><span className="text-xs text-muted">{timeAgo(i.createdAt)}</span></span>
          <LevelBadge level={i.level} />
        </button></li>
      ))}
    </ul>
  );
}

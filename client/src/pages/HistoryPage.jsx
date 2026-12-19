import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Link2, Mail, Globe2, Trash2, Search } from 'lucide-react';
import { investigationService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { emitRefresh } from '../lib/events.js';
import { Panel, ErrorState, LevelBadge, LoadingPanel, EmptyState, PageHeader } from '../components/ui/primitives.jsx';
import { timeAgo, truncate } from '../lib/format.js';

const ICON = { url: Link2, email: Mail, domain: Globe2 };
const LIMIT = 15;

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const type = params.get('type') || '';
  const level = params.get('level') || '';
  const review = params.get('review') || '';
  const page = Number(params.get('page') || 1);
  const [text, setText] = useState(q);
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const nav = useNavigate();
  useEffect(() => setText(q), [q]);

  const load = useCallback(() => {
    setErr(null);
    investigationService.list({ q: q || undefined, type: type || undefined, level: level || undefined, reviewStatus: review || undefined, page, limit: LIMIT }).then(setData).catch((e) => setErr(toApiError(e)));
  }, [q, type, level, review, page]);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };
  const remove = async (id) => { try { await investigationService.remove(id); setConfirm(null); emitRefresh(); load(); } catch (e) { setErr(toApiError(e)); } };
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <div>
      <PageHeader title="Investigation history">Every investigation you have run, with its saved evidence.</PageHeader>
      <Panel className="mb-4 p-4">
        <form onSubmit={(e) => { e.preventDefault(); set('q', text.trim()); }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr,1fr,1fr,1fr,auto]" role="search">
          <div><label htmlFor="h-q" className="sr-only">Search</label><input id="h-q" className="w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search domain, URL or subject" /></div>
          <div><label htmlFor="h-t" className="sr-only">Type</label><select id="h-t" className="w-full" value={type} onChange={(e) => set('type', e.target.value)}><option value="">All types</option><option value="url">URL</option><option value="email">Email</option><option value="domain">Domain</option></select></div>
          <div><label htmlFor="h-l" className="sr-only">Risk level</label><select id="h-l" className="w-full" value={level} onChange={(e) => set('level', e.target.value)}><option value="">All risk levels</option><option value="low">Few indicators</option><option value="moderate">Suspicious</option><option value="high">High risk</option><option value="critical">Critical</option></select></div>
          <div><label htmlFor="h-r" className="sr-only">Review status</label><select id="h-r" className="w-full" value={review} onChange={(e) => set('review', e.target.value)}><option value="">Any review status</option><option value="unreviewed">Unreviewed</option><option value="reviewed">Reviewed</option><option value="escalated">Escalated</option><option value="dismissed">Dismissed</option></select></div>
          <button className="btn btn-primary" type="submit"><Search className="h-4 w-4" aria-hidden="true" />Search</button>
        </form>
      </Panel>
      <ErrorState error={err} onRetry={load} className="mb-4" />
      {!data && !err && <LoadingPanel label="Loading history" />}
      {data && data.items.length === 0 && <Panel><EmptyState icon={Search} title={q || type || level || review ? 'No investigations match these filters' : 'No investigations yet'}>{q || type || level || review ? 'Try removing a filter.' : 'Run your first investigation and it will be saved here.'}</EmptyState></Panel>}
      {data && data.items.length > 0 && (
        <Panel className="overflow-hidden">
          <ul className="divide-y hairline">
            {data.items.map((i) => { const I = ICON[i.type]; return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 sm:flex-nowrap">
                <button type="button" onClick={() => nav(`/${i.type}?open=${i.id}`)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 text-left hover:bg-white/5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent"><I className="h-4 w-4" aria-hidden="true" /><span className="sr-only">{i.type}</span></span>
                  <span className="min-w-0 flex-1"><span className="mono block truncate">{truncate(i.target, 70)}</span><span className="text-xs text-muted">{timeAgo(i.createdAt)} · score {i.score} · {i.reviewStatus}</span></span>
                </button>
                <LevelBadge level={i.level} />
                {confirm === i.id ? (
                  <span className="flex items-center gap-1"><button type="button" className="btn btn-danger !min-h-9" onClick={() => remove(i.id)}>Delete</button><button type="button" className="btn btn-ghost !min-h-9" onClick={() => setConfirm(null)}>Cancel</button></span>
                ) : <button type="button" className="icon-btn" aria-label={`Delete investigation ${truncate(i.target, 30)}`} onClick={() => setConfirm(i.id)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
              </li>
            ); })}
          </ul>
          <div className="flex items-center justify-between border-t p-3 text-sm hairline">
            <span className="text-muted">{data.total} total</span>
            <span className="flex items-center gap-2"><button type="button" className="btn btn-ghost !min-h-9" disabled={page <= 1} onClick={() => set('page', String(page - 1))}>Previous</button><span aria-live="polite">Page {page} of {pages}</span><button type="button" className="btn btn-ghost !min-h-9" disabled={page >= pages} onClick={() => set('page', String(page + 1))}>Next</button></span>
          </div>
        </Panel>
      )}
    </div>
  );
}

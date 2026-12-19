import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Link2, Mail, Globe2, FlaskConical, Radar, ArrowUpRight } from 'lucide-react';
import { dashboardService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { onRefresh } from '../lib/events.js';
import { Panel, LevelBadge, LoadingPanel, ErrorState, EmptyState, PageHeader } from '../components/ui/primitives.jsx';
import { timeAgo, truncate } from '../lib/format.js';
import { LEVELS } from '../lib/risk.js';

const RiskDonut = lazy(() => import('../components/charts/RiskDonut.jsx'));
const TrendArea = lazy(() => import('../components/charts/TrendArea.jsx'));
const chartFallback = <div className="h-28 animate-pulse rounded-2xl bg-white/5" aria-hidden="true" />;

function StartPanel() {
  const [v, setV] = useState('');
  const nav = useNavigate();
  return (
    <Panel raised className="p-5 md:p-6">
      <h2 className="text-xl font-bold">Investigate a link</h2>
      <p className="mt-1 text-sm text-muted">Paste the address exactly as you received it. It will not be opened.</p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (v.trim()) nav('/url', { state: { url: v.trim(), autorun: true, nonce: Date.now() } }); }}>
        <label htmlFor="ov-url" className="sr-only">URL to investigate</label>
        <input id="ov-url" value={v} onChange={(e) => setV(e.target.value)} placeholder="https://" className="mono min-w-0 flex-1" autoComplete="off" spellCheck="false" inputMode="url" />
        <button className="btn btn-primary" type="submit"><Radar className="h-4 w-4" aria-hidden="true" />Investigate</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link className="btn btn-ghost" to="/email"><Mail className="h-4 w-4" aria-hidden="true" />Email</Link>
        <Link className="btn btn-ghost" to="/domain"><Globe2 className="h-4 w-4" aria-hidden="true" />Domain</Link>
        <Link className="btn btn-ghost" to="/lab"><FlaskConical className="h-4 w-4" aria-hidden="true" />Lab</Link>
      </div>
    </Panel>
  );
}

export default function OverviewPage() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => { setErr(null); dashboardService.get().then(setData).catch((e) => setErr(toApiError(e))); }, []);
  useEffect(() => { load(); return onRefresh(load); }, [load]);
  const nav = useNavigate();

  if (err) return <ErrorState error={err} onRetry={load} />;
  if (!data) return <LoadingPanel label="Loading your workspace" />;
  const t = data.totals;
  const open = (i) => nav(`/${i.type}?open=${i.id}`);

  if (t.investigations === 0) {
    return (
      <div className="space-y-5">
        <Panel raised>
          <EmptyState icon={Radar} title="Your workspace is empty" action={<Link to="/url" className="btn btn-primary">Investigate your first URL</Link>}>
            Every investigation you run is saved here with its evidence, so you can review it, compare it and export a report.
          </EmptyState>
        </Panel>
        <StartPanel />
      </div>
    );
  }
  return (
    <div>
      <PageHeader title="Overview">What has been investigated, what needs a decision, and where the risk is concentrated.</PageHeader>
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel raised className="p-5 md:p-6 lg:col-span-7">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <Suspense fallback={<div className="h-44 w-44 animate-pulse rounded-full bg-white/5" aria-hidden="true" />}><RiskDonut byLevel={data.byLevel} total={Math.min(t.investigations, data.sampled || t.investigations)} /></Suspense>
            <div className="w-full min-w-0 flex-1">
              <dl className="grid grid-cols-3 gap-3">
                <div><dt className="text-xs text-muted">Investigations</dt><dd className="font-display text-4xl font-bold">{t.investigations}</dd></div>
                <div><dt className="text-xs text-muted">High-risk</dt><dd className="font-display text-4xl font-bold text-danger">{t.highRisk}</dd></div>
                <div><dt className="text-xs text-muted">Need review</dt><dd className="font-display text-4xl font-bold text-warn">{t.needsReview}</dd></div>
              </dl>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {Object.keys(LEVELS).map((k) => <li key={k} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: `rgb(var(${LEVELS[k].var}))` }} aria-hidden="true" />{LEVELS[k].label}<span className="ml-auto font-semibold">{data.byLevel[k]}</span></li>)}
              </ul>
              {data.sampled && <p className="mt-2 text-xs text-muted">Risk figures cover your latest {data.sampled} investigations.</p>}
            </div>
          </div>
          <div className="mt-5"><p className="mb-1 text-xs text-muted">Last 14 days: <span className="text-accent">all investigations</span>, <span className="text-danger">high risk</span></p><Suspense fallback={chartFallback}><TrendArea trend={data.trend} /></Suspense></div>
        </Panel>

        <div className="space-y-4 lg:col-span-5 lg:-mt-2"><StartPanel />
          <Panel className="p-5">
            <h2 className="text-lg font-bold">Needs review</h2>
            {data.alerts.length === 0 ? <p className="mt-2 text-sm text-muted">No unreviewed high-risk findings.</p> : (
              <ul className="mt-2 space-y-1">{data.alerts.map((a) => <li key={a.id}><button type="button" onClick={() => open(a)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-white/5"><LevelBadge level={a.level} /><span className="mono min-w-0 flex-1 truncate">{truncate(a.target, 40)}</span><ArrowUpRight className="h-4 w-4 text-muted" aria-hidden="true" /></button></li>)}</ul>
            )}
          </Panel>
        </div>

        <Panel className="p-5 md:p-6 lg:col-span-5">
          <h2 className="text-lg font-bold">Recent activity</h2>
          <ol className="relative mt-4 space-y-1 before:absolute before:bottom-2 before:left-[0.95rem] before:top-2 before:w-px before:bg-white/10">
            {data.recentActivity.map((i) => {
              const I = { url: Link2, email: Mail, domain: Globe2 }[i.type];
              return (
                <li key={i.id}><button type="button" onClick={() => open(i)} className="relative flex min-h-12 w-full items-center gap-3 rounded-xl py-1.5 pr-2 text-left hover:bg-white/5">
                  <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-white/10" style={{ color: `rgb(var(${LEVELS[i.level].var}))` }}><I className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1"><span className="mono block truncate">{truncate(i.target, 42)}</span><span className="text-xs text-muted">{timeAgo(i.createdAt)} · score {i.score}</span></span>
                </button></li>
              );
            })}
          </ol>
        </Panel>

        <Panel className="p-5 md:p-6 lg:col-span-7 lg:translate-y-2">
          <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Recently investigated domains</h2><Link to="/history" className="text-sm font-semibold text-accent">All history</Link></div>
          {data.recentDomains.length === 0 ? <p className="mt-3 text-sm text-muted">No domains yet.</p> : (
            <ul className="mt-3 divide-y hairline">
              {data.recentDomains.map((d) => (
                <li key={d.host} className="flex items-center gap-3 py-2.5">
                  <span className="mono min-w-0 flex-1 truncate">{d.host}</span>
                  <span className="hidden w-24 sm:block" aria-hidden="true"><span className="block h-1.5 rounded-full bg-white/10"><span className="block h-1.5 rounded-full" style={{ width: `${Math.max(d.maxScore, 4)}%`, background: `rgb(var(${LEVELS[d.level].var}))` }} /></span></span>
                  <LevelBadge level={d.level} /><span className="w-14 text-right text-xs text-muted">×{d.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Download, Printer, Copy, FileText } from 'lucide-react';
import { investigationService, reportService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { Panel, ErrorState, LevelBadge, LoadingPanel, EmptyState, PageHeader, Spinner } from '../components/ui/primitives.jsx';
import { download, timeAgo, truncate } from '../lib/format.js';
import { LEVELS } from '../lib/risk.js';

export default function ReportsPage() {
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState(null);
  const [err, setErr] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    setErr(null);
    Promise.all([reportService.summary(days), investigationService.list({ limit: 10 })]).then(([s, r]) => { setSummary(s); setRecent(r.items); }).catch((e) => setErr(toApiError(e)));
  }, [days]);
  useEffect(() => { load(); }, [load]);

  const show = async (title, fn, filename) => {
    setBusy(true); setErr(null); setCopied(false);
    try { setPreview({ title, filename, md: await fn() }); } catch (e) { setErr(toApiError(e)); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(preview.md); setCopied(true); } catch { setErr({ message: 'Copying was blocked by the browser. Use Download instead.' }); } };

  return (
    <div>
      <PageHeader title="Reports">Export what you found. Reports list the checks that ran and the checks that did not, so readers can judge how much to rely on them.</PageHeader>
      <ErrorState error={err} onRetry={load} className="mb-4" />
      {!summary && !err ? <LoadingPanel label="Loading reports" /> : summary && (
        <div className="grid gap-4 lg:grid-cols-[1fr,1.2fr]">
          <div className="space-y-4">
            <Panel raised className="p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Summary</h2>
                <div><label htmlFor="days" className="sr-only">Period</label><select id="days" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></div></div>
              <dl className="mt-4 grid grid-cols-3 gap-3"><div><dt className="text-xs text-muted">Investigations</dt><dd className="font-display text-3xl font-bold">{summary.total}</dd></div><div><dt className="text-xs text-muted">High or critical</dt><dd className="font-display text-3xl font-bold text-danger">{summary.byLevel.high + summary.byLevel.critical}</dd></div><div><dt className="text-xs text-muted">Need review</dt><dd className="font-display text-3xl font-bold text-warn">{summary.needsReview}</dd></div></dl>
              <ul className="mt-4 space-y-1 text-sm">{Object.keys(LEVELS).map((k) => <li key={k} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: `rgb(var(${LEVELS[k].var}))` }} aria-hidden="true" />{LEVELS[k].label}<span className="ml-auto font-semibold">{summary.byLevel[k]}</span></li>)}</ul>
              {summary.truncated && <p className="mt-2 text-xs text-muted">Showing the latest 1000 investigations in this period.</p>}
              <button type="button" className="btn btn-primary mt-4" disabled={busy || summary.total === 0} onClick={() => show(`Summary, last ${days} days`, () => reportService.summaryMarkdown(days), `linklens-summary-${days}d.md`)}><FileText className="h-4 w-4" aria-hidden="true" />Generate summary report</button>
            </Panel>
            <Panel className="p-5">
              <h2 className="mb-3 text-lg font-bold">Investigation reports</h2>
              {recent?.length ? (
                <ul className="space-y-1">{recent.map((i) => (
                  <li key={i.id}><button type="button" disabled={busy} onClick={() => show(truncate(i.target, 50), () => reportService.investigationMarkdown(i.id), `linklens-${i.type}-${i.id}.md`)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-white/5"><span className="min-w-0 flex-1"><span className="mono block truncate">{truncate(i.target, 44)}</span><span className="text-xs text-muted">{i.type} · {timeAgo(i.createdAt)}</span></span><LevelBadge level={i.level} /></button></li>
                ))}</ul>
              ) : <p className="text-sm text-muted">No investigations yet.</p>}
            </Panel>
          </div>
          <Panel className="p-5">
            {!preview ? <EmptyState icon={FileText} title="Choose a report">Generate a summary or select an investigation to preview its report here.</EmptyState> : (
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="min-w-0 flex-1 truncate text-lg font-bold">{preview.title}</h2>
                  <button type="button" className="btn btn-ghost !min-h-9" onClick={() => download(preview.filename, preview.md, 'text/markdown')}><Download className="h-4 w-4" aria-hidden="true" />Markdown</button>
                  <button type="button" className="btn btn-ghost !min-h-9" onClick={copy}><Copy className="h-4 w-4" aria-hidden="true" />{copied ? 'Copied' : 'Copy'}</button>
                  <button type="button" className="btn btn-ghost !min-h-9" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />Print or save PDF</button></div>
                {busy && <Spinner label="Generating" />}
                <pre className="print-area mono max-h-[60dvh] overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-bg/60 p-4 text-[13px] leading-relaxed" tabIndex={0} aria-label="Report preview">{preview.md}</pre>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

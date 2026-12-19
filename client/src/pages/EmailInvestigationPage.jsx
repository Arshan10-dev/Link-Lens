import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MailSearch, FileWarning, Link2, Paperclip } from 'lucide-react';
import { investigationService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { emitRefresh } from '../lib/events.js';
import { Panel, ErrorState, LevelBadge, Spinner, PageHeader, SeverityBadge } from '../components/ui/primitives.jsx';
import RiskGauge from '../components/ui/RiskGauge.jsx';
import FindingsList from '../components/findings/FindingsList.jsx';
import Recommendations from '../components/findings/Recommendations.jsx';
import Coverage from '../components/findings/Coverage.jsx';
import ReviewBar from '../components/findings/ReviewBar.jsx';
import RecentList from '../components/findings/RecentList.jsx';
import { truncate } from '../lib/format.js';

const EXAMPLE = `From: "Northwind Payroll" <payroll@northwind-payrol1.example>
Reply-To: hr-desk@mailbox-free.example
To: you@company.example
Subject: Action required: confirm your direct deposit details
Authentication-Results: mx.company.example; spf=fail smtp.mailfrom=northwind-payrol1.example; dkim=none; dmarc=fail header.from=northwind-payrol1.example
Content-Type: text/plain; charset=utf-8

Dear employee,

We are migrating to a new payroll system. You must verify your account within 24 hours or your salary payment will be delayed.

Sign in here: https://northwind-payrol1.example/secure/login

Payroll Team`;

const sevBg = { high: 'bg-danger/25 decoration-danger', medium: 'bg-warn/25 decoration-warn', low: 'bg-cyan/20 decoration-cyan' };
const ruleToFinding = (r) => (r === 'payment' ? 'payment_pressure' : `phrase_${r}`);

function Body({ text, highlights, activeId, activeRule, onPick }) {
  const out = [];
  let pos = 0;
  highlights.forEach((h) => {
    if (h.start > pos) out.push(text.slice(pos, h.start));
    const on = h.id === activeId || h.ruleId === activeRule;
    out.push(
      <mark key={h.id} className="rounded bg-transparent p-0 text-inherit">
        <button type="button" onClick={() => onPick(h)} aria-pressed={h.id === activeId} aria-label={`${h.category}: ${h.text}. Open explanation.`} className={`rounded px-0.5 underline decoration-2 underline-offset-2 ${sevBg[h.severity]} ${on ? 'ring-2 ring-cyan' : ''}`}>{text.slice(h.start, h.end)}</button>
      </mark>,
    );
    pos = h.end;
  });
  out.push(text.slice(pos));
  return <div className="mono whitespace-pre-wrap break-words text-[14px] leading-relaxed">{out}</div>;
}

const Chip = ({ label, v }) => {
  const good = v === 'pass';
  const bad = ['fail', 'hardfail', 'softfail', 'permerror'].includes(v);
  return <span className={`chip ${!v ? 'bg-white/5 text-muted' : good ? 'bg-ok/15 text-ok' : bad ? 'bg-danger/15 text-danger' : 'bg-warn/15 text-warn'}`}>{label}: {v || 'not supplied'}</span>;
};

export default function EmailInvestigationPage() {
  const [raw, setRaw] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [pick, setPick] = useState(null);
  const [rule, setRule] = useState(null);
  const [params, setParams] = useSearchParams();

  const run = async (e) => {
    e.preventDefault();
    if (raw.trim().length < 10) return setError({ message: 'Paste the email content or its full source.' });
    if (raw.length > 500000) return setError({ message: 'The email is larger than the 500 KB limit.' });
    setError(null); setPending(true); setResult(null); setPick(null); setRule(null);
    try { setResult(await investigationService.email(raw)); emitRefresh(); setParams({}, { replace: true }); } catch (x) { setError(toApiError(x)); } finally { setPending(false); }
  };
  const openId = params.get('open');
  useEffect(() => {
    if (!openId) return;
    setPending(true); setError(null);
    investigationService.get(openId).then((r) => { if (r.type !== 'email') throw { response: { status: 404, data: { error: { message: 'That investigation is not an email analysis.' } } } }; setResult(r); setPick(null); }).catch((x) => setError(toApiError(x))).finally(() => setPending(false));
  }, [openId]);

  const onPick = useCallback((h) => { setPick(h); setRule(h.ruleId); }, []);
  const related = useMemo(() => (pick && result ? result.findings.find((f) => f.id === ruleToFinding(pick.ruleId)) : null), [pick, result]);
  const a = result?.assessment;

  return (
    <div>
      <PageHeader title="Email investigation">Paste an email's source. It is parsed as plain text on the server and shown here as text. Nothing inside it is executed, rendered as HTML, or fetched.</PageHeader>
      <Panel raised className="p-5 md:p-6">
        <form onSubmit={run} noValidate>
          <label htmlFor="email-raw" className="text-base font-semibold">Email source</label>
          <p id="email-help" className="mb-2 mt-0.5 text-sm text-muted">Include the headers for sender checks (in most mail apps: "Show original" or "View source"). Without headers, SPF, DKIM and DMARC are reported as not supplied.</p>
          <textarea id="email-raw" aria-describedby="email-help" value={raw} onChange={(e) => setRaw(e.target.value)} rows={9} className="mono w-full" spellCheck="false" placeholder={'From: ...\nSubject: ...\n\nMessage body'} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? <Spinner label="Analyzing" className="text-white" /> : <><MailSearch className="h-4 w-4" aria-hidden="true" />Analyze email</>}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setRaw(EXAMPLE)}>Load fictional example</button>
            <span className="text-xs text-muted">{raw.length.toLocaleString()} / 500,000 characters</span>
          </div>
        </form>
        <ErrorState error={error} className="mt-4" />
      </Panel>

      {result && (
        <div className="mt-6 grid gap-4 xl:grid-cols-[1.35fr,1fr]">
          <div className="space-y-4">
            <Panel className="p-4 md:p-5">
              <div className="flex flex-wrap items-center gap-4">
                <RiskGauge score={a.score} level={a.level} confidence={a.confidence} size={120} compact />
                <div className="min-w-0 flex-1"><LevelBadge level={a.level} /><p className="mt-1.5 text-sm">{a.summary}</p></div>
              </div>
              <h2 className="mb-2 mt-5 text-lg font-bold">Sender comparison</h2>
              <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-2 text-sm">
                {[['From', result.comparison.from?.address, false], ['Reply-To', result.comparison.replyTo?.address || 'not set', result.comparison.mismatches.includes('replyTo')], ['Return-Path', result.comparison.returnPath?.address || 'not supplied', result.comparison.mismatches.includes('returnPath')]].map(([k, v, bad]) => (
                  <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className={`mono break-all ${bad ? 'font-semibold text-danger' : ''}`}>{v || 'unreadable'}{bad && <span className="chip ml-2 bg-danger/15 text-danger">differs from From</span>}</dd></div>
                ))}
                {result.comparison.from?.name && <div className="contents"><dt className="text-muted">Display name</dt><dd className="mono break-all">{result.comparison.from.name}</dd></div>}
              </dl>
              <div className="mt-3 flex flex-wrap gap-2"><Chip label="SPF" v={result.auth.spf} /><Chip label="DKIM" v={result.auth.dkim} /><Chip label="DMARC" v={result.auth.dmarc} /></div>
              <p className="mt-2 text-xs text-muted">{result.auth.note}</p>
            </Panel>
            <Panel className="p-4 md:p-5">
              <h2 className="text-lg font-bold">{truncate(result.headers.subject || '(no subject)', 90)}</h2>
              <p className="mb-3 text-xs text-muted">Highlighted phrases are buttons. Select one to see why it matters.{result.body.truncated && ' Long message truncated for display.'}</p>
              {result.body.text ? <Body text={result.body.text} highlights={result.highlights} activeId={pick?.id} activeRule={rule} onPick={onPick} /> : <p className="text-sm text-muted">This message has no readable text body.</p>}
            </Panel>
            <Panel className="p-4 md:p-5">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Link2 className="h-5 w-5 text-accent" aria-hidden="true" />Links ({result.links.length})</h2>
              {result.links.length === 0 ? <p className="text-sm text-muted">No links found.</p> : (
                <ul className="space-y-2">{result.links.map((l) => (
                  <li key={l.href} className="panel-quiet p-3 text-sm">
                    <div className="flex items-start gap-2"><span className="mono min-w-0 flex-1 break-all">{l.href}</span><LevelBadge level={l.score >= 70 ? 'critical' : l.score >= 45 ? 'high' : l.score >= 20 ? 'moderate' : 'low'} /></div>
                    {l.text && l.text !== l.href && <p className="mt-1 text-xs text-muted">Shown as: <span className="mono">{truncate(l.text, 80)}</span></p>}
                    {l.mismatch && <p className="mt-1 font-semibold text-danger">The visible text points to a different site than the real destination.</p>}
                    {l.findings.length > 0 && <p className="mt-1 text-xs text-muted">{l.findings.map((f) => f.title).join(' · ')}</p>}
                  </li>))}</ul>
              )}
              <p className="mt-2 text-xs text-muted">Links are judged by structure only. They were not opened.</p>
              {result.attachments.length > 0 && (<><h2 className="mb-2 mt-5 flex items-center gap-2 text-lg font-bold"><Paperclip className="h-5 w-5 text-accent" aria-hidden="true" />Attachments</h2><ul className="space-y-1.5 text-sm">{result.attachments.map((x, i) => <li key={i} className="flex items-center gap-2"><span className="mono min-w-0 flex-1 break-all">{x.filename}</span>{x.risk !== 'none' ? <SeverityBadge severity={x.risk} /> : <span className="text-xs text-muted">no concern from name</span>}</li>)}</ul></>)}
            </Panel>
          </div>

          <div className="space-y-4 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7rem)] xl:self-start xl:overflow-auto">
            <Panel raised className="p-4 md:p-5" aria-label="Phrase explanation" aria-live="polite">
              {pick ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-2"><FileWarning className="h-5 w-5 text-warn" aria-hidden="true" /><span className="font-display text-lg font-bold">{pick.title}</span></p>
                  <p className="mono rounded-lg bg-bg/60 p-2">“{pick.text}”</p>
                  <p className="text-sm"><SeverityBadge severity={pick.severity} /> <span className="ml-1 text-muted">{pick.category}</span></p>
                  <p className="text-sm">{pick.explanation}</p>
                  {related && <p className="text-xs text-muted">Part of the finding “{related.title}”, listed below.</p>}
                </div>
              ) : <p className="text-sm text-muted">Select a highlighted phrase in the message, or a finding below, to connect the wording to the evidence.</p>}
            </Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Findings</h2><FindingsList findings={result.findings} activeId={rule ? ruleToFinding(rule) : null} onSelect={(f) => setRule(f.id.startsWith('phrase_') ? f.id.slice(7) : f.id === 'payment_pressure' ? 'payment' : null)} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recommended actions</h2><Recommendations items={result.recommendations} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">What was and was not checked</h2><Coverage coverage={a.coverage} confidence={a.confidence} caveat={a.caveat} model={a.scoringModel} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Your review</h2><ReviewBar investigation={result} /></Panel>
          </div>
        </div>
      )}
      <Panel className="mt-4 p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recent email analyses</h2><RecentList type="email" activeId={result?.id} /></Panel>
    </div>
  );
}

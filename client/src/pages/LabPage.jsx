import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Lightbulb, Flag, RotateCcw, GraduationCap, Mail, MessageSquare } from 'lucide-react';
import { labService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { Panel, ErrorState, LoadingPanel, PageHeader, Spinner } from '../components/ui/primitives.jsx';

const outcomeStyle = {
  found: 'bg-ok/25 ring-ok', missed: 'bg-warn/25 ring-warn', false_alarm: 'bg-danger/25 ring-danger', correctly_ignored: 'bg-white/10 ring-transparent',
};
const outcomeText = { found: 'Correctly flagged', missed: 'Missed red flag', false_alarm: 'False alarm', correctly_ignored: 'Correctly left alone' };

function Parts({ parts, flagged, result, onToggle }) {
  const out = result ? Object.fromEntries(result.evidence.map((e) => [e.id, e.outcome])) : {};
  return parts.map((p, i) => p.hotspot ? (
    <button key={i} type="button" onClick={() => onToggle(p.hotspot)} aria-pressed={flagged.has(p.hotspot)} disabled={Boolean(result)}
      className={`rounded px-1 py-0.5 text-left underline decoration-dotted decoration-2 underline-offset-4 ring-1 ring-transparent transition ${result ? outcomeStyle[out[p.hotspot]] : flagged.has(p.hotspot) ? 'bg-accent/30 ring-accent' : 'hover:bg-white/10'}`}>
      {flagged.has(p.hotspot) && !result && <Flag className="mr-1 inline h-3 w-3" aria-hidden="true" />}{p.text}
    </button>
  ) : <span key={i}>{p.text}</span>);
}

function Mission({ id, onBack, onNext, onProgress }) {
  const [sc, setSc] = useState(null);
  const [err, setErr] = useState(null);
  const [flagged, setFlagged] = useState(() => new Set());
  const [hints, setHints] = useState(0);
  const [verdict, setVerdict] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { setSc(null); setErr(null); setFlagged(new Set()); setHints(0); setVerdict(''); setResult(null); labService.get(id).then(setSc).catch((e) => setErr(toApiError(e))); }, [id]);
  useEffect(() => { load(); }, [load]);

  if (err) return <ErrorState error={err} onRetry={load} />;
  if (!sc) return <LoadingPanel label="Loading mission" />;
  const labels = Object.fromEntries(sc.hotspots.map((h) => [h.id, h.label]));
  const toggle = (h) => setFlagged((s) => { const n = new Set(s); n.has(h) ? n.delete(h) : n.add(h); return n; });
  const submit = async () => {
    setBusy(true); setErr(null);
    try { const r = await labService.submit(id, { verdict, flagged: [...flagged] }); setResult(r.result); onProgress(); } catch (e) { setErr(toApiError(e)); } finally { setBusy(false); }
  };
  const Icon = sc.channel === 'SMS' ? MessageSquare : Mail;

  return (
    <div>
      <button type="button" className="btn btn-ghost mb-4" onClick={onBack}><ArrowLeft className="h-4 w-4" aria-hidden="true" />All missions</button>
      <p role="note" className="mb-4 rounded-2xl border border-warn/30 bg-warn/10 p-3 text-sm"><span className="font-semibold">Educational simulation.</span> {sc.org} and every address, number and person in this mission are fictional.</p>
      <div className="grid gap-4 lg:grid-cols-[1.4fr,1fr]">
        <Panel raised className="p-5 md:p-6">
          <h2 className="text-xl font-bold">{sc.title}</h2>
          <p className="mt-1 text-sm text-muted">{sc.intro}</p>
          <div className="mt-4 rounded-2xl bg-bg/60 p-4">
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted"><Icon className="h-4 w-4" aria-hidden="true" />{sc.channel} message. Select anything you think is evidence.</p>
            <dl className="mb-3 space-y-1 border-b hairline pb-3 text-sm">
              {sc.fields.map((f) => <div key={f.label} className="flex gap-3"><dt className="w-16 shrink-0 text-muted">{f.label}</dt><dd className="mono min-w-0 break-words"><Parts parts={f.parts} flagged={flagged} result={result} onToggle={toggle} /></dd></div>)}
            </dl>
            <div className="mono whitespace-pre-wrap break-words text-[14px] leading-loose"><Parts parts={sc.body} flagged={flagged} result={result} onToggle={toggle} /></div>
          </div>
        </Panel>

        <div className="space-y-4">
          {!result ? (
            <>
              <Panel className="p-4 md:p-5" aria-live="polite">
                <h3 className="text-base font-bold">Your evidence ({flagged.size})</h3>
                {flagged.size === 0 ? <p className="mt-1 text-sm text-muted">Nothing flagged yet.</p> : <ul className="mt-2 space-y-1">{[...flagged].map((h) => <li key={h} className="flex items-center gap-2 text-sm"><Flag className="h-3.5 w-3.5 text-accent" aria-hidden="true" /><span className="flex-1">{labels[h]}</span><button type="button" className="text-xs font-semibold text-muted underline" onClick={() => toggle(h)} aria-label={`Remove ${labels[h]}`}>Remove</button></li>)}</ul>}
                <div className="mt-4 border-t pt-3 hairline">
                  <button type="button" className="btn btn-ghost w-full" disabled={hints >= sc.hints.length} onClick={() => setHints((h) => h + 1)}><Lightbulb className="h-4 w-4" aria-hidden="true" />{hints >= sc.hints.length ? 'No more hints' : `Show a hint (${hints}/${sc.hints.length})`}</button>
                  {hints > 0 && <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{sc.hints.slice(0, hints).map((h, i) => <li key={i}>{h}</li>)}</ol>}
                </div>
              </Panel>
              <Panel className="p-4 md:p-5">
                <fieldset><legend className="text-base font-bold">Your verdict</legend>
                  {[['phishing', 'This is phishing or a scam'], ['legitimate', 'This looks legitimate']].map(([v, l]) => (
                    <label key={v} className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 font-normal hairline has-[:checked]:bg-accent/12 has-[:checked]:ring-1 has-[:checked]:ring-accent"><input type="radio" name="verdict" value={v} checked={verdict === v} onChange={() => setVerdict(v)} className="!min-h-0 h-4 w-4 accent-[rgb(var(--accent))]" />{l}</label>
                  ))}
                </fieldset>
                <ErrorState error={err} className="mt-3" />
                <button type="button" className="btn btn-primary mt-4 w-full" disabled={!verdict || busy} onClick={submit}>{busy ? <Spinner label="Checking" className="text-white" /> : 'Submit assessment'}</button>
              </Panel>
            </>
          ) : (
            <Panel raised className="p-4 md:p-5" aria-live="polite">
              <p className="text-sm text-muted">Mission {result.passed ? 'complete' : 'not passed'}</p>
              <p className="font-display text-5xl font-bold">{result.score}<span className="text-xl text-muted">/100</span></p>
              <p className={`mt-1 text-sm font-semibold ${result.verdictCorrect ? 'text-ok' : 'text-danger'}`}>{result.verdictCorrect ? 'Correct verdict' : `Verdict missed: this message was ${result.correctVerdict === 'phishing' ? 'phishing' : 'legitimate'}`}</p>
              <ul className="mt-4 space-y-2">
                {result.evidence.map((e) => (
                  <li key={e.id} className="panel-quiet p-3 text-sm"><p className="flex items-center gap-2 font-semibold"><span className={`h-2.5 w-2.5 rounded-full ${e.outcome === 'found' || e.outcome === 'correctly_ignored' ? 'bg-ok' : e.outcome === 'missed' ? 'bg-warn' : 'bg-danger'}`} aria-hidden="true" />{e.label}<span className="ml-auto text-xs font-normal text-muted">{outcomeText[e.outcome]}</span></p><p className="mt-1 text-muted">{e.explanation}</p></li>
                ))}
              </ul>
              <p className="mt-4 rounded-xl bg-white/5 p-3 text-sm"><span className="font-semibold">Debrief.</span> {result.debrief}</p>
              <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-ghost" onClick={load}><RotateCcw className="h-4 w-4" aria-hidden="true" />Try again</button>{onNext && <button type="button" className="btn btn-primary" onClick={onNext}>Next mission</button>}</div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LabPage() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState(null);
  const [active, setActive] = useState(null);
  const load = useCallback(() => labService.list().then((d) => setList(d.scenarios)).catch((e) => setErr(toApiError(e))), []);
  useEffect(() => { load(); }, [load]);
  if (err) return <ErrorState error={err} onRetry={() => { setErr(null); load(); }} />;
  if (!list) return <LoadingPanel label="Loading missions" />;
  if (active) {
    const i = list.findIndex((s) => s.id === active);
    return <Mission id={active} onBack={() => setActive(null)} onNext={list[i + 1] ? () => setActive(list[i + 1].id) : null} onProgress={load} />;
  }
  const done = list.filter((s) => s.progress?.completed).length;
  return (
    <div>
      <PageHeader title="Phishing lab">Investigation missions built on fictional organisations. Flag the evidence, give a verdict, and learn from the debrief.</PageHeader>
      <p role="note" className="mb-4 rounded-2xl border border-warn/30 bg-warn/10 p-3 text-sm"><span className="font-semibold">Educational simulations.</span> Every sender, link and organisation here is invented. Nothing in a mission can reach a real service.</p>
      <p className="mb-4 flex items-center gap-2 text-sm text-muted"><GraduationCap className="h-4 w-4" aria-hidden="true" />{done} of {list.length} missions completed</p>
      <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[1.4rem] before:top-6 before:w-px before:bg-white/10">
        {list.map((s, i) => (
          <li key={s.id} className={i % 2 ? 'md:ml-10' : ''}>
            <button type="button" onClick={() => setActive(s.id)} className="panel relative flex min-h-20 w-full items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className={`z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 ${s.progress?.completed ? 'bg-ok/20 text-ok ring-ok/50' : 'bg-raised text-muted ring-white/10'}`}>{s.progress?.completed ? <Check className="h-5 w-5" aria-hidden="true" /> : <span className="font-display font-bold">{i + 1}</span>}<span className="sr-only">{s.progress?.completed ? 'Completed' : 'Not completed'}</span></span>
              <span className="min-w-0 flex-1"><span className="block font-display text-lg font-bold">{s.title}</span><span className="block text-sm text-muted">{s.org} · {s.channel} · {s.difficulty} · about {s.minutes} min</span></span>
              {s.progress && <span className="hidden shrink-0 text-right text-xs text-muted sm:block">Best {s.progress.bestScore}<br />{s.progress.attempts} attempt{s.progress.attempts > 1 ? 's' : ''}</span>}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

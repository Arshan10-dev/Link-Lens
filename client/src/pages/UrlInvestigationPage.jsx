import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Radar, ShieldQuestion } from 'lucide-react';
import { investigationService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { emitRefresh } from '../lib/events.js';
import { Panel, ErrorState, LevelBadge, Spinner, PageHeader } from '../components/ui/primitives.jsx';
import InvestigationMap from '../components/graph/InvestigationMap.jsx';
import { deriveStages } from '../components/graph/graphUtils.js';
import StageDetails from '../components/findings/StageDetails.jsx';
import FindingsList from '../components/findings/FindingsList.jsx';
import Recommendations from '../components/findings/Recommendations.jsx';
import ReviewBar from '../components/findings/ReviewBar.jsx';
import RecentList from '../components/findings/RecentList.jsx';

function clientValidate(v) {
  const s = v.trim();
  if (!s) return 'Enter a URL to investigate.';
  if (s.length > 2048) return 'The URL is longer than 2048 characters.';
  if (/\s/.test(s)) return 'The URL contains spaces. Remove them or encode them as %20.';
  if (/^(javascript|data|file|vbscript):/i.test(s)) return 'Only http and https URLs can be investigated.';
  return null;
}

export default function UrlInvestigationPage() {
  const [url, setUrl] = useState('');
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const loc = useLocation();
  const [params, setParams] = useSearchParams();
  const lastNonce = useRef(null);

  const pickInitial = (r) => (r.stages.find((s) => s.status === 'failed') || r.stages.find((s) => s.status === 'warning' && s.id !== 'findings' && s.id !== 'assessment') || r.stages.at(-1)).id;

  const run = useCallback(async (value, activeChecks) => {
    const bad = clientValidate(value);
    if (bad) { setError({ message: bad }); return; }
    setError(null); setPending(true); setResult(null); setSelected(null);
    try {
      const r = await investigationService.url(value.trim(), activeChecks);
      setResult(r); setSelected(pickInitial(r)); emitRefresh();
      setParams({}, { replace: true });
    } catch (e) { setError(toApiError(e)); } finally { setPending(false); }
  }, [setParams]);

  useEffect(() => {
    const s = loc.state;
    if (s?.url && s.nonce !== lastNonce.current) { lastNonce.current = s.nonce; setUrl(s.url); if (s.autorun) run(s.url, false); }
  }, [loc.state, run]);

  const openId = params.get('open');
  useEffect(() => {
    if (!openId) return;
    setError(null); setPending(true);
    investigationService.get(openId).then((r) => { if (r.type !== 'url') throw { response: { status: 404, data: { error: { message: 'That investigation is not a URL investigation.' } } } }; setResult(r); setUrl(r.target); setSelected(pickInitial(r)); }).catch((e) => setError(toApiError(e))).finally(() => setPending(false));
  }, [openId]);

  const stages = useMemo(() => deriveStages({ result, pending, error }), [result, pending, error]);
  const stage = stages.find((s) => s.id === selected);
  const select = useCallback((id) => setSelected(id), []);
  const a = result?.assessment;

  return (
    <div>
      <PageHeader title="URL investigation">Break a link into evidence. The link is analysed from its structure, DNS and registration data, and optional reputation providers. It is never opened for you.</PageHeader>

      <Panel raised className="mx-auto max-w-4xl p-5 md:p-6">
        <form onSubmit={(e) => { e.preventDefault(); run(url, active); }} noValidate aria-describedby="url-help">
          <label htmlFor="url-input" className="text-base font-semibold">Suspicious URL</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input id="url-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://paypal-secure-login.example/verify" className="mono min-h-12 min-w-0 flex-1 text-base" autoComplete="off" spellCheck="false" inputMode="url" aria-invalid={Boolean(error && !pending && !result)} />
            <button className="btn btn-primary min-h-12 px-6" type="submit" disabled={pending}>{pending ? <Spinner label="Investigating" className="text-white" /> : <><Radar className="h-4 w-4" aria-hidden="true" />Investigate</>}</button>
          </div>
          <div className="mt-3 flex items-start gap-3">
            <input id="active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="mt-1 !min-h-0 h-5 w-5 accent-[rgb(var(--accent))]" />
            <label htmlFor="active" className="text-sm font-normal"><span className="font-semibold">Include live checks.</span> <span className="text-muted">The server will follow redirects (headers only) and read the TLS certificate. Private and internal addresses are always refused. Leave off to make no contact with the target.</span></label>
          </div>
          <p id="url-help" className="sr-only">Enter a full web address. Only http and https are supported.</p>
        </form>
        <ErrorState error={error} className="mt-4" />
      </Panel>

      <div aria-live="polite" className="sr-only">{pending ? 'Investigation running' : result ? `Investigation complete. ${a.label}, score ${a.score} of 100.` : ''}</div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.45fr,1fr]">
        <Panel className="p-4 md:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Investigation map</h2>
            {a && <p className="flex items-center gap-2 text-sm"><LevelBadge level={a.level} /><span className="text-muted">score {a.score}/100 · {a.confidence} coverage</span></p>}
          </div>
          <InvestigationMap stages={stages} selectedId={selected} onSelect={select} />
          {!result && !pending && <p className="mt-3 flex items-center gap-2 text-sm text-muted"><ShieldQuestion className="h-4 w-4" aria-hidden="true" />Nothing has been checked yet. Stages stay at waiting until the server reports them.</p>}
          {a && <p className="mt-3 text-sm">{a.summary}</p>}
        </Panel>
        <Panel aria-label="Stage details" className="p-4 md:p-5 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7rem)] xl:self-start xl:overflow-auto">
          <StageDetails stage={stage} result={result} />
        </Panel>
      </div>

      {result && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.45fr,1fr]">
          <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Evidence</h2><FindingsList findings={result.findings} /></Panel>
          <div className="space-y-4">
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recommended actions</h2><Recommendations items={result.recommendations} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Your review</h2><ReviewBar investigation={result} /></Panel>
          </div>
        </div>
      )}
      <Panel className="mt-4 p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recent URL investigations</h2><RecentList type="url" activeId={result?.id} /></Panel>
    </div>
  );
}

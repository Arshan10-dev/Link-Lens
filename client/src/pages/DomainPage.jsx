import { useEffect, useMemo, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Globe2 } from 'lucide-react';
import { investigationService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { emitRefresh } from '../lib/events.js';
import { Panel, ErrorState, LevelBadge, Spinner, PageHeader, KeyValue, Availability } from '../components/ui/primitives.jsx';
import RiskGauge from '../components/ui/RiskGauge.jsx';
import RelationGraph, { KINDS } from '../components/graph/RelationGraph.jsx';
import { DomainDetails } from '../components/findings/StageDetails.jsx';
import FindingsList from '../components/findings/FindingsList.jsx';
import Recommendations from '../components/findings/Recommendations.jsx';
import Coverage from '../components/findings/Coverage.jsx';
import ReviewBar from '../components/findings/ReviewBar.jsx';
import RecentList from '../components/findings/RecentList.jsx';

export default function DomainPage() {
  const [domain, setDomain] = useState('');
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [sel, setSel] = useState('domain');
  const [params, setParams] = useSearchParams();

  const run = async (e) => {
    e.preventDefault();
    if (!domain.trim()) return setError({ message: 'Enter a domain such as example.com.' });
    setError(null); setPending(true); setResult(null); setSel('domain');
    try { setResult(await investigationService.domain(domain.trim(), active)); emitRefresh(); setParams({}, { replace: true }); } catch (x) { setError(toApiError(x)); } finally { setPending(false); }
  };
  const openId = params.get('open');
  useEffect(() => {
    if (!openId) return;
    setPending(true); setError(null);
    investigationService.get(openId).then((r) => { if (r.type !== 'domain') throw { response: { status: 404, data: { error: { message: 'That investigation is not a domain lookup.' } } } }; setResult(r); setDomain(r.target); setSel('domain'); }).catch((x) => setError(toApiError(x))).finally(() => setPending(false));
  }, [openId]);

  const select = useCallback((id) => setSel(id), []);
  const node = useMemo(() => result?.graph.nodes.find((n) => n.id === sel), [result, sel]);
  const a = result?.assessment;

  return (
    <div>
      <PageHeader title="Domain intelligence">DNS, registration, certificate and reputation for a domain. Anything that could not be retrieved is marked unavailable, and relationships are drawn only from data that came back.</PageHeader>
      <Panel raised className="mx-auto max-w-4xl p-5 md:p-6">
        <form onSubmit={run} noValidate>
          <label htmlFor="dom" className="text-base font-semibold">Domain</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input id="dom" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" className="mono min-h-12 min-w-0 flex-1 text-base" autoComplete="off" spellCheck="false" />
            <button className="btn btn-primary min-h-12 px-6" disabled={pending} type="submit">{pending ? <Spinner label="Looking up" className="text-white" /> : <><Globe2 className="h-4 w-4" aria-hidden="true" />Look up</>}</button>
          </div>
          <div className="mt-3 flex items-start gap-3">
            <input id="dom-active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="mt-1 !min-h-0 h-5 w-5 accent-[rgb(var(--accent))]" />
            <label htmlFor="dom-active" className="text-sm font-normal"><span className="font-semibold">Include a TLS handshake.</span> <span className="text-muted">The server connects to port 443 to read the certificate. No page is requested.</span></label>
          </div>
        </form>
        <ErrorState error={error} className="mt-4" />
      </Panel>

      {result && (
        <div className="mt-6 grid gap-4 xl:grid-cols-[1.45fr,1fr]">
          <div className="space-y-4">
            <Panel className="p-4 md:p-5">
              <div className="mb-3 flex flex-wrap items-center gap-4">
                <RiskGauge score={a.score} level={a.level} confidence={a.confidence} size={120} compact />
                <div className="min-w-0 flex-1"><h2 className="mono text-lg font-bold">{result.target}</h2><LevelBadge level={a.level} /><p className="mt-1.5 text-sm">{a.summary}</p></div>
              </div>
              <h3 className="mb-2 font-display text-base font-bold">Relationships</h3>
              {result.graph.nodes.length < 2 && <p className="mb-2 text-sm text-muted">No related records were returned, so there is nothing to connect to this domain.</p>}
              <RelationGraph graph={result.graph} selectedId={sel} onSelect={select} />
            </Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Records</h2><DomainDetails d={result} hideRedirects /></Panel>
          </div>
          <div className="space-y-4 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7rem)] xl:self-start xl:overflow-auto">
            <Panel raised className="p-4 md:p-5" aria-live="polite" aria-label="Selected item">
              {node ? (<div className="space-y-2"><p className="text-sm text-muted">{KINDS[node.kind]?.label}</p><p className="mono break-all text-base font-semibold">{node.label}</p><p className="text-sm">{node.detail}</p></div>) : <p className="text-sm text-muted">Select a node to see what it is.</p>}
            </Panel>
            <Panel className="p-4 md:p-5">
              <h2 className="mb-3 text-lg font-bold">Threat intelligence</h2>
              <ul className="space-y-2">{result.threatIntel.map((p) => <li key={p.provider} className="panel-quiet space-y-1 p-3 text-sm"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{p.label}</span><Availability status={p.status} /></div><p className="text-muted">{p.detail}</p></li>)}</ul>
            </Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Findings</h2><FindingsList findings={result.findings} emptyText="No findings from the checks that ran." /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recommended actions</h2><Recommendations items={result.recommendations} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">What was and was not checked</h2><Coverage coverage={a.coverage} confidence={a.confidence} caveat={a.caveat} model={a.scoringModel} /></Panel>
            <Panel className="p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Your review</h2><ReviewBar investigation={result} /></Panel>
          </div>
        </div>
      )}
      <Panel className="mt-4 p-4 md:p-5"><h2 className="mb-3 text-lg font-bold">Recent domain lookups</h2><RecentList type="domain" activeId={result?.id} /></Panel>
    </div>
  );
}

import { Availability, KeyValue } from '../ui/primitives.jsx';
import RiskGauge from '../ui/RiskGauge.jsx';
import FindingsList from './FindingsList.jsx';
import Coverage from './Coverage.jsx';
import { fmtDate } from '../../lib/format.js';
import { statusMeta } from '../../lib/risk.js';

function Section({ title, status, children }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2"><h4 className="font-display text-sm font-bold">{title}</h4>{status && <Availability status={status} />}</div>
      {children}
    </section>
  );
}
const Unavailable = ({ s }) => <p className="text-sm text-muted">{s?.reason || s?.error || 'No data.'}</p>;
const list = (a) => (a?.length ? a.join(', ') : 'none');

export function DomainDetails({ d, hideRedirects }) {
  const { dns, registration: reg, tls, redirects } = d;
  return (
    <div className="space-y-5">
      <Section title="DNS" status={dns.status}>
        {dns.status === 'failed' ? <Unavailable s={dns} /> : (
          <KeyValue rows={[['A', list(dns.a)], ['AAAA', list(dns.aaaa)], ['NS', list(dns.ns)], ['MX', dns.mx?.length ? dns.mx.map((m) => `${m.exchange} (${m.priority})`).join(', ') : 'none'], ['SPF', dns.spf ? 'present' : 'not found'], ['DMARC', dns.dmarc ? 'present' : 'not found'], ['Exists', dns.nonexistent === undefined ? undefined : dns.nonexistent ? 'no (NXDOMAIN)' : 'yes']]} />
        )}
        {dns.partialFailures?.length > 0 && <p className="text-xs text-warn">Some record lookups failed ({[...new Set(dns.partialFailures)].join(', ')}), so those rows may be incomplete.</p>}
      </Section>
      <Section title="Registration (RDAP)" status={reg.status}>
        {reg.status === 'ok' ? <KeyValue rows={[['Registered', fmtDate(reg.data.registeredAt)], ['Age', reg.data.ageDays != null ? `${reg.data.ageDays} days` : undefined], ['Expires', fmtDate(reg.data.expiresAt)], ['Registrar', reg.data.registrar], ['Status', list(reg.data.statuses)]]} /> : <Unavailable s={reg} />}
      </Section>
      <Section title="TLS certificate" status={tls.status}>
        {tls.status === 'ok' ? <KeyValue rows={[['Subject', tls.data.subject], ['Issuer', tls.data.issuer], ['Valid from', fmtDate(tls.data.validFrom)], ['Valid to', fmtDate(tls.data.validTo)], ['Trusted', tls.data.authorized ? 'yes' : `no (${tls.data.authorizationError})`], ['Protocol', tls.data.protocol]]} /> : <Unavailable s={tls} />}
      </Section>
      {!hideRedirects && <Section title="Redirect trace" status={redirects?.hops ? 'ok' : redirects?.status}>
        {redirects?.hops ? (
          <ol className="space-y-1.5">
            {redirects.hops.map((h, i) => <li key={i} className="mono break-all rounded-lg bg-bg/60 p-2">{h.status ? `${h.status} ` : ''}{h.url}{h.blocked && <span className="block text-warn">Blocked by safety guard: {h.message}</span>}{h.error && !h.blocked && <span className="block text-danger">Error: {h.error}</span>}{h.location && <span className="block text-muted">→ {h.location}</span>}</li>)}
            {redirects.truncated && <li className="text-xs text-warn">Stopped at the hop limit.</li>}
          </ol>
        ) : <Unavailable s={redirects} />}
      </Section>}
    </div>
  );
}

export default function StageDetails({ stage, result }) {
  if (!stage) return <p className="text-sm text-muted">Select a stage on the map to see its evidence.</p>;
  const m = statusMeta(stage.status);
  const d = stage.details || {};
  const own = (result?.findings || []).filter((f) => f.stage === stage.id);
  let body;
  if (!result) body = <p className="text-sm text-muted">{stage.summary}</p>;
  else if (stage.id === 'submitted') {
    body = (
      <div className="space-y-3">
        <KeyValue rows={[['You entered', d.input], ['Normalised', d.normalizedUrl], ['Scheme assumed', d.assumedScheme ? 'yes, https was added' : 'no'], ['Live checks', d.activeChecksPerformed ? 'performed' : d.activeChecksRequested ? 'requested but disabled on the server' : 'not requested']]} />
        <p className="rounded-xl bg-white/5 p-3 text-xs text-muted">LinkLens never opens the submitted link in your browser. Without live checks it makes no connection to the target at all.</p>
      </div>
    );
  } else if (stage.id === 'structure') {
    const p = d.parsed || {};
    body = (<div className="space-y-4"><KeyValue rows={[['Host', p.host], ['Unicode host', p.unicodeHost], ['Registrable domain', p.registrableDomain], ['Subdomain', p.subdomain], ['Public suffix', p.publicSuffix], ['Scheme', p.scheme], ['Port', p.port], ['Path', p.path], ['Query present', p.hasQuery ? 'yes' : 'no']]} /><FindingsList findings={own} emptyText="No structural indicators were found." /></div>);
  } else if (stage.id === 'domain') body = (<div className="space-y-5"><DomainDetails d={d} /><FindingsList findings={own} emptyText="No domain findings." /></div>);
  else if (stage.id === 'reputation') {
    body = (
      <ul className="space-y-2">
        {(d.providers || []).map((p) => (
          <li key={p.provider} className="panel-quiet space-y-1 p-3 text-sm">
            <div className="flex items-center justify-between gap-2"><span className="font-semibold">{p.label}</span><Availability status={p.status} /></div>
            <p className="text-muted">{p.detail}</p>
            {p.verdict === 'flagged' && <p className="font-semibold text-danger">Flagged as malicious.</p>}
          </li>
        ))}
      </ul>
    );
  } else if (stage.id === 'findings') body = <FindingsList findings={result.findings} defaultOpen={false} emptyText="No findings were recorded." />;
  else body = (<div className="space-y-4"><RiskGauge score={result.assessment.score} level={result.assessment.level} confidence={result.assessment.confidence} /><p className="text-sm">{result.assessment.summary}</p><Coverage coverage={result.assessment.coverage} confidence={result.assessment.confidence} caveat={result.assessment.caveat} model={result.assessment.scoringModel} /></div>);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold">{stage.label}</h3>
        <p className="mt-0.5 flex items-center gap-2 text-sm text-muted"><span className="font-semibold" style={{ color: `rgb(var(${m.var}))` }}>{m.label}</span>{stage.durationMs > 0 && <span>· {stage.durationMs} ms</span>}</p>
        {result && stage.summary && <p className="mt-2 text-sm">{stage.summary}</p>}
      </div>
      {body}
    </div>
  );
}

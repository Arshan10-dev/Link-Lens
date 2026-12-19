import net from 'node:net';
import { analyzeUrlStructure, normalizeUserUrl } from './urlAnalyzer.js';
import { gatherDomainIntel, normalizeDomain } from './domainIntel.js';
import { checkThreatIntel } from './threatIntel.js';
import { assess, buildRecommendations } from './scoring.js';
import { traceRedirects } from '../security/safeFetch.js';
import { parse as parseTld } from 'tldts';
import { HttpError } from '../utils/errors.js';

export const defaultServices = { gatherDomainIntel, checkThreatIntel, traceRedirects };

const timed = async (fn) => {
  const t = Date.now();
  const value = await fn();
  return { value, durationMs: Date.now() - t };
};

function reputationStage(threatIntel) {
  const checked = threatIntel.filter((t) => t.status === 'checked');
  const configured = threatIntel.filter((t) => t.status !== 'not_configured');
  const flagged = threatIntel.filter((t) => t.verdict === 'flagged');
  let status;
  let summary;
  if (flagged.length) { status = 'warning'; summary = `Flagged by ${flagged.map((f) => f.label).join(', ')}.`; }
  else if (!configured.length) { status = 'unavailable'; summary = 'No reputation providers are configured, so no reputation check ran.'; }
  else if (!checked.length) { status = 'failed'; summary = 'Configured providers could not be reached. No reputation result is available.'; }
  else { status = 'completed'; summary = `${checked.length} provider(s) answered with no match${configured.length > checked.length ? `; ${configured.length - checked.length} failed` : ''}. Absence from a list is not proof of safety.`; }
  return { id: 'reputation', label: 'Threat reputation', status, summary, details: { providers: threatIntel } };
}

function redirectFindings(trace) {
  const f = [];
  const mk = (id, severity, points, title, explanation, evidence) => ({ id, stage: 'domain', severity, points, title, explanation, evidence });
  const hops = trace.hops || [];
  if (trace.blocked) f.push(mk('live_blocked', 'info', 0, 'Live check was blocked by the safety guard', 'The target resolved to an address LinkLens refuses to contact (private, internal or unsupported).', { hop: hops.at(-1) }));
  const redirects = hops.filter((h) => h.status >= 300 && h.status < 400).length;
  if (redirects >= 3) f.push(mk('many_redirects', 'low', 8, `${redirects} redirects before the final page`, 'Long redirect chains are often used to hide the real destination.', { redirects }));
  const first = parseTld(new URL(hops[0]?.url || 'http://x.invalid').hostname).domain;
  const last = parseTld(new URL(trace.finalUrl || 'http://x.invalid').hostname).domain;
  if (first && last && first !== last && !trace.blocked) f.push(mk('redirect_cross_domain', 'medium', 10, 'Redirects to a different domain', `The link starts on ${first} but ends on ${last}.`, { from: first, to: last }));
  if (hops.some((h) => h.tlsError)) f.push(mk('redirect_tls_error', 'high', 20, 'Certificate error while following the link', 'The server presented an invalid certificate.', { hop: hops.find((h) => h.tlsError) }));
  return f;
}

export async function investigateUrl(rawUrl, { active = false } = {}, cfg, services = defaultServices) {
  const { url, normalized, assumedScheme } = normalizeUserUrl(rawUrl);
  const doActive = Boolean(active && cfg.allowActiveChecks);
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const stages = [];

  stages.push({ id: 'submitted', label: 'Submitted URL', status: 'completed', durationMs: 0, summary: 'URL accepted and normalised. It was not opened.', details: { input: String(rawUrl).trim(), normalizedUrl: normalized, assumedScheme, activeChecksRequested: Boolean(active), activeChecksPerformed: doActive } });

  const { value: structure, durationMs: sDur } = await timed(async () => analyzeUrlStructure(url));
  const sPoints = structure.findings.filter((f) => f.points >= 10).length;
  stages.push({ id: 'structure', label: 'URL structure', status: sPoints ? 'warning' : 'completed', durationMs: sDur, summary: `${structure.findings.filter((f) => f.severity !== 'info').length} structural indicator(s) found.`, details: { parsed: structure.parsed } });

  const [domainRun, repRun, traceRun] = await Promise.all([
    timed(() => services.gatherDomainIntel(host, { active: doActive, cfg })),
    timed(() => services.checkThreatIntel(normalized, cfg)),
    doActive ? timed(() => services.traceRedirects(normalized).catch((e) => ({ hops: [], error: e.message }))) : Promise.resolve(null),
  ]);
  const intel = domainRun.value;
  const trace = traceRun?.value || null;
  const traceFindings = trace && !trace.error ? redirectFindings(trace) : [];
  const domainFind = [...intel.findings, ...traceFindings];
  const dnsFailed = intel.dns.status === 'failed';
  stages.push({
    id: 'domain', label: 'Domain intelligence', durationMs: Math.max(domainRun.durationMs, traceRun?.durationMs || 0),
    status: dnsFailed ? 'failed' : domainFind.some((f) => f.points >= 10) ? 'warning' : 'completed',
    summary: dnsFailed ? `DNS lookup unavailable (${intel.dns.error}). ${intel.dns.reason || "No domain data is available."}` : intel.dns.nonexistent ? 'Domain does not resolve.' : `DNS ${intel.dns.status === 'ok' ? 'answered' : 'unavailable'}; registration data ${intel.registration.status === 'ok' ? 'found' : 'unavailable'}.`,
    details: { dns: intel.dns, registration: intel.registration, tls: intel.tls, redirects: trace ? trace : { status: 'not_run', reason: 'Live redirect trace was not requested.' } },
  });

  const rep = reputationStage(repRun.value);
  stages.push({ ...rep, durationMs: repRun.durationMs });

  const findings = [...structure.findings, ...domainFind];
  const ran = [{ id: 'structure', label: 'URL structure analysis' }];
  const notRun = [];
  (intel.dns.status === 'ok' ? ran : notRun).push({ id: 'dns', label: 'DNS lookup', reason: intel.dns.reason || intel.dns.error });
  (intel.registration.status === 'ok' ? ran : notRun).push({ id: 'registration', label: 'Registration (RDAP)', reason: intel.registration.reason });
  (intel.tls.status === 'ok' ? ran : notRun).push({ id: 'tls', label: 'TLS certificate', reason: intel.tls.reason });
  (trace && !trace.error ? ran : notRun).push({ id: 'redirects', label: 'Redirect trace', reason: trace?.error || 'Live checks were not requested.' });
  for (const t of repRun.value) (t.status === 'checked' ? ran : notRun).push({ id: t.provider, label: t.label, reason: t.detail });

  const assessment = assess({ findings, threatIntel: repRun.value, ran, notRun });
  const recommendations = buildRecommendations({ level: assessment.level, findings, threatIntel: repRun.value });
  const real = findings.filter((f) => f.severity !== 'info');
  stages.push({ id: 'findings', label: 'Security findings', status: real.some((f) => f.points >= 10) ? 'warning' : 'completed', durationMs: 0, summary: `${real.length} finding(s) across structure, domain and reputation.`, details: { count: real.length } });
  stages.push({ id: 'assessment', label: 'Final assessment', status: assessment.level === 'low' ? 'completed' : 'warning', durationMs: 0, summary: `${assessment.label} (score ${assessment.score}/100, ${assessment.confidence} coverage).`, details: { score: assessment.score, level: assessment.level } });

  return { type: 'url', target: normalized, host, assessment, stages, findings, recommendations, threatIntel: repRun.value };
}

function buildDomainGraph(host, intel, threatIntel) {
  const nodes = [{ id: 'domain', label: host, kind: 'domain', detail: 'Investigated domain' }];
  const edges = [];
  const add = (id, label, kind, detail, edgeLabel) => { nodes.push({ id, label, kind, detail }); edges.push({ source: 'domain', target: id, label: edgeLabel }); };
  const d = intel.dns;
  if (d.status === 'ok') {
    d.a.slice(0, 6).forEach((ip, i) => add(`a${i}`, ip, 'ip', 'IPv4 address', 'A'));
    d.aaaa.slice(0, 4).forEach((ip, i) => add(`aaaa${i}`, ip, 'ip', 'IPv6 address', 'AAAA'));
    d.ns.slice(0, 6).forEach((n, i) => add(`ns${i}`, n, 'nameserver', 'Authoritative name server', 'NS'));
    d.mx.slice(0, 5).forEach((m, i) => add(`mx${i}`, m.exchange, 'mail', `Mail exchanger (priority ${m.priority})`, 'MX'));
  }
  if (intel.tls.status === 'ok') add('tls', intel.tls.data.issuer || 'Unknown issuer', 'certificate', `Certificate issuer. Valid until ${intel.tls.data.validTo || 'unknown'}.`, 'TLS');
  if (intel.registration.status === 'ok' && intel.registration.data.registrar) add('registrar', intel.registration.data.registrar, 'registrar', 'Registrar from RDAP', 'registered via');
  threatIntel.filter((t) => t.verdict === 'flagged').forEach((t) => add(`ti-${t.provider}`, t.label, 'threat', t.detail, 'flagged by'));
  return { nodes, edges };
}

export async function investigateDomain(rawDomain, { active = false } = {}, cfg, services = defaultServices) {
  const host = normalizeDomain(rawDomain);
  if (!host) throw new HttpError(400, 'Enter a valid domain name such as example.com. IP addresses are not supported here.', 'INVALID_DOMAIN');
  const doActive = Boolean(active && cfg.allowActiveChecks);
  const url = new URL(`https://${host}/`);
  const structure = analyzeUrlStructure(url);
  const [intel, threatIntel] = await Promise.all([services.gatherDomainIntel(host, { active: doActive, cfg }), services.checkThreatIntel(url.href, cfg)]);
  const findings = [...structure.findings.filter((f) => !['no_https', 'https_note', 'very_long', 'long_url', 'heavy_encoding', 'redirect_param', 'executable', 'userinfo', 'odd_port', 'brand_in_path'].includes(f.id)), ...intel.findings];
  const ran = [{ id: 'structure', label: 'Domain structure analysis' }];
  const notRun = [];
  (intel.dns.status === 'ok' ? ran : notRun).push({ id: 'dns', label: 'DNS lookup', reason: intel.dns.error || intel.dns.reason });
  (intel.registration.status === 'ok' ? ran : notRun).push({ id: 'registration', label: 'Registration (RDAP)', reason: intel.registration.reason });
  (intel.tls.status === 'ok' ? ran : notRun).push({ id: 'tls', label: 'TLS certificate', reason: intel.tls.reason });
  for (const t of threatIntel) (t.status === 'checked' ? ran : notRun).push({ id: t.provider, label: t.label, reason: t.detail });
  const assessment = assess({ findings, threatIntel, ran, notRun });
  return {
    type: 'domain', target: host, host, assessment, findings, threatIntel,
    recommendations: buildRecommendations({ level: assessment.level, findings, threatIntel, type: 'domain' }),
    structure: structure.parsed, dns: intel.dns, registration: intel.registration, tls: intel.tls,
    graph: buildDomainGraph(host, intel, threatIntel),
    activeChecksPerformed: doActive,
  };
}

export const isIpHost = (h) => net.isIP(h) > 0;

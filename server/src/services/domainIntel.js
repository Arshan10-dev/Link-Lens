import dns from 'node:dns/promises';
import net from 'node:net';
import { domainToASCII } from 'node:url';
import { parse as parseTld } from 'tldts';
import { fetchCertificate } from '../security/safeFetch.js';

const HOST_RE = /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
export const normalizeDomain = (input) => {
  if (typeof input !== 'string') return null;
  let s = input.trim().toLowerCase();
  try {
    if (/^https?:\/\//.test(s)) s = new URL(s).hostname;
  } catch {
    return null;
  }
  s = domainToASCII(s.replace(/\.$/, ''));
  return HOST_RE.test(s) && !net.isIP(s) ? s : null;
};

const CONTROL_DOMAIN = 'example.com';
const resolver = new dns.Resolver({ timeout: 3000, tries: 2 });
async function lookupType(fn) {
  try {
    return { status: 'ok', data: await fn() };
  } catch (e) {
    if (['ENODATA', 'ENOTFOUND', 'ENOENT'].includes(e.code)) return { status: 'none', code: e.code, data: [] };
    return { status: 'failed', error: e.code || e.message, data: [] };
  }
}

export async function resolveDns(host, r = resolver) {
  const [a, aaaa, ns, mx, txt, caa, dmarc] = await Promise.all([
    lookupType(() => r.resolve4(host)),
    lookupType(() => r.resolve6(host)),
    lookupType(() => r.resolveNs(host)),
    lookupType(() => r.resolveMx(host)),
    lookupType(async () => (await r.resolveTxt(host)).map((x) => x.join(''))),
    lookupType(() => r.resolveCaa(host)),
    lookupType(async () => (await r.resolveTxt(`_dmarc.${host}`)).map((x) => x.join(''))),
  ]);
  const all = [a, aaaa, ns, mx, txt, caa, dmarc];
  const failed = all.filter((x) => x.status === 'failed');
  let nonexistent = [a, aaaa, ns].every((x) => x.status === 'none' && x.code === 'ENOTFOUND');
  if (nonexistent) {
    // A broken resolver also answers ENOTFOUND. Only claim "does not exist" if a control domain resolves.
    const control = await lookupType(() => r.resolve4(CONTROL_DOMAIN));
    if (control.status !== 'ok' || !control.data.length) {
      return { status: 'failed', error: 'RESOLVER_UNAVAILABLE', reason: 'The server could not reach a working DNS resolver, so DNS results are unavailable. This says nothing about the domain itself.', nonexistent: false, a: [], aaaa: [], ns: [], mx: [], txt: [], caa: [], spf: null, dmarc: null, partialFailures: [] };
    }
  }
  return {
    status: failed.length === all.length ? 'failed' : 'ok',
    error: failed.length === all.length ? failed[0].error : undefined,
    nonexistent,
    a: a.data, aaaa: aaaa.data, ns: ns.data, mx: mx.data.sort((x, y) => x.priority - y.priority), txt: txt.data, caa: caa.data,
    spf: txt.data.find((t) => /^v=spf1\b/i.test(t)) || null,
    dmarc: dmarc.data.find((t) => /^v=DMARC1\b/i.test(t)) || null,
    partialFailures: failed.map((x) => x.error),
  };
}

export async function lookupRdap(host, { fetchImpl = fetch, enabled = true } = {}) {
  if (!enabled) return { status: 'not_run', reason: 'RDAP lookups are disabled on this server (RDAP_ENABLED=false).' };
  const domain = parseTld(host).domain;
  if (!domain) return { status: 'unavailable', reason: 'No registrable domain could be determined.' };
  try {
    const res = await fetchImpl(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { headers: { Accept: 'application/rdap+json' }, signal: AbortSignal.timeout(7000) });
    if (res.status === 404) return { status: 'unavailable', reason: 'The registry returned no RDAP record for this domain.' };
    if (!res.ok) return { status: 'failed', reason: `RDAP service answered with HTTP ${res.status}.` };
    const j = await res.json();
    const ev = (name) => j.events?.find((e) => e.eventAction === name)?.eventDate || null;
    const registrar = j.entities?.find((e) => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3] || null;
    const registeredAt = ev('registration');
    return {
      status: 'ok',
      data: {
        domain, registeredAt, expiresAt: ev('expiration'), updatedAt: ev('last changed'), registrar, statuses: j.status || [],
        nameservers: (j.nameservers || []).map((n) => String(n.ldhName || '').toLowerCase()).filter(Boolean),
        ageDays: registeredAt ? Math.floor((Date.now() - new Date(registeredAt).getTime()) / 86400000) : null,
      },
    };
  } catch (e) {
    return { status: 'failed', reason: `RDAP lookup failed (${e.name === 'TimeoutError' ? 'timeout' : e.message}).` };
  }
}

export async function lookupTls(host, deps = {}) {
  try {
    return { status: 'ok', data: await (deps.fetchCertificate || fetchCertificate)(host) };
  } catch (e) {
    return { status: 'failed', reason: `TLS handshake failed (${e.code || e.message}).` };
  }
}

const F = (id, severity, points, title, explanation, evidence) => ({ id, stage: 'domain', severity, points, title, explanation, evidence });

export function domainFindings({ dns: d, registration: r, tls: t }) {
  const out = [];
  if (d?.status === 'ok' && d.nonexistent) out.push(F('nxdomain', 'low', 10, 'Domain does not exist in DNS', 'No address or name-server records were found. The site may be taken down, mistyped or not yet live.', {}));
  if (r?.status === 'ok' && r.data.ageDays !== null) {
    if (r.data.ageDays < 30) out.push(F('new_domain', 'high', 25, 'Domain registered very recently', `Registered ${r.data.ageDays} day(s) ago. Many phishing domains are used within weeks of registration.`, { registeredAt: r.data.registeredAt, ageDays: r.data.ageDays }));
    else if (r.data.ageDays < 90) out.push(F('young_domain', 'medium', 12, 'Domain is less than 90 days old', 'Young domains deserve extra scrutiny, though many legitimate sites are new.', { registeredAt: r.data.registeredAt, ageDays: r.data.ageDays }));
  }
  if (t?.status === 'ok') {
    const c = t.data;
    if (!c.authorized) out.push(F('tls_invalid', 'high', 20, 'TLS certificate failed validation', `The certificate is not trusted: ${c.authorizationError || 'unknown reason'}.`, { error: c.authorizationError }));
    if (c.validFrom && Date.now() - new Date(c.validFrom).getTime() < 3 * 86400000) out.push(F('fresh_cert', 'info', 0, 'Certificate issued within the last 3 days', 'Fresh certificates are normal for new deployments and for phishing kits alike. Informational only.', { validFrom: c.validFrom }));
    if (c.validTo && new Date(c.validTo).getTime() < Date.now()) out.push(F('tls_expired', 'medium', 12, 'TLS certificate has expired', 'Legitimate services keep certificates current.', { validTo: c.validTo }));
  }
  return out;
}

export async function gatherDomainIntel(host, { active = false, cfg = {}, deps = {} } = {}) {
  const isIp = net.isIP(host.replace(/^\[|\]$/g, '')) > 0;
  if (isIp) {
    const na = { status: 'unavailable', reason: 'The link uses a raw IP address, so DNS and registration data do not apply.' };
    return { dns: na, registration: na, tls: { status: 'not_run', reason: 'Live checks are skipped for raw IP addresses.' }, findings: [] };
  }
  const [d, r, t] = await Promise.all([
    (deps.resolveDns || resolveDns)(host),
    (deps.lookupRdap || lookupRdap)(host, { enabled: cfg.rdapEnabled !== false }),
    active ? lookupTls(host, deps) : Promise.resolve({ status: 'not_run', reason: 'Live TLS check was not requested. Enable live checks to include it.' }),
  ]);
  const findings = domainFindings({ dns: d, registration: r, tls: t });
  return { dns: d, registration: r, tls: t, findings };
}

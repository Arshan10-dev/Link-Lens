import { describe, it, expect } from 'vitest';
import { normalizeUserUrl, analyzeUrlStructure, UrlInputError } from '../src/services/urlAnalyzer.js';
import { assess, levelFor, CAVEAT } from '../src/services/scoring.js';
import { checkThreatIntel } from '../src/services/threatIntel.js';
import { normalizeDomain, resolveDns } from '../src/services/domainIntel.js';

const analyze = (u) => analyzeUrlStructure(normalizeUserUrl(u).url);
const ids = (r) => r.findings.map((f) => f.id);
const score = (r) => r.findings.reduce((s, f) => s + f.points, 0);

describe('normalizeUserUrl', () => {
  it('accepts bare hosts and assumes https', () => {
    const n = normalizeUserUrl('example.com/path');
    expect(n.normalized).toBe('https://example.com/path');
    expect(n.assumedScheme).toBe(true);
  });
  it('accepts host:port', () => expect(normalizeUserUrl('example.com:8080/x').url.port).toBe('8080'));
  it.each(['javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'ftp://example.com', ''])('rejects %s', (u) => expect(() => normalizeUserUrl(u)).toThrow(UrlInputError));
  it('rejects whitespace, single-label hosts and over-long input', () => {
    expect(() => normalizeUserUrl('http://a b.com')).toThrow(UrlInputError);
    expect(() => normalizeUserUrl('http://intranet/')).toThrow(UrlInputError);
    expect(() => normalizeUserUrl(`http://example.com/${'a'.repeat(2100)}`)).toThrow(UrlInputError);
  });
});

describe('analyzeUrlStructure', () => {
  it('finds few indicators on an ordinary URL and never awards points for HTTPS', () => {
    const r = analyze('https://www.wikipedia.org/wiki/Phishing');
    expect(score(r)).toBeLessThan(20);
    expect(ids(r)).toContain('https_note');
    expect(r.findings.find((f) => f.id === 'https_note').points).toBe(0);
  });
  it('does not flag legitimate brand domains', () => {
    for (const u of ['https://www.paypal.com/signin', 'https://accounts.google.com/login', 'https://www.amazon.in/', 'https://login.microsoftonline.com/']) expect(ids(analyze(u))).not.toContain('brand_in_domain');
  });
  it('flags brand names on unrelated domains', () => {
    const r = analyze('https://paypal-secure-login.xyz/verify/account');
    expect(ids(r)).toEqual(expect.arrayContaining(['brand_in_domain', 'keywords', 'risky_tld']));
    expect(score(r)).toBeGreaterThanOrEqual(45);
  });
  it('flags subdomain tricks', () => expect(ids(analyze('https://paypal.com.account-check.example.net/login'))).toContain('brand_in_domain'));
  it('flags typosquats and digit substitutions', () => {
    expect(ids(analyze('https://paypa1.com/'))).toContain('typosquat');
    expect(ids(analyze('https://micros0ft.com/'))).toContain('typosquat');
  });
  it('flags userinfo tricks, raw IPs, punycode, shorteners, open redirects and executables', () => {
    expect(ids(analyze('https://paypal.com@evil.example.org/'))).toContain('userinfo');
    expect(ids(analyze('http://185.12.4.9/login'))).toEqual(expect.arrayContaining(['ip_host', 'no_https']));
    expect(ids(analyze('https://xn--pypal-4ve.com/'))).toContain('punycode');
    expect(ids(analyze('https://bit.ly/3abcd'))).toContain('shortener');
    expect(ids(analyze('https://site.example.com/out?url=https://evil.example.org'))).toContain('redirect_param');
    expect(ids(analyze('https://cdn.example.com/invoice.exe'))).toContain('executable');
  });
});

describe('scoring', () => {
  it('maps thresholds to levels', () => {
    expect([0, 19, 20, 44, 45, 69, 70, 100].map(levelFor)).toEqual(['low', 'low', 'moderate', 'moderate', 'high', 'high', 'critical', 'critical']);
  });
  it('never calls a clean result safe and always carries the caveat', () => {
    const a = assess({ findings: [], threatIntel: [], ran: [], notRun: [] });
    expect(a.level).toBe('low');
    expect(a.confidence).toBe('limited');
    expect(a.label.toLowerCase()).not.toContain('safe');
    expect(a.summary).toMatch(/not confirmation/i);
    expect(a.caveat).toBe(CAVEAT);
  });
  it('lets a threat-intelligence match set a floor', () => {
    expect(assess({ findings: [], threatIntel: [{ label: 'X', verdict: 'flagged', status: 'checked' }] }).score).toBe(75);
    expect(assess({ findings: [], threatIntel: [{ label: 'X', verdict: 'flagged' }, { label: 'Y', verdict: 'flagged' }] }).score).toBe(90);
  });
});

describe('threat intel honesty', () => {
  it('reports unconfigured providers as not run, never as clean', async () => {
    const r = await checkThreatIntel('https://example.com/', { keys: {} }, () => { throw new Error('must not be called'); });
    expect(r.every((x) => x.status === 'not_configured' && x.verdict === null)).toBe(true);
  });
  it('reports provider failures as failed, not as clean', async () => {
    const r = await checkThreatIntel('https://example.com/', { keys: { safeBrowsing: 'k' } }, async () => ({ ok: false, status: 500 }));
    expect(r.find((x) => x.provider === 'safeBrowsing')).toMatchObject({ status: 'failed', verdict: null });
  });
  it('parses a Safe Browsing match and an empty answer differently', async () => {
    const hit = await checkThreatIntel('https://x.test/', { keys: { safeBrowsing: 'k' } }, async () => ({ ok: true, json: async () => ({ matches: [{ threatType: 'SOCIAL_ENGINEERING' }] }) }));
    expect(hit.find((x) => x.provider === 'safeBrowsing').verdict).toBe('flagged');
    const none = await checkThreatIntel('https://x.test/', { keys: { safeBrowsing: 'k' } }, async () => ({ ok: true, json: async () => ({}) }));
    expect(none.find((x) => x.provider === 'safeBrowsing').verdict).toBe('no_match');
  });
});

describe('normalizeDomain', () => {
  it('accepts domains and URLs, rejects IPs and junk', () => {
    expect(normalizeDomain('Example.COM')).toBe('example.com');
    expect(normalizeDomain('https://sub.example.com/x')).toBe('sub.example.com');
    expect(normalizeDomain('1.2.3.4')).toBeNull();
    expect(normalizeDomain('not a domain')).toBeNull();
    expect(normalizeDomain('-bad.com')).toBeNull();
  });
});

describe('resolveDns honesty', () => {
  const enotfound = () => Promise.reject(Object.assign(new Error('x'), { code: 'ENOTFOUND' }));
  const fake = (control) => ({
    resolve4: (h) => (h === 'example.com' ? control() : enotfound()),
    resolve6: enotfound, resolveNs: enotfound, resolveMx: enotfound, resolveTxt: enotfound, resolveCaa: enotfound,
  });
  it('claims a domain does not exist only when a control lookup proves the resolver works', async () => {
    const r = await resolveDns('nope.test', fake(() => Promise.resolve(['93.184.216.34'])));
    expect(r).toMatchObject({ status: 'ok', nonexistent: true });
  });
  it('reports the resolver as unavailable, not the domain as missing, when the control lookup also fails', async () => {
    const r = await resolveDns('wikipedia.org', fake(enotfound));
    expect(r).toMatchObject({ status: 'failed', error: 'RESOLVER_UNAVAILABLE', nonexistent: false });
  });
});

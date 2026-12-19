import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMemoryRepo } from '../src/repos/memoryRepo.js';
import { loadConfig } from '../src/config/index.js';

const cfg = { ...loadConfig({}), jwtSecret: 'x'.repeat(40), bcryptRounds: 4, rateLimit: false, clientOrigins: ['http://localhost:5173'] };
const stubServices = {
  gatherDomainIntel: async (host, { active }) => ({
    dns: { status: 'ok', nonexistent: false, a: ['93.184.216.34'], aaaa: [], ns: ['ns1.example.net'], mx: [], txt: [], caa: [], spf: null, dmarc: null },
    registration: { status: 'unavailable', reason: 'stub: no RDAP' },
    tls: active ? { status: 'ok', data: { subject: host, issuer: 'Test CA', validFrom: '2025-01-01T00:00:00Z', validTo: '2030-01-01T00:00:00Z', altNames: [host], authorized: true, authorizationError: null, protocol: 'TLSv1.3', ip: '93.184.216.34' } } : { status: 'not_run', reason: 'not requested' },
    findings: [],
  }),
  checkThreatIntel: async () => [{ provider: 'safeBrowsing', label: 'Google Safe Browsing', status: 'not_configured', verdict: null, detail: 'No API key configured.' }],
  traceRedirects: async (u) => ({ hops: [{ url: u, status: 200 }], finalUrl: u, truncated: false }),
};

let app;
let token;
const auth = () => ({ Authorization: `Bearer ${token}` });
async function register(email = 'ana@example.org') {
  const r = await request(app).post('/api/auth/register').send({ name: 'Ana', email, password: 'correct-horse-battery' });
  return r.body.token;
}

beforeEach(async () => {
  app = createApp({ repo: createMemoryRepo(), cfg, services: stubServices });
  token = await register();
});

describe('auth', () => {
  it('registers, logs in and returns the profile', async () => {
    const l = await request(app).post('/api/auth/login').send({ email: 'ANA@example.org', password: 'correct-horse-battery' });
    expect(l.status).toBe(200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${l.body.token}`);
    expect(me.body.user).toMatchObject({ name: 'Ana', email: 'ana@example.org' });
    expect(JSON.stringify(l.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });
  it('validates input and rejects duplicates and wrong passwords', async () => {
    expect((await request(app).post('/api/auth/register').send({ name: 'x', email: 'bad', password: 'short' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.org', password: 'correct-horse-battery' })).status).toBe(409);
    expect((await request(app).post('/api/auth/login').send({ email: 'ana@example.org', password: 'wrong-password-1' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'nobody@example.org', password: 'wrong-password-1' })).status).toBe(401);
  });
  it('rejects missing, malformed and tampered tokens', async () => {
    expect((await request(app).get('/api/investigations')).status).toBe(401);
    expect((await request(app).get('/api/investigations').set('Authorization', 'Bearer abc')).status).toBe(401);
    expect((await request(app).get('/api/investigations').set('Authorization', `Bearer ${token.slice(0, -3)}xyz`)).status).toBe(401);
  });
  it('changes the password only with the correct current password', async () => {
    expect((await request(app).post('/api/auth/password').set(auth()).send({ currentPassword: 'nope-nope-nope', newPassword: 'another-long-password' })).status).toBe(400);
    expect((await request(app).post('/api/auth/password').set(auth()).send({ currentPassword: 'correct-horse-battery', newPassword: 'another-long-password' })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: 'ana@example.org', password: 'another-long-password' })).status).toBe(200);
  });
});

describe('url investigation', () => {
  it('returns real stage results, marks unavailable checks honestly and persists', async () => {
    const r = await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://paypal-secure-login.xyz/verify' });
    expect(r.status).toBe(201);
    const inv = r.body.investigation;
    expect(inv.stages.map((s) => s.id)).toEqual(['submitted', 'structure', 'domain', 'reputation', 'findings', 'assessment']);
    expect(inv.stages.find((s) => s.id === 'reputation').status).toBe('unavailable');
    expect(inv.stages.find((s) => s.id === 'structure').status).toBe('warning');
    expect(['high', 'critical']).toContain(inv.assessment.level);
    expect(inv.assessment.coverage.notRun.map((n) => n.id)).toContain('safeBrowsing');
    expect(inv.stages.find((s) => s.id === 'domain').details.redirects.status).toBe('not_run');
    const g = await request(app).get(`/api/investigations/${inv.id}`).set(auth());
    expect(g.body.investigation.findings.length).toBe(inv.findings.length);
  });
  it('only performs live checks when requested', async () => {
    const r = await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://example.com/', activeChecks: true });
    const d = r.body.investigation.stages.find((s) => s.id === 'domain').details;
    expect(d.tls.status).toBe('ok');
    expect(d.redirects.hops).toHaveLength(1);
  });
  it('rejects unsafe or invalid input with clear messages', async () => {
    for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'http://intranet/', '']) {
      const r = await request(app).post('/api/investigations/url').set(auth()).send({ url });
      expect(r.status).toBe(400);
      expect(r.body.error.message).toBeTruthy();
    }
  });
  it('isolates data between users', async () => {
    const r = await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://example.com/' });
    const other = await register('bob@example.org');
    const h = { Authorization: `Bearer ${other}` };
    expect((await request(app).get(`/api/investigations/${r.body.investigation.id}`).set(h)).status).toBe(404);
    expect((await request(app).delete(`/api/investigations/${r.body.investigation.id}`).set(h)).status).toBe(404);
    expect((await request(app).get('/api/investigations').set(h)).body.total).toBe(0);
  });
});

describe('domain, email, history, dashboard, reports', () => {
  it('builds a domain graph only from returned data', async () => {
    const r = await request(app).post('/api/investigations/domain').set(auth()).send({ domain: 'Example.com' });
    expect(r.status).toBe(201);
    const labels = r.body.investigation.graph.nodes.map((n) => n.label);
    expect(labels).toEqual(expect.arrayContaining(['example.com', '93.184.216.34', 'ns1.example.net']));
    expect(labels).not.toContain('Test CA');
    expect(r.body.investigation.registration.status).toBe('unavailable');
    expect((await request(app).post('/api/investigations/domain').set(auth()).send({ domain: '10.0.0.1' })).status).toBe(400);
  });
  it('analyses emails and keeps history, review status and filters', async () => {
    const e = await request(app).post('/api/investigations/email').set(auth()).send({ raw: 'From: "Bank" <a@scam.example>\r\nReply-To: b@other.example\r\nSubject: Urgent\r\n\r\nVerify your account immediately.' });
    expect(e.status).toBe(201);
    const id = e.body.investigation.id;
    const list = await request(app).get('/api/investigations?type=email').set(auth());
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].result).toBeUndefined();
    const p = await request(app).patch(`/api/investigations/${id}`).set(auth()).send({ reviewStatus: 'reviewed', notes: 'Confirmed phishing' });
    expect(p.body.investigation.reviewStatus).toBe('reviewed');
    expect((await request(app).get('/api/investigations?q=scam').set(auth())).body.total).toBe(1);
    expect((await request(app).get('/api/investigations?level=bogus').set(auth())).status).toBe(400);
  });
  it('computes dashboard figures from stored investigations; empty for a new account', async () => {
    const empty = await request(app).get('/api/dashboard').set(auth());
    expect(empty.body.totals).toEqual({ investigations: 0, highRisk: 0, needsReview: 0 });
    await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://paypal-secure-login.xyz/verify' });
    await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://example.com/' });
    const d = (await request(app).get('/api/dashboard').set(auth())).body;
    expect(d.totals.investigations).toBe(2);
    expect(d.totals.highRisk).toBe(1);
    expect(d.byLevel.low + d.byLevel.moderate + d.byLevel.high + d.byLevel.critical).toBe(2);
    expect(d.recentDomains.length).toBe(2);
  });
  it('exports reports as markdown including the caveat', async () => {
    const r = await request(app).post('/api/investigations/url').set(auth()).send({ url: 'https://example.com/' });
    const md = await request(app).get(`/api/reports/investigations/${r.body.investigation.id}`).set(auth());
    expect(md.status).toBe(200);
    expect(md.text).toMatch(/# LinkLens report/);
    expect(md.text).toMatch(/not guarantees/);
    expect((await request(app).get('/api/reports/summary?days=7').set(auth())).body.total).toBe(1);
  });
  it('rejects malformed investigation ids', async () => {
    expect((await request(app).get('/api/investigations/not-an-id').set(auth())).status).toBe(404);
    expect((await request(app).get('/api/investigations/%7B%22%24ne%22%3A1%7D').set(auth())).status).toBe(404);
  });
});

describe('lab api', () => {
  it('serves scenarios without answers and stores progress', async () => {
    const list = await request(app).get('/api/lab/scenarios').set(auth());
    expect(list.body.scenarios.length).toBeGreaterThanOrEqual(5);
    const s = await request(app).get('/api/lab/scenarios/payroll-update').set(auth());
    expect(JSON.stringify(s.body)).not.toMatch(/redFlag|verdict/);
    const sub = await request(app).post('/api/lab/scenarios/payroll-update/submit').set(auth()).send({ verdict: 'phishing', flagged: ['sender', 'urgency', 'link', 'greeting'] });
    expect(sub.body.result.score).toBe(100);
    const again = await request(app).get('/api/lab/scenarios').set(auth());
    expect(again.body.scenarios.find((x) => x.id === 'payroll-update').progress).toMatchObject({ attempts: 1, bestScore: 100, completed: true });
    expect((await request(app).post('/api/lab/scenarios/payroll-update/submit').set(auth()).send({ verdict: 'maybe', flagged: [] })).status).toBe(400);
  });
});

describe('database failures are explained, not hidden', () => {
  it('maps a MongoDB permission error to a clear 503 instead of a bare 500', async () => {
    const repo = createMemoryRepo();
    repo.findUserByEmail = async () => null;
    repo.createUser = async () => { throw Object.assign(new Error('not authorized on linklens to execute command insert'), { name: 'MongoServerError', code: 13 }); };
    const a = createApp({ repo, cfg, services: stubServices });
    const r = await request(a).post('/api/auth/register').send({ name: 'Ana', email: 'x@example.org', password: 'correct-horse-battery' });
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe('DATABASE_ERROR');
    expect(r.body.error.message).toMatch(/Read and write/);
  });
  it('reports database state in /api/health', async () => {
    const repo = createMemoryRepo();
    repo.ping = async () => { throw new Error('down'); };
    const r = await request(createApp({ repo, cfg, services: stubServices })).get('/api/health');
    expect(r.status).toBe(503);
    expect(r.body).toMatchObject({ status: 'degraded', db: 'down' });
  });
});

describe('platform', () => {
  it('exposes health and integration status without secrets', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    const i = await request(app).get('/api/integrations');
    expect(JSON.stringify(i.body)).not.toMatch(/key"|secret/i);
    expect(i.body.providers.every((p) => typeof p.configured === 'boolean')).toBe(true);
  });
  it('sets security headers, blocks foreign origins and handles bad JSON', async () => {
    const h = await request(app).get('/api/health');
    expect(h.headers['x-content-type-options']).toBe('nosniff');
    expect(h.headers['x-powered-by']).toBeUndefined();
    expect((await request(app).get('/api/health').set('Origin', 'https://evil.example')).status).toBe(403);
    expect((await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad')).status).toBe(400);
  });
});

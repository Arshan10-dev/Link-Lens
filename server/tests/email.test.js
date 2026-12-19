import { describe, it, expect } from 'vitest';
import { analyzeEmail } from '../src/services/emailAnalyzer.js';
import { gradeScenario, SCENARIOS, publicScenario } from '../src/services/labScenarios.js';

const phish = [
  'From: "PayPal Support" <service@paypa1-alerts.example>',
  'Reply-To: collect@freemail.example',
  'To: you@corp.example',
  'Subject: Urgent: verify your account',
  'Authentication-Results: mx.corp.example; spf=fail smtp.mailfrom=paypa1-alerts.example; dkim=none; dmarc=fail header.from=paypa1-alerts.example',
  'Content-Type: text/html; charset=utf-8',
  '',
  '<p>Dear customer,</p><p>Your account will be suspended within 24 hours. <a href="https://secure-paypa1-alerts.example/login">https://www.paypal.com/signin</a></p><script>alert(1)</script>',
].join('\r\n');

describe('analyzeEmail', () => {
  it('detects mismatches, authentication failures, phrases and deceptive links', async () => {
    const r = await analyzeEmail(phish);
    const ids = r.findings.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['reply_to_mismatch', 'display_name_brand', 'spf_fail', 'dmarc_fail', 'link_text_mismatch', 'phrase_urgency', 'phrase_generic']));
    expect(r.auth).toMatchObject({ supplied: true, spf: 'fail', dmarc: 'fail', dkim: 'none' });
    expect(['high', 'critical']).toContain(r.assessment.level);
    expect(r.comparison.mismatches).toContain('replyTo');
  });
  it('produces highlight offsets that match the plain-text body', async () => {
    const r = await analyzeEmail(phish);
    expect(r.highlights.length).toBeGreaterThan(0);
    for (const h of r.highlights) expect(r.body.text.slice(h.start, h.end)).toBe(h.text);
    const sorted = [...r.highlights].sort((a, b) => a.start - b.start);
    sorted.slice(1).forEach((h, i) => expect(h.start).toBeGreaterThanOrEqual(sorted[i].end));
  });
  it('never includes executable markup in the extracted text', async () => {
    const r = await analyzeEmail(phish);
    expect(r.body.text).not.toMatch(/<script|alert\(1\)/i);
  });
  it('states that authentication results were not supplied when headers are absent', async () => {
    const r = await analyzeEmail('From: a@example.org\r\nSubject: hello\r\n\r\nSee you at lunch.');
    expect(r.auth.supplied).toBe(false);
    expect(r.findings.some((f) => f.id === 'auth_not_supplied')).toBe(true);
    expect(r.assessment.coverage.notRun.some((n) => n.id === 'auth')).toBe(true);
  });
  it('flags risky attachments', async () => {
    const raw = ['From: a@example.org', 'Subject: invoice', 'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary=B', '', '--B', 'Content-Type: text/plain', '', 'Please see attached.', '--B', 'Content-Type: application/octet-stream; name="invoice.pdf.exe"', 'Content-Disposition: attachment; filename="invoice.pdf.exe"', 'Content-Transfer-Encoding: base64', '', 'TVqQAAMAAAA=', '--B--', ''].join('\r\n');
    const r = await analyzeEmail(raw);
    expect(r.findings.map((f) => f.id)).toContain('risky_attachment');
    expect(r.attachments[0].risk).toBe('high');
  });
});

describe('phishing lab', () => {
  it('never leaks answers in the public scenario payload', () => {
    for (const s of SCENARIOS) {
      const json = JSON.stringify(publicScenario(s));
      expect(json).not.toMatch(/redFlag|explanation|verdict|debrief/);
      expect(publicScenario(s).simulation).toBe(true);
    }
  });
  it('grades verdict and evidence, penalising false alarms', () => {
    const s = SCENARIOS.find((x) => x.id === 'payroll-update');
    const perfect = gradeScenario(s, { verdict: 'phishing', flagged: ['sender', 'greeting', 'urgency', 'link'] });
    expect(perfect.score).toBe(100);
    expect(perfect.passed).toBe(true);
    const wrong = gradeScenario(s, { verdict: 'legitimate', flagged: [] });
    expect(wrong.passed).toBe(false);
    const noisy = gradeScenario(s, { verdict: 'phishing', flagged: ['sender', 'greeting', 'urgency', 'link', 'time', 'signature'] });
    expect(noisy.score).toBeLessThan(100);
  });
  it('rewards not over-flagging a legitimate message', () => {
    const s = SCENARIOS.find((x) => x.id === 'credit-union-legit');
    expect(gradeScenario(s, { verdict: 'legitimate', flagged: [] }).score).toBe(100);
    expect(gradeScenario(s, { verdict: 'phishing', flagged: ['sender', 'time'] }).passed).toBe(false);
  });
});

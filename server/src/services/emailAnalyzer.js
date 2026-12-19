import { simpleParser } from 'mailparser';
import { parse as parseTld } from 'tldts';
import { BRANDS, isLegitForBrand } from './brands.js';
import { analyzeUrlStructure } from './urlAnalyzer.js';
import { assess, buildRecommendations } from './scoring.js';

export const MAX_EMAIL_BYTES = 500_000;

const PHRASES = [
  { id: 'urgency', category: 'Urgency', severity: 'medium', title: 'Pressure to act quickly', explanation: 'Scammers create urgency so you act before thinking or checking.', re: /\b(immediately|urgent(ly)?|act now|final notice|last warning|within \d+ (hours?|minutes?)|expires? (today|soon)|account (will be |has been )?(suspended|closed|locked|disabled|limited))\b/gi },
  { id: 'credentials', category: 'Credential request', severity: 'high', title: 'Asks you to confirm credentials', explanation: 'Legitimate organisations do not ask you to verify passwords or logins through an email link.', re: /\b(verify your (account|identity|password|email|details)|confirm your (password|credentials|login|identity|account)|enter your (password|pin|otp|code)|log ?in to (continue|restore|unlock|verify)|update your (payment|billing|account) (details|information))\b/gi },
  { id: 'payment', category: 'Payment pressure', severity: 'high', title: 'Unusual payment request', explanation: 'Requests for wire transfers, gift cards, crypto or changed bank details are hallmarks of fraud.', re: /\b(wire transfer|gift cards?|bitcoin|crypto(currency)?|bank details|change (of )?(bank|payment) details|payment (failed|declined|overdue)|outstanding (invoice|balance))\b/gi },
  { id: 'fear', category: 'Threat', severity: 'medium', title: 'Threat or fear language', explanation: 'Threats of penalties, legal action or compromise are used to rush decisions.', re: /\b(legal action|unauthori[sz]ed (login|access|transaction|activity)|suspicious (activity|sign[- ]?in)|your account (was|has been) (compromised|hacked)|security alert|penalt(y|ies))\b/gi },
  { id: 'reward', category: 'Too-good offer', severity: 'medium', title: 'Unexpected reward', explanation: 'Unsolicited prizes and refunds are used as bait.', re: /\b(you (have )?won|claim your (prize|reward|refund)|lottery|congratulations!?|unclaimed (funds|refund))\b/gi },
  { id: 'secrecy', category: 'Secrecy', severity: 'medium', title: 'Request for secrecy', explanation: 'Fraudsters isolate victims by asking them to keep requests confidential.', re: /\b(keep this (confidential|private|between us)|do not (tell|share|discuss)|don'?t tell anyone)\b/gi },
  { id: 'generic', category: 'Generic greeting', severity: 'low', title: 'Impersonal greeting', explanation: 'Bulk phishing often avoids using your name.', re: /\bdear (customer|user|client|member|account holder|valued (customer|member))\b/gi },
];
const CATEGORY_POINTS = { urgency: 12, credentials: 22, payment: 22, fear: 10, reward: 10, secrecy: 10, generic: 5 };
const RISKY_EXT = /\.(exe|scr|js|vbs|bat|cmd|lnk|iso|img|jar|msi|hta|ps1|docm|xlsm|pptm)$/i;
const SOFT_EXT = /\.(html?|zip|rar|7z|svg)$/i;
const DOUBLE_EXT = /\.(pdf|docx?|xlsx?|jpe?g|png|txt)\.(exe|scr|js|bat|cmd|lnk|vbs)$/i;

const decodeEntities = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
export const htmlToText = (html) => decodeEntities(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d)\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();

const addr = (a) => {
  const v = a?.value?.[0];
  if (!v?.address) return null;
  const address = v.address.toLowerCase();
  return { name: v.name || null, address, domain: address.split('@')[1] || null, registrable: parseTld(address.split('@')[1] || '').domain || null };
};

function authResults(headerLines) {
  const get = (k) => headerLines.filter((h) => h.key === k).map((h) => h.line.replace(/\r?\n\s+/g, ' ').replace(/^[^:]+:\s*/, ''));
  const ar = get('authentication-results').join(' ; ');
  const rs = get('received-spf')[0];
  const pick = (name) => ar.match(new RegExp(`\\b${name}=(pass|fail|softfail|neutral|none|temperror|permerror|policy|hardfail)`, 'i'))?.[1]?.toLowerCase() || null;
  const spf = pick('spf') || (rs ? rs.match(/^(pass|fail|softfail|neutral|none|temperror|permerror)/i)?.[1]?.toLowerCase() : null) || null;
  const dkim = pick('dkim');
  const dmarc = pick('dmarc');
  return { supplied: Boolean(ar || rs), spf, dkim, dmarc, note: 'Results are copied from headers added by a receiving mail server. LinkLens does not re-verify signatures, and headers inserted by the sender cannot be trusted.' };
}

function extractLinks(text, html) {
  const links = new Map();
  const add = (href, label) => {
    try {
      const u = new URL(href);
      if (!['http:', 'https:'].includes(u.protocol)) return;
      if (!links.has(u.href)) links.set(u.href, { href: u.href, text: label || null });
      else if (label && !links.get(u.href).text) links.get(u.href).text = label;
    } catch { /* ignore */ }
  };
  if (html) for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) add(decodeEntities(m[1]), htmlToText(m[2]).slice(0, 200));
  for (const m of (text || '').matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) add(m[0].replace(/[.,;:!?]+$/, ''), null);
  return [...links.values()].slice(0, 30);
}

const F = (id, severity, points, title, explanation, evidence) => ({ id, stage: 'email', severity, points, title, explanation, evidence });

export async function analyzeEmail(raw) {
  const parsed = await simpleParser(raw, { skipHtmlToText: false, skipImageLinks: true });
  const headerLines = parsed.headerLines || [];
  const from = addr(parsed.from);
  const replyTo = addr(parsed.replyTo);
  const returnPath = (() => { const rp = parsed.headers.get('return-path'); const a = rp?.value?.[0]?.address; return a ? { address: a.toLowerCase(), domain: a.split('@')[1]?.toLowerCase(), registrable: parseTld(a.split('@')[1] || '').domain } : null; })();
  const html = typeof parsed.html === 'string' ? parsed.html : '';
  const text = (parsed.text || (html ? htmlToText(html) : '')).replace(/\r\n/g, '\n').slice(0, 100_000);
  const findings = [];

  const comparison = { from, replyTo, returnPath, mismatches: [] };
  if (!from) findings.push(F('no_from', 'medium', 12, 'No readable sender address', 'The From header is missing or malformed.', {}));
  if (from && replyTo && replyTo.registrable && from.registrable && replyTo.registrable !== from.registrable) {
    comparison.mismatches.push('replyTo');
    findings.push(F('reply_to_mismatch', 'high', 25, 'Reply-To points to a different domain', `Replies would go to ${replyTo.address}, not ${from.address}.`, { from: from.address, replyTo: replyTo.address }));
  }
  if (from && returnPath && returnPath.registrable && from.registrable && returnPath.registrable !== from.registrable) {
    comparison.mismatches.push('returnPath');
    findings.push(F('return_path_mismatch', 'low', 8, 'Return-Path differs from the sender domain', 'Mailing services legitimately do this, so it is only a weak signal on its own.', { from: from.address, returnPath: returnPath.address }));
  }
  if (from?.name) {
    for (const b of BRANDS) {
      if (from.name.toLowerCase().includes(b.name) && !isLegitForBrand(b, from.registrable, parseTld(from.domain).publicSuffix)) {
        findings.push(F('display_name_brand', 'high', 30, `Display name claims "${b.name}"`, `The name shown says "${from.name}" but the address belongs to ${from.registrable || from.domain}.`, { displayName: from.name, address: from.address }));
        break;
      }
    }
  }

  const auth = authResults(headerLines);
  if (!auth.supplied) findings.push(F('auth_not_supplied', 'info', 0, 'No SPF, DKIM or DMARC results in the supplied headers', 'Paste the full original message including headers to include sender-authentication results.', {}));
  if (auth.spf === 'fail' || auth.spf === 'hardfail') findings.push(F('spf_fail', 'high', 25, 'SPF check failed', 'The sending server is not authorised by the domain.', { spf: auth.spf }));
  else if (auth.spf === 'softfail') findings.push(F('spf_softfail', 'medium', 12, 'SPF soft-failed', 'The sending server is probably not authorised by the domain.', { spf: auth.spf }));
  if (auth.dkim === 'fail') findings.push(F('dkim_fail', 'high', 20, 'DKIM signature failed', 'The message was altered or the signature is invalid.', { dkim: auth.dkim }));
  if (auth.dmarc === 'fail') findings.push(F('dmarc_fail', 'high', 25, 'DMARC check failed', 'The message failed the sending domain\'s own authentication policy.', { dmarc: auth.dmarc }));

  const highlights = [];
  const taken = [];
  for (const p of PHRASES) {
    let hits = 0;
    for (const m of text.matchAll(p.re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (taken.some(([s, e]) => start < e && end > s) || highlights.length >= 80) continue;
      taken.push([start, end]);
      highlights.push({ id: `h${highlights.length + 1}`, start, end, text: m[0], category: p.category, severity: p.severity, title: p.title, explanation: p.explanation, ruleId: p.id });
      hits++;
    }
    if (hits) findings.push(F(p.id === 'payment' ? 'payment_pressure' : `phrase_${p.id}`, p.severity, Math.min(30, CATEGORY_POINTS[p.id] + (hits - 1) * 3), `${p.title} (${hits} phrase${hits > 1 ? 's' : ''})`, p.explanation, { phrases: highlights.filter((h) => h.ruleId === p.id).map((h) => h.text).slice(0, 6) }));
  }
  highlights.sort((a, b) => a.start - b.start);

  const links = extractLinks(text, html).map((l) => {
    const u = new URL(l.href);
    const s = analyzeUrlStructure(u);
    const score = Math.min(100, s.findings.reduce((a, f) => a + f.points, 0));
    const shownHost = l.text && /^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(l.text.trim()) ? parseTld(l.text.trim().replace(/^https?:\/\//i, '').split('/')[0]).domain : null;
    const mismatch = Boolean(shownHost && s.parsed.registrableDomain && shownHost !== s.parsed.registrableDomain);
    return { href: l.href, text: l.text, host: s.parsed.host, score, mismatch, findings: s.findings.filter((f) => f.points > 0).map(({ id, title, severity, points }) => ({ id, title, severity, points })) };
  });
  const bad = links.filter((l) => l.score >= 45);
  if (links.some((l) => l.mismatch)) findings.push(F('link_text_mismatch', 'high', 30, 'Link text shows a different address than the real destination', 'The visible text suggests one site while the link opens another.', { links: links.filter((l) => l.mismatch).slice(0, 5).map((l) => ({ shown: l.text, actual: l.href })) }));
  if (bad.length) findings.push(F('suspicious_links', 'high', 25, `${bad.length} link(s) with strong phishing indicators`, 'These links were analysed by structure only. They were not opened.', { links: bad.slice(0, 5).map((l) => l.href) }));
  else if (links.some((l) => l.score >= 20)) findings.push(F('questionable_links', 'medium', 10, 'Some links have suspicious indicators', 'See the link list for the specific indicators. Links were not opened.', { links: links.filter((l) => l.score >= 20).slice(0, 5).map((l) => l.href) }));

  const attachments = (parsed.attachments || []).map((a) => ({ filename: a.filename || '(unnamed)', contentType: a.contentType, size: a.size, risk: DOUBLE_EXT.test(a.filename || '') ? 'high' : RISKY_EXT.test(a.filename || '') ? 'high' : SOFT_EXT.test(a.filename || '') ? 'medium' : 'none' }));
  const riskyA = attachments.filter((a) => a.risk !== 'none');
  if (riskyA.length) findings.push(F('risky_attachment', riskyA.some((a) => a.risk === 'high') ? 'high' : 'medium', riskyA.some((a) => a.risk === 'high') ? 30 : 12, 'Attachment type is commonly abused', 'Executables, scripts, macro documents, HTML files and archives are frequent malware carriers. Attachments were not opened.', { attachments: riskyA.map((a) => a.filename) }));

  const ran = [{ id: 'headers', label: 'Sender and Reply-To comparison' }, { id: 'phrases', label: 'Phrase analysis' }, { id: 'links', label: 'Link structure analysis (links not opened)' }, { id: 'attachments', label: 'Attachment name and type review' }];
  const notRun = [{ id: 'reputation', label: 'Link reputation', reason: 'Email analysis never contacts the links it finds.' }];
  (auth.supplied ? ran : notRun).push({ id: 'auth', label: 'SPF / DKIM / DMARC', reason: 'No authentication headers were supplied.' });
  const assessment = assess({ findings, ran, notRun });
  return {
    type: 'email', target: parsed.subject || '(no subject)', host: from?.registrable || from?.domain || null,
    headers: { subject: parsed.subject || null, date: parsed.date ? parsed.date.toISOString() : null, messageId: parsed.messageId || null, to: parsed.to?.text || null },
    comparison, auth, body: { text, truncated: (parsed.text || '').length > 100_000 }, highlights, links, attachments,
    assessment, findings, recommendations: buildRecommendations({ level: assessment.level, findings, type: 'email' }), threatIntel: [],
  };
}

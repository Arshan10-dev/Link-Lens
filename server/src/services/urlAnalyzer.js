import net from 'node:net';
import { domainToUnicode } from 'node:url';
import { parse as parseTld } from 'tldts';
import { BRANDS, isLegitForBrand } from './brands.js';

export class UrlInputError extends Error {}

const SUSPICIOUS_TLDS = new Set(['zip', 'mov', 'top', 'xyz', 'click', 'country', 'gq', 'tk', 'ml', 'cf', 'ga', 'work', 'support', 'rest', 'icu', 'cyou', 'buzz', 'monster', 'cam', 'sbs', 'bond']);
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'ow.ly', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 'lnkd.in']);
const FREE_HOSTS = ['weebly.com', 'blogspot.com', 'github.io', 'pages.dev', 'workers.dev', 'web.app', 'firebaseapp.com', 'glitch.me', 'herokuapp.com', 'netlify.app', 'vercel.app', 'ngrok.io', 'ngrok-free.app', 'duckdns.org', 'no-ip.org', '000webhostapp.com', 'wixsite.com', 'godaddysites.com', 'webcindario.com'];
const KEYWORDS = ['login', 'signin', 'verify', 'verification', 'secure', 'account', 'update', 'confirm', 'banking', 'password', 'wallet', 'suspended', 'unlock', 'billing', 'invoice', 'authenticate', 'recover', 'refund'];
const EXEC_EXT = /\.(exe|scr|apk|msi|bat|cmd|vbs|jar|iso|hta|lnk|ps1|js)(\?|$)/i;

export function normalizeUserUrl(input) {
  if (typeof input !== 'string') throw new UrlInputError('Enter a URL to investigate.');
  let s = input.trim();
  if (!s) throw new UrlInputError('Enter a URL to investigate.');
  if (s.length > 2048) throw new UrlInputError('The URL is longer than 2048 characters.');
  if (/\s/.test(s)) throw new UrlInputError('The URL contains spaces. Remove them or encode them as %20.');
  let assumedScheme = false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[a-z0-9.-]+:\d+(\/|$)/i.test(s)) {
    if (!/^https?:\/\//i.test(s)) throw new UrlInputError('Only http and https URLs can be investigated.');
  } else if (!/^https?:\/\//i.test(s)) {
    s = `https://${s}`;
    assumedScheme = true;
  }
  let url;
  try {
    url = new URL(s);
  } catch {
    throw new UrlInputError('That does not look like a valid URL.');
  }
  const bare = url.hostname.replace(/^\[|\]$/g, '');
  if (!net.isIP(bare) && !bare.includes('.')) throw new UrlInputError('Host names without a dot (for example "intranet") are not supported.');
  return { url, normalized: url.href, assumedScheme };
}

function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
const deLeet = (s) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');

const scriptsOf = (s) => {
  const found = new Set();
  for (const ch of s) {
    if (/[a-z]/i.test(ch)) found.add('Latin');
    else if (/[\u0400-\u04FF]/.test(ch)) found.add('Cyrillic');
    else if (/[\u0370-\u03FF]/.test(ch)) found.add('Greek');
  }
  return [...found];
};

const F = (id, severity, points, title, explanation, evidence) => ({ id, stage: 'structure', severity, points, title, explanation, evidence });

/** Purely lexical analysis. Performs no network requests. */
export function analyzeUrlStructure(url) {
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const bare = host.replace(/^\[|\]$/g, '');
  const isIpHost = net.isIP(bare) > 0;
  const t = parseTld(host);
  const label = t.domain && t.publicSuffix ? t.domain.slice(0, -(t.publicSuffix.length + 1)) : host;
  const unicodeHost = domainToUnicode(host) || host;
  const path = decodeURIComponentSafe(url.pathname).toLowerCase();
  const full = url.href;
  const findings = [];

  const parsed = {
    scheme: url.protocol.replace(':', ''),
    host: bare,
    unicodeHost: unicodeHost !== host ? unicodeHost : null,
    registrableDomain: isIpHost ? null : t.domain || null,
    subdomain: t.subdomain || null,
    publicSuffix: t.publicSuffix || null,
    port: url.port || null,
    path: url.pathname,
    hasQuery: Boolean(url.search),
    isIp: isIpHost,
  };

  if (url.protocol !== 'https:') findings.push(F('no_https', 'low', 10, 'Connection is not encrypted', 'The link uses plain HTTP, so anything entered on the page can be read in transit.', { scheme: parsed.scheme }));
  if (url.username || url.password) findings.push(F('userinfo', 'high', 30, 'Link contains a hidden login section', 'Everything before the "@" is ignored by the browser. Attackers place a trusted name there so the real destination looks different.', { userinfo: url.username, realHost: bare }));
  if (isIpHost) findings.push(F('ip_host', 'medium', 22, 'Address is a raw IP number', 'Legitimate services almost always use a domain name. Raw IP links are common in throwaway phishing pages.', { ip: bare }));
  if (url.port && !['80', '443'].includes(url.port)) findings.push(F('odd_port', 'low', 8, 'Unusual port number', 'Most legitimate sites use the default port.', { port: url.port }));

  if (host.split('.').some((l) => l.startsWith('xn--'))) {
    findings.push(F('punycode', 'medium', 20, 'Internationalised (punycode) domain', 'The domain uses non-ASCII characters that can imitate familiar letters.', { ascii: host, unicode: unicodeHost }));
    const scripts = scriptsOf(unicodeHost.replace(/[.\d-]/g, ''));
    if (scripts.length > 1) findings.push(F('mixed_script', 'high', 35, 'Domain mixes alphabets', 'Mixing Latin with Cyrillic or Greek letters is a classic look-alike (homograph) technique.', { scripts, unicode: unicodeHost }));
  }

  if (!isIpHost) {
    const subLabels = t.subdomain ? t.subdomain.split('.') : [];
    if (subLabels.length >= 4) findings.push(F('many_subdomains', 'low', 12, 'Many subdomain levels', 'Long subdomain chains can push the real domain out of sight on small screens.', { subdomain: t.subdomain }));
    if (host.split('.').some((l) => l.length > 30)) findings.push(F('long_label', 'low', 6, 'Very long domain segment', 'Unusually long segments are typical of generated or deceptive host names.', { host }));
    if ((host.match(/-/g) || []).length >= 3) findings.push(F('many_hyphens', 'low', 8, 'Many hyphens in the domain', 'Hyphen-heavy domains often combine brand and action words to look official.', { host }));
    if (label && label.replace(/\D/g, '').length / label.length > 0.4 && label.length > 5) findings.push(F('digit_heavy', 'low', 6, 'Domain is mostly digits', 'Auto-generated domains frequently contain many digits.', { label }));
    if (t.publicSuffix && SUSPICIOUS_TLDS.has(t.publicSuffix.split('.').pop())) findings.push(F('risky_tld', 'low', 10, `Uses the .${t.publicSuffix} ending`, 'This ending is cheap and heavily abused, but plenty of legitimate sites use it. Treat it as a weak signal only.', { tld: t.publicSuffix }));
    if (t.domain && SHORTENERS.has(t.domain)) findings.push(F('shortener', 'medium', 12, 'Shortened link hides its destination', 'You cannot see where this link leads until it is expanded.', { shortener: t.domain }));
    if (t.domain && FREE_HOSTS.some((h) => t.domain === h || host.endsWith(`.${h}`))) findings.push(F('free_hosting', 'low', 10, 'Hosted on a free or dynamic hosting service', 'These services are legitimate but regularly abused to publish disposable phishing pages.', { service: t.domain }));

    let brandHit = null;
    const tokens = host.split(/[.-]/);
    for (const b of BRANDS) {
      if (isLegitForBrand(b, t.domain, t.publicSuffix)) continue;
      const inHost = tokens.includes(b.name) || (b.name.length >= 5 && host.includes(b.name));
      if (inHost) {
        brandHit = b;
        findings.push(F('brand_in_domain', 'high', 30, `Uses the "${b.name}" name on an unrelated domain`, `The domain contains "${b.name}", but its real domain is ${t.domain}, which does not belong to ${b.name}.`, { brand: b.name, registrableDomain: t.domain }));
        break;
      }
    }
    if (!brandHit && label) {
      const norm = deLeet(label.replace(/-/g, ''));
      for (const b of BRANDS) {
        if (b.name.length < 5 || isLegitForBrand(b, t.domain, t.publicSuffix)) continue;
        const d = lev(norm, b.name);
        if (norm === b.name || (d <= (b.name.length >= 8 ? 2 : 1) && norm !== label)) {
          brandHit = b;
          findings.push(F('typosquat', 'high', 35, `Look-alike spelling of "${b.name}"`, `"${label}" is a character swap or near-miss of "${b.name}", a common lookalike technique.`, { brand: b.name, label }));
          break;
        }
        if (d === 1 && label.length >= 5) {
          brandHit = b;
          findings.push(F('typosquat', 'high', 30, `One letter away from "${b.name}"`, `"${label}" differs from "${b.name}" by a single character.`, { brand: b.name, label }));
          break;
        }
      }
    }
    if (!brandHit) {
      for (const b of BRANDS) {
        if (isLegitForBrand(b, t.domain, t.publicSuffix)) continue;
        if (path.includes(b.name)) {
          findings.push(F('brand_in_path', 'medium', 15, `"${b.name}" appears only in the page path`, 'A trusted name in the path does not mean the site belongs to that brand; the domain decides who owns the page.', { brand: b.name, domain: t.domain }));
          break;
        }
      }
    }
  }

  const kwText = `${host} ${path} ${url.search.toLowerCase()}`;
  const kw = KEYWORDS.filter((k) => kwText.includes(k));
  if (kw.length) findings.push(F('keywords', kw.length >= 3 ? 'medium' : 'low', kw.length >= 3 ? 14 : kw.length === 2 ? 10 : 5, 'Credential or account wording in the link', 'Words like these are used to make a link feel urgent or official. They are common on legitimate sites too, so this is a weak signal alone.', { keywords: kw }));

  const redirectParam = [...url.searchParams.entries()].find(([k, v]) => /^(url|redirect|redir|next|return|returnurl|continue|dest|destination|goto|target)$/i.test(k) && /^https?:\/\//i.test(v));
  if (redirectParam) findings.push(F('redirect_param', 'medium', 12, 'Link forwards to another address', 'The query string contains a full web address. Open-redirect abuse sends victims through a trusted site to a malicious one.', { parameter: redirectParam[0], target: redirectParam[1].slice(0, 200) }));
  if (EXEC_EXT.test(url.pathname)) findings.push(F('executable', 'high', 20, 'Link points to a downloadable program or script', 'Phishing links sometimes deliver installers or scripts directly.', { path: url.pathname }));
  if (full.length > 200) findings.push(F('very_long', 'low', 10, 'Very long URL', 'Long URLs can hide the important part of the address.', { length: full.length }));
  else if (full.length > 100) findings.push(F('long_url', 'low', 6, 'Long URL', 'Long URLs can hide the important part of the address.', { length: full.length }));
  if ((full.match(/%[0-9a-f]{2}/gi) || []).length >= 5) findings.push(F('heavy_encoding', 'low', 6, 'Heavy percent-encoding', 'Excess encoding can obscure what the link really contains.', { count: (full.match(/%[0-9a-f]{2}/gi) || []).length }));

  if (url.protocol === 'https:') findings.push({ ...F('https_note', 'info', 0, 'Connection uses HTTPS', 'HTTPS encrypts traffic but does not show that the site is trustworthy. Phishing sites use HTTPS routinely.', { scheme: 'https' }) });

  return { parsed, findings };
}

function decodeURIComponentSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

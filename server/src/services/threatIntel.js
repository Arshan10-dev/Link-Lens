const PROVIDERS = {
  safeBrowsing: 'Google Safe Browsing',
  virusTotal: 'VirusTotal',
  urlhaus: 'URLhaus',
};

const base = (key, extra) => ({ provider: key, label: PROVIDERS[key], ...extra });
const notConfigured = (key) => base(key, { status: 'not_configured', verdict: null, detail: 'No API key configured on the server, so this check did not run.' });
const failed = (key, e) => base(key, { status: 'failed', verdict: null, detail: `The provider could not be reached or rejected the request (${e}).` });

async function safeBrowsing(url, apiKey, f) {
  const res = await f(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(7000),
    body: JSON.stringify({
      client: { clientId: 'linklens', clientVersion: '1.0.0' },
      threatInfo: { threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'], platformTypes: ['ANY_PLATFORM'], threatEntryTypes: ['URL'], threatEntries: [{ url }] },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (j.matches?.length) return base('safeBrowsing', { status: 'checked', verdict: 'flagged', detail: `Listed for: ${[...new Set(j.matches.map((m) => m.threatType))].join(', ')}.` });
  return base('safeBrowsing', { status: 'checked', verdict: 'no_match', detail: 'No match in Google Safe Browsing lists. Lists are not exhaustive, so this is not proof of safety.' });
}

async function virusTotal(url, apiKey, f) {
  const id = Buffer.from(url).toString('base64url');
  const res = await f(`https://www.virustotal.com/api/v3/urls/${id}`, { headers: { 'x-apikey': apiKey }, signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return base('virusTotal', { status: 'checked', verdict: 'no_record', detail: 'VirusTotal has no existing analysis for this URL. LinkLens does not submit URLs for scanning.' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const s = (await res.json()).data?.attributes?.last_analysis_stats || {};
  const bad = (s.malicious || 0) + (s.suspicious || 0);
  return base('virusTotal', { status: 'checked', verdict: bad > 0 ? 'flagged' : 'no_match', stats: s, detail: bad > 0 ? `${s.malicious || 0} engine(s) flagged malicious and ${s.suspicious || 0} suspicious.` : 'No engines flagged this URL in its latest analysis.' });
}

async function urlhaus(url, authKey, f) {
  const res = await f('https://urlhaus-api.abuse.ch/v1/url/', { method: 'POST', headers: { 'Auth-Key': authKey, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ url }), signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (j.query_status === 'ok') return base('urlhaus', { status: 'checked', verdict: 'flagged', detail: `Listed in URLhaus (status: ${j.url_status || 'unknown'}${j.threat ? `, threat: ${j.threat}` : ''}).` });
  if (j.query_status === 'no_results') return base('urlhaus', { status: 'checked', verdict: 'no_match', detail: 'Not listed in URLhaus.' });
  throw new Error(j.query_status || 'unexpected response');
}

const IMPL = { safeBrowsing, virusTotal, urlhaus };

/** Runs every configured provider. Providers without keys are reported as not_configured, never as clean. */
export async function checkThreatIntel(url, cfg, fetchImpl = fetch) {
  return Promise.all(
    Object.keys(PROVIDERS).map(async (key) => {
      const apiKey = cfg.keys?.[key];
      if (!apiKey) return notConfigured(key);
      try {
        return await IMPL[key](url, apiKey, fetchImpl);
      } catch (e) {
        return failed(key, e.name === 'TimeoutError' ? 'timeout' : e.message);
      }
    }),
  );
}

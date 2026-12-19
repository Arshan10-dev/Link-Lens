export const CAVEAT = 'LinkLens reports indicators, not guarantees. A low score means the checks that ran found little, not that the destination is safe. When in doubt, reach the organisation through an address you type yourself.';
export const LEVEL_LABEL = { low: 'Few indicators found', moderate: 'Suspicious indicators', high: 'High risk', critical: 'Critical risk' };

export const levelFor = (score) => (score >= 70 ? 'critical' : score >= 45 ? 'high' : score >= 20 ? 'moderate' : 'low');

const SUMMARY = {
  low: 'The checks that ran found few phishing indicators. This is not confirmation that the destination is safe.',
  moderate: 'Several indicators commonly seen in phishing or scams were found. Treat this with caution and verify through another channel.',
  high: 'Multiple strong phishing indicators were found. Do not enter credentials or payment details.',
  critical: 'Strong evidence of phishing or malicious activity. Do not interact with this content.',
};

/**
 * Scoring model: the score is the sum of points awarded by individual findings (cap 100).
 * A confirmed hit from a threat-intelligence provider sets a floor (75, or 90 for two or more providers).
 */
export function assess({ findings, threatIntel = [], ran = [], notRun = [] }) {
  let score = Math.min(100, findings.reduce((s, f) => s + (f.points || 0), 0));
  const flagged = threatIntel.filter((t) => t.verdict === 'flagged');
  if (flagged.length) score = Math.max(score, flagged.length > 1 ? 90 : 75);
  const level = levelFor(score);
  const intelChecked = threatIntel.some((t) => t.status === 'checked');
  const ranIds = new Set(ran.map((r) => r.id));
  const confidence = intelChecked && ranIds.has('dns') ? 'broad' : intelChecked || ranIds.has('dns') ? 'partial' : 'limited';
  const summary = flagged.length ? `${flagged.map((f) => f.label).join(' and ')} reported this address as malicious. ${SUMMARY[level]}` : SUMMARY[level];
  return { score, level, label: LEVEL_LABEL[level], summary, confidence, caveat: CAVEAT, coverage: { ran, notRun }, scoringModel: 'Sum of finding points (cap 100). Thresholds: 20 moderate, 45 high, 70 critical. A threat-intelligence match sets a minimum of 75.' };
}

export function buildRecommendations({ level, findings, threatIntel = [], type = 'url' }) {
  const ids = new Set(findings.map((f) => f.id));
  const rec = [];
  const add = (priority, text) => rec.push({ id: `r${rec.length + 1}`, priority, text });
  if (level === 'high' || level === 'critical') {
    add('high', type === 'email' ? 'Do not click links, open attachments or reply. Report the message to your IT or security team, then delete it.' : 'Do not open this address or enter any credentials, codes or payment details.');
    add('high', 'If you already interacted with it: change the affected passwords from a trusted device, turn on multi-factor authentication, and check recent account activity.');
  } else if (level === 'moderate') {
    add('medium', 'Verify the sender or site through a separate channel before acting, for example by phone using a number you already trust.');
  } else {
    add('low', 'Stay cautious: reach the organisation by typing its official address yourself instead of following links you were sent.');
  }
  if (ids.has('brand_in_domain') || ids.has('typosquat') || ids.has('brand_in_path') || ids.has('display_name_brand')) add('high', 'Go to the real brand by typing its address or using its official app, not through this message or link.');
  if (ids.has('shortener')) add('medium', 'Expand shortened links in a safe preview tool before opening them, or ask the sender for the full address.');
  if (ids.has('userinfo') || ids.has('redirect_param')) add('medium', 'Read the address after the "@" or inside the query string: that is where the link really goes.');
  if (ids.has('reply_to_mismatch')) add('high', 'Replies would go to a different address than the sender. Do not reply; contact the sender through a known channel.');
  if (ids.has('spf_fail') || ids.has('dkim_fail') || ids.has('dmarc_fail')) add('high', 'The authentication headers report a failure, so the sender may be spoofed. Treat the message as unverified.');
  if (ids.has('risky_attachment')) add('high', 'Do not open the attachment. If it is expected, confirm with the sender first and scan it with security software.');
  if (ids.has('payment_pressure')) add('high', 'Never change payment details or send money based on an email alone. Confirm by phone with a known contact.');
  if (threatIntel.length && !threatIntel.some((t) => t.status === 'checked')) add('low', 'No external reputation provider was available for this check. Adding optional API keys (see README) broadens coverage.');
  return rec;
}

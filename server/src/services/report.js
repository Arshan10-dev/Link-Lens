const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const dt = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : 'n/a');

export function investigationToMarkdown(inv) {
  const r = inv.result || {};
  const a = r.assessment || {};
  const L = [];
  L.push(`# LinkLens report: ${inv.type} investigation`, '', `- **Target:** ${esc(inv.target)}`, `- **Investigated:** ${dt(inv.createdAt)}`, `- **Risk score:** ${a.score ?? 'n/a'}/100 (${a.label || 'n/a'}), coverage: ${a.confidence || 'n/a'}`, `- **Review status:** ${inv.reviewStatus}`, '', `> ${a.caveat || ''}`, '', `## Assessment`, '', a.summary || '', '');
  if (inv.notes) L.push('## Analyst notes', '', inv.notes, '');
  if (r.stages?.length) { L.push('## Analysis stages', '', '| Stage | Status | Summary |', '|---|---|---|'); r.stages.forEach((s) => L.push(`| ${esc(s.label)} | ${s.status} | ${esc(s.summary)} |`)); L.push(''); }
  if (r.comparison) { const c = r.comparison; L.push('## Sender comparison', '', `- From: ${c.from?.address || 'n/a'}`, `- Reply-To: ${c.replyTo?.address || 'not set'}`, `- Return-Path: ${c.returnPath?.address || 'not supplied'}`, `- SPF: ${r.auth?.spf || 'not supplied'}, DKIM: ${r.auth?.dkim || 'not supplied'}, DMARC: ${r.auth?.dmarc || 'not supplied'}`, ''); }
  L.push('## Findings', '');
  if (!r.findings?.length) L.push('No findings were recorded.', '');
  else { L.push('| Severity | Finding | Points | Explanation |', '|---|---|---|---|'); r.findings.forEach((f) => L.push(`| ${f.severity} | ${esc(f.title)} | ${f.points} | ${esc(f.explanation)} |`)); L.push(''); }
  if (r.threatIntel?.length) { L.push('## Threat intelligence', '', '| Provider | Status | Result |', '|---|---|---|'); r.threatIntel.forEach((t) => L.push(`| ${esc(t.label)} | ${t.status} | ${esc(t.detail)} |`)); L.push(''); }
  if (r.dns) { L.push('## DNS and registration', '', `- A: ${(r.dns.a || []).join(', ') || 'none'}`, `- NS: ${(r.dns.ns || []).join(', ') || 'none'}`, `- MX: ${(r.dns.mx || []).map((m) => m.exchange).join(', ') || 'none'}`, `- SPF record: ${r.dns.spf ? 'present' : 'not found'}; DMARC record: ${r.dns.dmarc ? 'present' : 'not found'}`, `- Registered: ${r.registration?.status === 'ok' ? dt(r.registration.data.registeredAt) : `unavailable (${r.registration?.reason || 'n/a'})`}`, ''); }
  L.push('## Recommended actions', '');
  (r.recommendations || []).forEach((x) => L.push(`- (${x.priority}) ${x.text}`));
  L.push('', '## Coverage', '', '**Checks that ran:** ' + ((a.coverage?.ran || []).map((x) => x.label).join('; ') || 'none'), '', '**Checks that did not run:** ' + ((a.coverage?.notRun || []).map((x) => `${x.label}${x.reason ? ` (${x.reason})` : ''}`).join('; ') || 'none'), '', `_Scoring model: ${a.scoringModel || 'n/a'}_`, '');
  return L.join('\n');
}

export function summaryToMarkdown(s) {
  const L = [`# LinkLens summary report`, '', `Period: last ${s.days} day(s), generated ${dt(s.generatedAt)}`, '', `- Investigations: ${s.total}`, `- High or critical: ${s.byLevel.high + s.byLevel.critical}`, `- Awaiting review: ${s.needsReview}`, '', '## By risk level', '', '| Level | Count |', '|---|---|'];
  Object.entries(s.byLevel).forEach(([k, v]) => L.push(`| ${k} | ${v} |`));
  L.push('', '## By type', '', '| Type | Count |', '|---|---|');
  Object.entries(s.byType).forEach(([k, v]) => L.push(`| ${k} | ${v} |`));
  L.push('', '## Highest-risk items', '');
  if (!s.top.length) L.push('None in this period.');
  s.top.forEach((i) => L.push(`- ${dt(i.createdAt)}: ${esc(i.target)} (${i.type}, score ${i.score}, ${i.level}, ${i.reviewStatus})`));
  return L.join('\n') + '\n';
}

const SAMPLE = 500;
const isHigh = (l) => l === 'high' || l === 'critical';

export async function buildDashboard(repo, userId) {
  const [total, recent] = await Promise.all([repo.countInvestigations(userId), repo.recentLight(userId, SAMPLE)]);
  const byLevel = { low: 0, moderate: 0, high: 0, critical: 0 };
  const byType = { url: 0, email: 0, domain: 0 };
  recent.forEach((i) => { byLevel[i.level]++; byType[i.type]++; });
  const needsReview = recent.filter((i) => i.reviewStatus === 'unreviewed' && i.level !== 'low');
  const days = [...Array(14)].map((_, k) => { const d = new Date(Date.now() - (13 - k) * 86400000); return d.toISOString().slice(0, 10); });
  const trend = days.map((date) => ({ date, count: 0, highRisk: 0 }));
  recent.forEach((i) => { const t = trend.find((x) => x.date === new Date(i.createdAt).toISOString().slice(0, 10)); if (t) { t.count++; if (isHigh(i.level)) t.highRisk++; } });
  const domains = new Map();
  recent.filter((i) => i.host).forEach((i) => { const d = domains.get(i.host) || { host: i.host, count: 0, maxScore: 0, lastSeen: i.createdAt, level: 'low' }; d.count++; if (i.score >= d.maxScore) { d.maxScore = i.score; d.level = i.level; } domains.set(i.host, d); });
  const pick = (i) => ({ id: i.id, type: i.type, target: i.target, score: i.score, level: i.level, reviewStatus: i.reviewStatus, createdAt: i.createdAt });
  return {
    totals: { investigations: total, highRisk: recent.filter((i) => isHigh(i.level)).length, needsReview: needsReview.length },
    sampled: total > SAMPLE ? SAMPLE : null,
    byLevel, byType, trend,
    recentActivity: recent.slice(0, 8).map(pick),
    recentDomains: [...domains.values()].slice(0, 8),
    alerts: needsReview.filter((i) => isHigh(i.level)).slice(0, 5).map(pick),
  };
}

export async function buildSummary(repo, userId, days) {
  const since = new Date(Date.now() - days * 86400000);
  const rows = await repo.recentLight(userId, 1000, since);
  const byLevel = { low: 0, moderate: 0, high: 0, critical: 0 };
  const byType = { url: 0, email: 0, domain: 0 };
  rows.forEach((i) => { byLevel[i.level]++; byType[i.type]++; });
  return {
    days, generatedAt: new Date().toISOString(), total: rows.length, byLevel, byType,
    needsReview: rows.filter((i) => i.reviewStatus === 'unreviewed' && i.level !== 'low').length,
    top: [...rows].sort((a, b) => b.score - a.score).slice(0, 10).map((i) => ({ id: i.id, type: i.type, target: i.target, score: i.score, level: i.level, reviewStatus: i.reviewStatus, createdAt: i.createdAt })),
    truncated: rows.length >= 1000,
  };
}

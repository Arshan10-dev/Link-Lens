import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../utils/errors.js';
import { validate } from '../middleware/common.js';
import { buildDashboard, buildSummary } from '../services/dashboard.js';
import { investigationToMarkdown, summaryToMarkdown } from '../services/report.js';
import { SCENARIOS, publicScenario, gradeScenario } from '../services/labScenarios.js';

const submitSchema = z.object({ verdict: z.enum(['phishing', 'legitimate']), flagged: z.array(z.string().max(40)).max(30) });

export function dashboardRoutes({ repo, auth }) {
  const r = Router();
  r.get('/', auth, async (req, res) => res.json(await buildDashboard(repo, req.user.id)));
  return r;
}

export function reportRoutes({ repo, auth }) {
  const r = Router();
  r.use(auth);
  const q = z.object({ days: z.coerce.number().int().min(1).max(365).default(30), format: z.enum(['json', 'md']).default('json') });
  r.get('/summary', validate(q, 'query'), async (req, res) => {
    const s = await buildSummary(repo, req.user.id, req.valid.query.days);
    if (req.valid.query.format === 'md') return res.type('text/markdown').set('Content-Disposition', 'attachment; filename="linklens-summary.md"').send(summaryToMarkdown(s));
    res.json(s);
  });
  r.get('/investigations/:id', validate(z.object({ format: z.enum(['json', 'md']).default('md') }), 'query'), async (req, res) => {
    if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw new HttpError(404, 'Investigation not found.', 'NOT_FOUND');
    const inv = await repo.getInvestigation(req.user.id, req.params.id);
    if (!inv) throw new HttpError(404, 'Investigation not found.', 'NOT_FOUND');
    if (req.valid.query.format === 'json') return res.set('Content-Disposition', `attachment; filename="linklens-${inv.id}.json"`).json(inv);
    res.type('text/markdown').set('Content-Disposition', `attachment; filename="linklens-${inv.id}.md"`).send(investigationToMarkdown(inv));
  });
  return r;
}

export function labRoutes({ repo, auth }) {
  const r = Router();
  r.use(auth);
  r.get('/scenarios', async (req, res) => {
    const u = await repo.findUserById(req.user.id);
    const p = u.labProgress || {};
    res.json({ scenarios: SCENARIOS.map((s) => ({ id: s.id, title: s.title, difficulty: s.difficulty, channel: s.channel, org: s.org, minutes: s.minutes, progress: p[s.id] || null })), simulation: true });
  });
  r.get('/scenarios/:id', (req, res) => {
    const s = SCENARIOS.find((x) => x.id === req.params.id);
    if (!s) throw new HttpError(404, 'Scenario not found.', 'NOT_FOUND');
    res.json({ scenario: publicScenario(s) });
  });
  r.post('/scenarios/:id/submit', validate(submitSchema), async (req, res) => {
    const s = SCENARIOS.find((x) => x.id === req.params.id);
    if (!s) throw new HttpError(404, 'Scenario not found.', 'NOT_FOUND');
    const result = gradeScenario(s, req.valid.body);
    const u = await repo.findUserById(req.user.id);
    const prev = (u.labProgress || {})[s.id] || { attempts: 0, bestScore: 0 };
    const progress = { attempts: prev.attempts + 1, bestScore: Math.max(prev.bestScore, result.score), completed: prev.completed || result.passed, lastAt: new Date().toISOString() };
    await repo.updateUser(u.id, { labProgress: { ...(u.labProgress || {}), [s.id]: progress } });
    res.json({ result, progress });
  });
  return r;
}

export function systemRoutes({ cfg, repo }) {
  const r = Router();
  r.get('/health', async (_req, res) => {
    let db = 'unknown';
    try { db = (await repo.ping?.()) === false ? 'down' : 'up'; } catch { db = 'down'; }
    res.status(db === 'down' ? 503 : 200).json({ status: db === 'down' ? 'degraded' : 'ok', db, time: new Date().toISOString() });
  });
  r.get('/integrations', (_req, res) => res.json({
    activeChecksAllowed: cfg.allowActiveChecks,
    rdap: cfg.rdapEnabled,
    providers: [
      { id: 'safeBrowsing', label: 'Google Safe Browsing', configured: Boolean(cfg.keys.safeBrowsing) },
      { id: 'virusTotal', label: 'VirusTotal', configured: Boolean(cfg.keys.virusTotal) },
      { id: 'urlhaus', label: 'URLhaus', configured: Boolean(cfg.keys.urlhaus) },
      {
  id: 'gemini',
  label: 'Gemini AI',
  configured: Boolean(cfg.keys.gemini)
},
    ],
  }));
  return r;
}

import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../utils/errors.js';
import { validate, limiter } from '../middleware/common.js';
import { investigateUrl, investigateDomain } from '../services/investigate.js';
import { analyzeEmail, MAX_EMAIL_BYTES } from '../services/emailAnalyzer.js';
import { UrlInputError } from '../services/urlAnalyzer.js';
import { generateAiExplanation } from 'server/src/services/aiExplaination.js';

const idRe = /^[a-f0-9]{24}$/;

const urlSchema = z.object({
  url: z.string().min(1, 'Enter a URL to investigate.').max(2100),
  activeChecks: z.boolean().optional()
});

const domainSchema = z.object({
  domain: z.string().min(1, 'Enter a domain.').max(300),
  activeChecks: z.boolean().optional()
});

const emailSchema = z.object({
  raw: z.string().min(10, 'Paste the email content or headers.').max(MAX_EMAIL_BYTES, 'Email is too large (500 KB limit).')
});

const listSchema = z.object({
  type: z.enum(['url', 'email', 'domain']).optional(),
  level: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
  reviewStatus: z.enum(['unreviewed', 'reviewed', 'escalated', 'dismissed']).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const patchSchema = z.object({
  reviewStatus: z.enum(['unreviewed', 'reviewed', 'escalated', 'dismissed']).optional(),
  notes: z.string().max(4000).optional()
}).refine((v) => v.reviewStatus !== undefined || v.notes !== undefined, 'Nothing to update.');

export function investigationRoutes({ repo, cfg, services, auth }) {
  const r = Router();
  r.use(auth);

  const analyze = limiter(cfg, {
    windowMs: 10 * 60 * 1000,
    limit: 60,
    keyGenerator: (req) => req.user.id
  });

  const view = (i) => {
    const { userId, result, ...meta } = i;
    return { ...meta, ...result, id: i.id, createdAt: i.createdAt, reviewStatus: i.reviewStatus, notes: i.notes };
  };

  const save = async (userId, result) => {
    const { type, target, host, assessment } = result;
    return view(await repo.createInvestigation({
      userId,
      type,
      target: target.slice(0, 2100),
      host: host || null,
      score: assessment.score,
      level: assessment.level,
      result
    }));
  };

  const handle = (e) => {
    if (e instanceof UrlInputError) {
      throw new HttpError(400, e.message, 'INVALID_URL');
    }
    throw e;
  };

  // URL investigation
  r.post('/url', analyze, validate(urlSchema), async (req, res) => {
    try {
      const result = await investigateUrl(
        req.valid.body.url,
        { active: req.valid.body.activeChecks },
        cfg,
        services
      );

      result.aiExplanation = await generateAiExplanation(result, cfg);

      res.status(201).json({
        investigation: await save(req.user.id, result)
      });
    } catch (e) {
      handle(e);
    }
  });

  // Domain investigation
  r.post('/domain', analyze, validate(domainSchema), async (req, res) => {
    const result = await investigateDomain(
      req.valid.body.domain,
      { active: req.valid.body.activeChecks },
      cfg,
      services
    );

    result.aiExplanation = await generateAiExplanation(result, cfg);

    res.status(201).json({
      investigation: await save(req.user.id, result)
    });
  });

  // Email investigation
  r.post('/email', analyze, validate(emailSchema), async (req, res) => {
    const result = await analyzeEmail(req.valid.body.raw);

    res.status(201).json({
      investigation: await save(req.user.id, result)
    });
  });

  r.get('/', validate(listSchema, 'query'), async (req, res) => {
    const q = req.valid.query;
    const { items, total } = await repo.listInvestigations(req.user.id, q);

    res.json({
      items: items.map(({ userId, ...i }) => i),
      total,
      page: q.page,
      limit: q.limit
    });
  });

  r.delete('/', async (req, res) => {
    res.json({
      deleted: await repo.deleteAllInvestigations(req.user.id)
    });
  });

  r.param('id', (req, _res, next, id) => (
    idRe.test(id)
      ? next()
      : next(new HttpError(404, 'Investigation not found.', 'NOT_FOUND'))
  ));

  r.get('/:id', async (req, res) => {
    const i = await repo.getInvestigation(req.user.id, req.params.id);

    if (!i) {
      throw new HttpError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    res.json({ investigation: view(i) });
  });

  r.patch('/:id', validate(patchSchema), async (req, res) => {
    const i = await repo.updateInvestigation(req.user.id, req.params.id, req.valid.body);

    if (!i) {
      throw new HttpError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    res.json({
      investigation: {
        id: i.id,
        reviewStatus: i.reviewStatus,
        notes: i.notes
      }
    });
  });

  r.delete('/:id', async (req, res) => {
    if (!(await repo.deleteInvestigation(req.user.id, req.params.id))) {
      throw new HttpError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    res.status(204).end();
  });

  return r;
}
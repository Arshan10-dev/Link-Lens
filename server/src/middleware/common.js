import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import { HttpError } from '../utils/errors.js';

export const requireAuth = (repo, cfg) => async (req, _res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Sign in to continue.', 'UNAUTHENTICATED'));
  try {
    const { sub } = jwt.verify(token, cfg.jwtSecret, { algorithms: ['HS256'] });
    const user = await repo.findUserById(sub);
    if (!user) return next(new HttpError(401, 'Your session is no longer valid. Sign in again.', 'UNAUTHENTICATED'));
    req.user = { id: user.id, email: user.email, name: user.name };
    next();
  } catch {
    next(new HttpError(401, 'Your session expired. Sign in again.', 'UNAUTHENTICATED'));
  }
};

export const validate = (schema, where = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[where]);
  if (!r.success) return next(new HttpError(400, 'Some fields are invalid.', 'VALIDATION', r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))));
  req.valid = { ...(req.valid || {}), [where]: r.data };
  next();
};

export const limiter = (cfg, opts) =>
  cfg.rateLimit
    ? rateLimit({ standardHeaders: true, legacyHeaders: false, handler: (_req, _res, next) => next(new HttpError(429, 'Too many requests. Wait a moment and try again.', 'RATE_LIMITED')), ...opts })
    : (_req, _res, next) => next();

const isDbError = (e) => /^Mongo|^Mongoose/.test(e?.name || '') || /ECONNREFUSED|buffering timed out|ENOTFOUND.*mongodb/i.test(e?.message || '');
function dbHint(e) {
  if (e.code === 13 || /not authorized|requires authentication/i.test(e.message)) return 'The database user is not allowed to write. In Atlas, give it "Read and write to any database".';
  if (e.code === 18 || e.code === 8000 || /bad auth|authentication failed/i.test(e.message)) return 'Database login failed. Check the username and password in MONGODB_URI (URL-encode special characters).';
  if (/buffering timed out|ECONNREFUSED|ServerSelection|ENOTFOUND/i.test(`${e.name} ${e.message}`)) return 'MongoDB is not reachable. Check that the service is running and, for Atlas, that your current IP is allowed.';
  return 'Check the MongoDB connection and permissions.';
}

export const notFound = (_req, _res, next) => next(new HttpError(404, 'Route not found.', 'NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  if (err instanceof ZodError) return res.status(400).json({ error: { code: 'VALIDATION', message: 'Some fields are invalid.' } });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'The submitted content is too large.' } });
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } });
  if (isDbError(err)) {
    console.error(`[database] ${err.name}${err.code ? ` (code ${err.code})` : ''}: ${err.message}\n[database] hint: ${dbHint(err)}`);
    return res.status(503).json({ error: { code: 'DATABASE_ERROR', message: `The database could not complete the request. ${dbHint(err)} The API window shows the exact MongoDB error.` } });
  }
  console.error('[error]', err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on the server.' } });
};

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { HttpError } from './utils/errors.js';
import { requireAuth, limiter, notFound, errorHandler } from './middleware/common.js';
import { authRoutes } from './routes/auth.js';
import { investigationRoutes } from './routes/investigations.js';
import { dashboardRoutes, reportRoutes, labRoutes, systemRoutes } from './routes/misc.js';
import { defaultServices } from './services/investigate.js';

export function createApp({ repo, cfg, services = defaultServices }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: (origin, cb) => (!origin || cfg.clientOrigins.includes(origin) ? cb(null, true) : cb(new HttpError(403, 'Origin not allowed.', 'CORS'))) }));
  app.use(express.json({ limit: '600kb' }));
  app.use('/api', limiter(cfg, { windowMs: 15 * 60 * 1000, limit: 600 }));

  const auth = requireAuth(repo, cfg);
  app.use('/api', systemRoutes({ cfg, repo }));
  app.use('/api/auth', authRoutes({ repo, cfg }));
  app.use('/api/investigations', investigationRoutes({ repo, cfg, services, auth }));
  app.use('/api/dashboard', dashboardRoutes({ repo, auth }));
  app.use('/api/reports', reportRoutes({ repo, auth }));
  app.use('/api/lab', labRoutes({ repo, auth }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

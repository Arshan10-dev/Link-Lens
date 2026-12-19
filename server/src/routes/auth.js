import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { HttpError } from '../utils/errors.js';
import { validate, limiter, requireAuth } from '../middleware/common.js';

const password = z.string().min(10, 'Use at least 10 characters.').max(128);
const registerSchema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(80), email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254), password });
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(128) });
const patchSchema = z.object({ name: z.string().trim().min(1).max(80) });
const pwSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });

export function authRoutes({ repo, cfg }) {
  const r = Router();
  const dummy = bcrypt.hashSync('linklens-dummy-password', 4);
  const sign = (u) => jwt.sign({ sub: u.id }, cfg.jwtSecret, { algorithm: 'HS256', expiresIn: cfg.jwtExpiresIn });
  const pub = (u) => ({ id: u.id, name: u.name, email: u.email });
  const auth = requireAuth(repo, cfg);
  const strict = limiter(cfg, { windowMs: 15 * 60 * 1000, limit: 30 });

  r.post('/register', strict, validate(registerSchema), async (req, res) => {
    const { name, email, password: pw } = req.valid.body;
    if (await repo.findUserByEmail(email)) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
    let user;
    try {
      user = await repo.createUser({ name, email, passwordHash: await bcrypt.hash(pw, cfg.bcryptRounds) });
    } catch (e) {
      if (e.code === 11000) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
      throw e;
    }
    res.status(201).json({ token: sign(user), user: pub(user) });
  });

  r.post('/login', strict, validate(loginSchema), async (req, res) => {
    const { email, password: pw } = req.valid.body;
    const user = await repo.findUserByEmail(email);
    const ok = await bcrypt.compare(pw, user ? user.passwordHash : dummy);
    if (!user || !ok) throw new HttpError(401, 'Email or password is incorrect.', 'BAD_CREDENTIALS');
    res.json({ token: sign(user), user: pub(user) });
  });

  r.get('/me', auth, (req, res) => res.json({ user: req.user }));
  r.patch('/me', auth, validate(patchSchema), async (req, res) => {
    const u = await repo.updateUser(req.user.id, { name: req.valid.body.name });
    res.json({ user: pub(u) });
  });
  r.post('/password', auth, strict, validate(pwSchema), async (req, res) => {
    const u = await repo.findUserById(req.user.id);
    if (!(await bcrypt.compare(req.valid.body.currentPassword, u.passwordHash))) throw new HttpError(400, 'Current password is incorrect.', 'BAD_CREDENTIALS');
    await repo.updateUser(u.id, { passwordHash: await bcrypt.hash(req.valid.body.newPassword, cfg.bcryptRounds) });
    res.json({ ok: true });
  });
  return r;
}

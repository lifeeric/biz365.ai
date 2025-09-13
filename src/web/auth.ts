import { Router } from 'express';
import crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import dayjs from 'dayjs';
import { pool } from '../db/pg';
import { env } from '../config/env';
import { sendHtml } from '../services/email';
import { renderOtpEmail } from '../templates/otp';
import { strictRateLimiter } from '../middleware/rateLimiter';
import { redisService } from '../services/redis';

export const router = Router();

const hash = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

function setSessionCookie(res: any, token: string) {
  const cookieOpts = {
    httpOnly: true,
    secure: true,       // SameSite=None requires Secure over HTTPS
    sameSite: 'none' as const,
    domain: `.${env.baseDomain}`, // e.g. .biz365.ai
    path: '/',
    maxAge: 7*24*3600*1000
  };
  
  res.cookie(env.jwtCookieName, token, cookieOpts);
}

// Extract request-otp handler for reuse
const requestOtpHandler = async (req: any, res: any) => {
  const { email, purpose = 'verify_email' } = req.body ?? {};
  if (!email) return res.status(400).json({ error: 'email required' });
  const code = (Math.floor(100000 + Math.random()*900000)).toString();
  const otp_hash = hash(code);
  const expires = dayjs().add(10, 'minute').toISOString();
  await pool.query(
    `insert into app.otp_requests(email, purpose, otp_hash, expires_at) values ($1,$2,$3,$4)`,
    [email, purpose, otp_hash, expires]
  );
  const html = renderOtpEmail(code, 10);
  await sendHtml(email, 'Your Biz365 verification code', html);
  res.json({ ok: true });
};

router.post('/request-otp', strictRateLimiter(5, 15 * 60 * 1000), requestOtpHandler);

// Backward-compatible alias for /auth/signup
router.post('/signup', strictRateLimiter(5, 15 * 60 * 1000), (req, res) => {
  // internally call the same handler as request-otp
  req.body.purpose = 'signup';
  return requestOtpHandler(req, res);
});

router.post('/verify-otp', strictRateLimiter(10, 5 * 60 * 1000), async (req, res) => {
  const { email, code } = req.body ?? {};
  if (!email || !code) return res.status(400).json({ error: 'email & code required' });

  const { rows } = await pool.query(
    `select * from app.otp_requests where email=$1 order by created_at desc limit 1`, [email]
  );
  if (!rows.length) return res.status(400).json({ error: 'otp not found' });
  const rec = rows[0];
  if (dayjs(rec.expires_at).isBefore(dayjs())) return res.status(400).json({ error: 'expired' });
  if (rec.otp_hash !== hash(code)) return res.status(400).json({ error: 'invalid' });

  // Upsert user (no duplicates)
  const u = await pool.query(
    `insert into app.users(email, email_verified_at) values ($1, now())
     on conflict (lower(email)) where deleted_at is null do update set email_verified_at=coalesce(app.users.email_verified_at, now())
     returning id, email`, [email]
  );
  const user = u.rows[0];

  const token = jwt.sign(
    { uid: user.id, email: user.email },
    env.jwtSecret as jwt.Secret,
    { expiresIn: env.jwtExpiresIn as any }
  );
  setSessionCookie(res, token);
  res.json({ ok: true, user });
});

router.get('/me', async (req, res) => {
  const token = (req as any).cookies?.[env.jwtCookieName];
  if (!token) return res.json({ user: null });
  try {
    const payload = jwt.verify(token, env.jwtSecret) as any;
    const { rows } = await pool.query(`select id, email, name, avatar_url from app.users where id=$1 and deleted_at is null`, [payload.uid]);
    res.json({ user: rows[0] ?? null });
  } catch {
    res.json({ user: null });
  }
});

router.post('/logout', async (_req, res) => {
  const cookieOpts = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    domain: `.${env.baseDomain}`,
    path: '/'
  };
  res.clearCookie(env.jwtCookieName, cookieOpts);
  res.json({ ok: true });
});

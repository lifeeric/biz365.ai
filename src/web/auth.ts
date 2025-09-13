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
import { sendMail, isMailEnabled } from '../services/mailer';
import { otpEmailTemplate } from '../services/templates/otpEmail';
import { checkQuota } from '../services/rateLimit';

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

  // Rate limiting
  const perEmail = Number(process.env.OTP_RATE_PER_EMAIL_PER_15M || 5);
  const perIp = Number(process.env.OTP_RATE_PER_IP_PER_15M || 20);
  const ip = (req.headers['x-forwarded-for'] as string || req.ip || 'unknown').split(',')[0].trim();
  const emailKey = `email:${email}`;
  const ipKey = `ip:${ip}`;
  const win = 15 * 60;
  const [qe, qi] = await Promise.all([
    checkQuota(emailKey, perEmail, win),
    checkQuota(ipKey, perIp, win),
  ]);
  if (!qe.ok) return res.status(429).json({ error: 'Too many requests for this email. Try later.' });
  if (!qi.ok) return res.status(429).json({ error: 'Too many requests from this IP. Try later.' });

  const code = (Math.floor(100000 + Math.random()*900000)).toString();
  const otp_hash = hash(code);
  const minutes = Number(process.env.OTP_EXP_MINUTES || 10);
  const expires = dayjs().add(minutes, 'minute').toISOString();
  await pool.query(
    `insert into app.otp_requests(email, purpose, otp_hash, expires_at) values ($1,$2,$3,$4)`,
    [email, purpose, otp_hash, expires]
  );

  // Send email using new mailer
  const { subject, html, text } = otpEmailTemplate(code, minutes);
  const mailRes = await sendMail({ to: email, subject, html, text });
  if ((mailRes as any).disabled) {
    console.warn('[OTP EMAIL NOT SENT - EMAIL_DISABLED=true]', email);
  }
  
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
     on conflict (email) where deleted_at is null do update set email_verified_at=coalesce(app.users.email_verified_at, now())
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
    const { rows } = await pool.query(`select id, email, first_name, last_name, full_name, avatar_url from app.users where id=$1 and deleted_at is null`, [payload.uid]);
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

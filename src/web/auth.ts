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

// Register endpoint - initiates signup OTP
router.post('/register', strictRateLimiter(20, 5 * 60 * 1000), async (req, res) => {
  const { email, firstName, lastName, mobile, organizationName } = req.body ?? {};
  
  if (!email || !firstName || !lastName || !mobile || !organizationName) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  // Check if user already exists
  const existingUser = await pool.query(
    'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
    [email]
  );

  if (existingUser.rows.length > 0) {
    return res.status(400).json({ error: 'User already exists with this email' });
  }

  // Generate OTP
  const code = (Math.floor(100000 + Math.random() * 900000)).toString();
  const otpHash = hash(code);
  const minutes = Number(process.env.OTP_EXP_MINUTES || 10);
  const expires = dayjs().add(minutes, 'minute').toISOString();

  // Store OTP request
  await pool.query(
    `INSERT INTO app.otp_requests(email, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4)`,
    [email, 'signup', otpHash, expires]
  );

  // Send OTP email
  try {
    const { sendHtml } = await import('../services/email');
    const { renderOtpEmail } = await import('../templates/otp');
    
    const html = renderOtpEmail(code, minutes);
    await sendHtml(email, 'Your Biz365 Verification Code', html);
    
    console.log(`[DEV] OTP for ${email}: ${code}`);
    res.json({ message: 'OTP sent successfully' });
  } catch (error) {
    console.error('Email sending failed:', error);
    res.status(500).json({ error: 'Failed to send OTP email' });
  }
});

// Login endpoint - initiates login OTP
router.post('/login', strictRateLimiter(20, 5 * 60 * 1000), async (req, res) => {
  try {
    console.log('Login request received:', { body: req.body });
    const { email } = req.body ?? {};
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Check if user exists
    console.log('Checking if user exists for email:', email);
    const existingUser = await pool.query(
      'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [email]
    );

    if (existingUser.rows.length === 0) {
      console.log('User not found for email:', email);
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate OTP
    const code = (Math.floor(100000 + Math.random() * 900000)).toString();
    const otpHash = hash(code);
    const minutes = Number(process.env.OTP_EXP_MINUTES || 10);
    const expires = dayjs().add(minutes, 'minute').toISOString();

    console.log('Generated OTP for login:', { email, code, expires });

    // Store OTP request
    await pool.query(
      `INSERT INTO app.otp_requests(email, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4)`,
      [email, 'login', otpHash, expires]
    );

    // Send OTP email
    try {
      const { sendHtml } = await import('../services/email');
      const { renderOtpEmail } = await import('../templates/otp');
      
      const html = renderOtpEmail(code, minutes);
      await sendHtml(email, 'Your Biz365 Login Code', html);
      
      console.log(`[DEV] Login OTP for ${email}: ${code}`);
      res.json({ message: 'Login code sent successfully' });
    } catch (error) {
      console.error('Email sending failed:', error);
      res.status(500).json({ error: 'Failed to send login code' });
    }
  } catch (error) {
    console.error('Login endpoint error:', error);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

// Backward-compatible alias for /auth/signup
router.post('/signup', strictRateLimiter(5, 15 * 60 * 1000), (req, res) => {
  // internally call the same handler as request-otp
  req.body.purpose = 'signup';
  return requestOtpHandler(req, res);
});

// Verify OTP for signup - creates user account
router.post('/verify-otp', strictRateLimiter(30, 5 * 60 * 1000), async (req, res) => {
  const { email, code, firstName, lastName, mobile, organizationName } = req.body ?? {};
  if (!email || !code || !firstName || !lastName || !mobile || !organizationName) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  // Get the latest OTP for signup
  const { rows } = await pool.query(
    `SELECT * FROM app.otp_requests WHERE email=$1 AND purpose='signup' ORDER BY created_at DESC LIMIT 1`, 
    [email]
  );
  
  if (!rows.length) return res.status(400).json({ error: 'OTP not found' });
  const rec = rows[0];
  if (dayjs(rec.expires_at).isBefore(dayjs())) return res.status(400).json({ error: 'OTP expired' });
  if (rec.otp_hash !== hash(code)) return res.status(400).json({ error: 'Invalid OTP' });

  try {
    // Start transaction
    await pool.query('BEGIN');

    // Create organization first
    const orgResult = await pool.query(
      `INSERT INTO app.organizations(name, subscription_tier, settings, created_at, updated_at) 
       VALUES ($1, $2, $3, NOW(), NOW()) RETURNING id`,
      [organizationName, 'free', '{}']
    );
    const organizationId = orgResult.rows[0].id;

    // Create user
    const userResult = await pool.query(
      `INSERT INTO app.users(email, first_name, last_name, phone, email_verified_at, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, NOW(), NOW(), NOW()) RETURNING id, email, first_name, last_name`,
      [email, firstName, lastName, mobile]
    );
    const user = userResult.rows[0];

    // Create organization member relationship
    await pool.query(
      `INSERT INTO app.organization_members(organization_id, user_id, role, status, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, NOW(), NOW())`,
      [organizationId, user.id, 'owner', 'active']
    );

    // Mark OTP as verified
    await pool.query(
      `UPDATE app.otp_requests SET verified_at=NOW() WHERE id=$1`,
      [rec.id]
    );

    // Commit transaction
    await pool.query('COMMIT');

    // Generate JWT token
    const token = jwt.sign(
      { uid: user.id, email: user.email, organizationId },
      env.jwtSecret as jwt.Secret,
      { expiresIn: env.jwtExpiresIn as any }
    );
    
    setSessionCookie(res, token);
    res.json({ 
      message: 'Account created successfully',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        organizationId
      },
      token
    });

  } catch (error) {
    // Rollback transaction
    await pool.query('ROLLBACK');
    console.error('Signup verification error:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// Verify OTP for login - authenticates existing user
router.post('/verify-login-otp', strictRateLimiter(30, 5 * 60 * 1000), async (req, res) => {
  const { email, code } = req.body ?? {};
  if (!email || !code) return res.status(400).json({ error: 'Email and code are required' });

  // Get the latest OTP for login
  const { rows } = await pool.query(
    `SELECT * FROM app.otp_requests WHERE email=$1 AND purpose='login' ORDER BY created_at DESC LIMIT 1`, 
    [email]
  );
  
  if (!rows.length) return res.status(400).json({ error: 'OTP not found' });
  const rec = rows[0];
  if (dayjs(rec.expires_at).isBefore(dayjs())) return res.status(400).json({ error: 'OTP expired' });
  if (rec.otp_hash !== hash(code)) return res.status(400).json({ error: 'Invalid OTP' });

  try {
    // Get user and organization details
    const userResult = await pool.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.phone,
              om.organization_id, o.name as organization_name
       FROM app.users u
       JOIN app.organization_members om ON u.id = om.user_id
       JOIN app.organizations o ON om.organization_id = o.id
       WHERE u.email = $1 AND u.deleted_at IS NULL AND om.status = 'active'`,
      [email]
    );

    if (!userResult.rows.length) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Update last login
    await pool.query(
      `UPDATE app.users SET last_login_at = NOW() WHERE id = $1`,
      [user.id]
    );

    // Mark OTP as verified
    await pool.query(
      `UPDATE app.otp_requests SET verified_at=NOW() WHERE id=$1`,
      [rec.id]
    );

    // Generate JWT token
    const token = jwt.sign(
      { uid: user.id, email: user.email, organizationId: user.organization_id },
      env.jwtSecret as jwt.Secret,
      { expiresIn: env.jwtExpiresIn as any }
    );
    
    setSessionCookie(res, token);
    res.json({ 
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        organizationId: user.organization_id,
        organizationName: user.organization_name
      },
      token
    });

  } catch (error) {
    console.error('Login verification error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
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

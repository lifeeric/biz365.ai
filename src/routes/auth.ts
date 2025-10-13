import { Router, Request, Response } from 'express';
import { JWTService } from '../lib/jwt';
import { authenticateToken, checkAuth } from '../middleware/auth';
import { clearAuthCookie } from '../utils/cookies';
import { PasswordService } from '../lib/password';
import Database from '../lib/database';
import * as bcrypt from 'bcryptjs';
import { sendMail, isMailEnabled } from '../services/mailer';
import { otpEmailTemplate } from '../services/templates/otpEmail';

// We'll use type assertions instead of extending the interface

const router = Router();
const db = Database;

// OTP Configuration Constants - Business-friendly limits
const OTP_WINDOW_SEC = Number(process.env.OTP_WINDOW_SEC) || 900; // 15 minutes (increased)
const OTP_RESEND_WINDOW_SEC = Number(process.env.OTP_RESEND_WINDOW_SEC) || 30; // 30 seconds (reduced)
const OTP_SEND_LIMIT = Number(process.env.OTP_SEND_LIMIT) || 10; // 10 sends per window (increased)
const OTP_VERIFY_LIMIT = Number(process.env.OTP_VERIFY_LIMIT) || 5; // 5 verify attempts

interface UserWithOrganization {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  mobile: string | null;
  country_code: string | null;
  email_verified_at: string | null;
  created_at: string;
  updated_at?: string | null;
  last_login_at: string | null;
  organization_id: string | null;
  organization_name: string | null;
  role: string | null;
}

const USER_WITH_ORG_BASE_QUERY = `
  SELECT 
    u.id,
    u.email,
    u.first_name,
    u.last_name,
    u.mobile,
    u.country_code,
    u.email_verified_at,
    u.created_at,
    u.updated_at,
    u.last_login_at,
    u.role,
    COALESCE(u.organization_id, member_org.organization_id) AS organization_id,
    org.name AS organization_name
  FROM app.users u
  LEFT JOIN LATERAL (
    SELECT om.organization_id
    FROM app.organization_members om
    WHERE om.user_id = u.id
      AND om.status = 'active'
    ORDER BY om.created_at DESC
    LIMIT 1
  ) member_org ON true
  LEFT JOIN app.organizations org 
    ON org.id = COALESCE(u.organization_id, member_org.organization_id)
`;

const toAuthUserResponse = (user: UserWithOrganization) => ({
  id: user.id,
  email: user.email,
  firstName: user.first_name,
  lastName: user.last_name,
  mobile: user.mobile,
  countryCode: user.country_code,
  organizationId: user.organization_id,
  organizationName: user.organization_name,
  emailVerified: !!user.email_verified_at,
  createdAt: user.created_at,
  lastLoginAt: user.last_login_at,
});

const buildTokenPayload = (user: UserWithOrganization) => ({
  userId: user.id.toString(),
  email: user.email,
  firstName: user.first_name || 'User',
  lastName: user.last_name || undefined,
  orgId: (user.organization_id || user.id).toString(),
  role: user.role || 'user',
});

async function fetchUserWithOrganizationByEmail(email: string): Promise<UserWithOrganization | null> {
  const result = await db.query(
    `${USER_WITH_ORG_BASE_QUERY}
     WHERE u.email = $1 AND u.deleted_at IS NULL`,
    [email]
  );
  return result.rows[0] ? result.rows[0] as UserWithOrganization : null;
}

async function fetchUserWithOrganizationById(userId: string): Promise<UserWithOrganization | null> {
  const result = await db.query(
    `${USER_WITH_ORG_BASE_QUERY}
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [userId]
  );
  return result.rows[0] ? result.rows[0] as UserWithOrganization : null;
}

// Helper function to check rate limits - Business-friendly for signup
async function checkRateLimit(email: string, purpose: string, action: 'send' | 'verify'): Promise<{ allowed: boolean; secondsRemaining?: number }> {
  // More lenient limits for signup
  const isSignup = purpose === 'signup';
  const windowMs = action === 'send' ? OTP_WINDOW_SEC * 1000 : OTP_RESEND_WINDOW_SEC * 1000;
  const limit = isSignup ? 
    (action === 'send' ? OTP_SEND_LIMIT * 2 : OTP_VERIFY_LIMIT) : // Double limit for signup
    (action === 'send' ? OTP_SEND_LIMIT : OTP_VERIFY_LIMIT);
  
  try {
    // Check recent attempts
    const windowSeconds = windowMs / 1000;
    const result = await db.query(`
      SELECT COUNT(*) as count, MAX(created_at) as last_attempt
      FROM app.otp_requests 
      WHERE email = $1 AND purpose = $2 AND created_at > NOW() - INTERVAL '${windowSeconds} seconds'
    `, [email, purpose]);
    
    const count = parseInt(result.rows[0].count);
    const lastAttempt = result.rows[0].last_attempt;
    
    if (count >= limit) {
      const secondsRemaining = lastAttempt ? 
        Math.max(0, Math.ceil((new Date(lastAttempt).getTime() + windowMs - Date.now()) / 1000)) : 0;
      return { allowed: false, secondsRemaining };
    }
    
    return { allowed: true };
  } catch (error) {
    console.error('Rate limit check error:', error);
    return { allowed: true }; // Fail open
  }
}

// POST /auth/request-otp - Request OTP for login or signup
router.post('/request-otp', async (req: Request, res: Response) => {
  try {
    const { email, purpose = 'login' } = req.body;
    
    // Validate email
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Valid email is required' });
    }
    
    // Rate limiting disabled for better user experience
    // const rateLimit = await checkRateLimit(email, purpose, 'send');
    // if (!rateLimit.allowed) {
    //   return res.status(429).json({ 
    //     ok: false, 
    //     code: 'cooldown', 
    //     secondsRemaining: rateLimit.secondsRemaining 
    //   });
    // }
    
    // For login: require user exists
    if (purpose === 'login') {
      const userResult = await db.query(
        'SELECT id, email FROM app.users WHERE email = $1 AND deleted_at IS NULL',
        [email]
      );
      
      if (userResult.rows.length === 0) {
        return res.status(404).json({ ok: false, error: 'User not found' });
      }
    }
    
    // For signup: require user does NOT exist
    if (purpose === 'signup') {
      const userResult = await db.query(
        'SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL',
        [email]
      );
      
      if (userResult.rows.length > 0) {
        return res.status(409).json({ ok: false, error: 'User already exists' });
      }
    }
    
    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + OTP_WINDOW_SEC * 1000);
    
    // Store OTP request
    await db.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
    `, [email, purpose, otpHash, expiresAt]);
    
    // Send email
    try {
      if (isMailEnabled()) {
        const emailTemplate = otpEmailTemplate(code, OTP_WINDOW_SEC / 60);
        await sendMail({ 
          to: email, 
          subject: 'Your Biz365 Verification Code', 
          html: emailTemplate.html,
          text: emailTemplate.text
        });
        console.log(`✅ OTP email sent to ${email}`);
      } else {
        console.log(`[MAIL:DISABLED] OTP for ${email}: ${code}`);
      }
      
      // In development, always log the OTP for testing
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] OTP for ${email}: ${code}`);
      }
    } catch (emailError) {
      console.error('Email sending failed:', emailError);
      
      // In development or when email fails, still return success but log the OTP
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] Email failed, but OTP for ${email}: ${code}`);
      } else {
        // In production, log the OTP for debugging but don't fail the request
        console.log(`[PROD] Email failed, but OTP for ${email}: ${code}`);
        console.log(`[PROD] Email error:`, emailError);
      }
    }
    
    return res.json({ 
      ok: true, 
      expiresIn: OTP_WINDOW_SEC, 
      resendIn: OTP_RESEND_WINDOW_SEC 
    });
    
  } catch (error) {
    console.error('Request OTP error:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /auth/verify-otp - Verify OTP and authenticate user
router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    console.log('🔍 OTP Verification request:', { email: req.body.email, code: req.body.code, purpose: req.body.purpose });
    console.log('🔍 Full request body:', JSON.stringify(req.body, null, 2));
    
    const { email, code, purpose, firstName, lastName, mobile, countryCode, password } = req.body;
    
    if (!email || !code || code.length !== 6) {
      console.log('❌ Invalid request:', { email, codeLength: code?.length });
      return res.status(400).json({ ok: false, error: 'Email and 6-digit code required' });
    }
    
    // Get latest unexpired OTP for this email and purpose
    console.log('🔍 Looking for OTP for email:', email);
    let otpResult;
    try {
      otpResult = await db.query(`
        SELECT id, email, purpose, otp_hash, expires_at
        FROM app.otp_requests 
        WHERE email = $1 AND expires_at > NOW()
        ORDER BY created_at DESC 
        LIMIT 1
      `, [email]);
      console.log('📊 OTP query result:', otpResult.rows.length, 'rows found');
    } catch (dbError) {
      console.error('❌ Database query failed:', dbError);
      return res.status(500).json({ ok: false, error: 'Database query failed', details: dbError instanceof Error ? dbError.message : String(dbError) });
    }
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No valid OTP found for email:', email);
      return res.status(400).json({ ok: false, code: 'invalid_or_expired' });
    }
    
    const otpRecord = otpResult.rows[0];
    console.log('✅ Found OTP record:', { id: otpRecord.id, purpose: otpRecord.purpose, expiresAt: otpRecord.expires_at });
    
    // Verify the code
    console.log('🔍 Verifying code:', code);
    let isValid;
    try {
      isValid = await bcrypt.compare(code, otpRecord.otp_hash);
      console.log('🔍 Code verification result:', isValid);
    } catch (bcryptError) {
      console.error('❌ Bcrypt comparison failed:', bcryptError);
      return res.status(500).json({ ok: false, error: 'Code verification failed', details: bcryptError instanceof Error ? bcryptError.message : String(bcryptError) });
    }
    
    if (!isValid) {
      console.log('❌ Invalid OTP code');
      return res.status(400).json({ ok: false, code: 'invalid_or_expired' });
    }
    
    // Mark OTP as used by deleting it
    await db.query(`
      DELETE FROM app.otp_requests 
      WHERE id = $1
    `, [otpRecord.id]);
    
    // Handle user authentication based on purpose
    if (otpRecord.purpose === 'login') {
      await db.query(`
        UPDATE app.users 
        SET email_verified_at = COALESCE(email_verified_at, NOW()),
            last_login_at = NOW(),
            updated_at = NOW()
        WHERE email = $1 AND deleted_at IS NULL
      `, [email]);
      
      const user = await fetchUserWithOrganizationByEmail(email);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'User not found' });
      }
      
      console.log('✅ User found for login:', { id: user.id, email: user.email, organizationId: user.organization_id });
      
      let token;
      try {
        token = JWTService.generateToken(buildTokenPayload(user));
        console.log('✅ JWT token generated successfully');
      } catch (jwtError) {
        console.error('❌ JWT generation failed:', jwtError);
        return res.status(500).json({ ok: false, error: 'Failed to generate authentication token' });
      }
      
      JWTService.setTokenCookie(res, token);
      console.log('✅ JWT cookie set successfully');
      
      return res.json({
        ok: true,
        token,
        user: toAuthUserResponse(user)
      });
    }
    
    // For signup purpose, create the user account
    if (otpRecord.purpose === 'signup') {
      if (password) {
        const passwordValidation = PasswordService.validatePassword(password);
        if (!passwordValidation.isValid) {
          return res.status(400).json({ 
            ok: false, 
            error: 'Password validation failed', 
            details: passwordValidation.errors 
          });
        }
      }
      
      const passwordHash = password ? await PasswordService.hashPassword(password) : null;
      const resolvedFirstName = (firstName || email.split('@')[0]).trim();
      const resolvedLastName = (lastName || 'User').trim();
      const organizationName = `${resolvedFirstName}'s Organization`;
      
      const client = await db.getClient();
      try {
        await client.query('BEGIN');
        
        const organizationResult = await client.query(
          `
            INSERT INTO app.organizations (name)
            VALUES ($1)
            RETURNING id, name
          `,
          [organizationName]
        );
        
        const organization = organizationResult.rows[0];
        
        const userResult = await client.query(
          `
            INSERT INTO app.users (
              email,
              first_name,
              last_name,
              full_name,
              mobile,
              country_code,
              password_hash,
              organization_id,
              email_verified_at,
              created_at,
              updated_at,
              last_login_at,
              is_active,
              role
            )
            VALUES (
              $1,
              $2,
              $3,
              $4,
              $5,
              $6,
              $7,
              $8,
              NOW(),
              NOW(),
              NOW(),
              NOW(),
              true,
              'owner'
            )
            RETURNING id, email, first_name, last_name, mobile, country_code,
                      email_verified_at, created_at, last_login_at, organization_id, role
          `,
          [
            email,
            resolvedFirstName,
            resolvedLastName,
            `${resolvedFirstName} ${resolvedLastName}`.trim(),
            mobile || null,
            countryCode || '+1',
            passwordHash,
            organization.id
          ]
        );
        
        const createdUser = userResult.rows[0];
        
        await client.query(
          `
            INSERT INTO app.organization_members (
              organization_id,
              user_id,
              role,
              status,
              created_at,
              updated_at
            )
            VALUES ($1, $2, 'owner', 'active', NOW(), NOW())
          `,
          [organization.id, createdUser.id]
        );
        
        await client.query('COMMIT');
        
        const user = await fetchUserWithOrganizationById(createdUser.id);
        if (!user) {
          return res.status(500).json({ ok: false, error: 'Failed to load user account' });
        }
        
        const token = JWTService.generateToken(buildTokenPayload(user));
        JWTService.setTokenCookie(res, token);
        
        return res.json({
          ok: true,
          token,
          user: toAuthUserResponse(user),
          redirectTo: '/onboarding/step1'
        });
      } catch (signupError) {
        await client.query('ROLLBACK');
        console.error('Signup account creation failed:', signupError);
        return res.status(500).json({ ok: false, error: 'Failed to create user account' });
      } finally {
        client.release();
      }
    }
    
    // If purpose doesn't match, return error
    return res.status(400).json({ ok: false, error: 'Invalid OTP purpose' });
    
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// Legacy endpoints for backward compatibility
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, firstName, lastName, password, mobile, countryCode, organizationName } = req.body;

    if (!email || !firstName || !lastName || !password) {
      return res.status(400).json({ 
        error: 'Email, first name, last name, and password are required' 
      });
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    // Check if user already exists
    const existingUser = await db.query('SELECT id FROM app.users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    const passwordHash = await PasswordService.hashPassword(password);
    const organizationLabel = (organizationName && String(organizationName).trim()) || `${firstName}'s Organization`;
    const client = await db.getClient();

    try {
      await client.query('BEGIN');

      const organizationResult = await client.query(
        `
          INSERT INTO app.organizations (name)
          VALUES ($1)
          RETURNING id, name
        `,
        [organizationLabel]
      );

      const organization = organizationResult.rows[0];
      const fullName = `${firstName} ${lastName}`.trim();

      const createdUserResult = await client.query(
        `
          INSERT INTO app.users (
            email,
            first_name,
            last_name,
            name,
            full_name,
            password_hash,
            mobile,
            country_code,
            organization_id,
            email_verified_at,
            created_at,
            updated_at,
            last_login_at,
            is_active,
            role
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            NOW(),
            NOW(),
            NOW(),
            NOW(),
            true,
            'owner'
          )
          RETURNING id
        `,
        [
          email,
          firstName,
          lastName,
          fullName,
          fullName,
          passwordHash,
          mobile || null,
          countryCode || '+1',
          organization.id
        ]
      );

      const createdUser = createdUserResult.rows[0];

      await client.query(
        `
          INSERT INTO app.organization_members (
            organization_id,
            user_id,
            role,
            status,
            created_at,
            updated_at
          )
          VALUES ($1, $2, 'owner', 'active', NOW(), NOW())
        `,
        [organization.id, createdUser.id]
      );

      await client.query('COMMIT');

      const user = await fetchUserWithOrganizationById(createdUser.id);
      if (!user) {
        return res.status(500).json({ error: 'Failed to load user account' });
      }

      const token = JWTService.generateToken(buildTokenPayload(user));
      JWTService.setTokenCookie(res, token);

      res.status(201).json({
        message: 'Registration successful',
        token,
        user: toAuthUserResponse(user)
      });
    } catch (registerError) {
      await client.query('ROLLBACK');
      console.error('Register transaction failed:', registerError);
      res.status(500).json({ error: 'Failed to create user account' });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Failed to create user account' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const userResult = await db.query(`
      SELECT id, email, password_hash, google_id, first_name, last_name,
             email_verified_at, created_at, last_login_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    // Check if user signed up via Google OAuth (no password)
    if (user.google_id && !user.password_hash) {
      return res.status(400).json({ 
        error: 'This account was created with Google. Please use "Continue with Google" to sign in.',
        auth_method: 'google'
      });
    }

    // Check if user has no password set (shouldn't happen but safety check)
    if (!user.password_hash) {
      return res.status(400).json({ 
        error: 'No password set for this account. Please reset your password or use Google sign-in.',
        auth_method: 'none'
      });
    }

    // Verify password
    const isValidPassword = await PasswordService.comparePassword(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login and email verification
    await db.query(`
      UPDATE app.users 
      SET email_verified_at = COALESCE(email_verified_at, NOW()),
          last_login_at = NOW(),
          updated_at = NOW()
      WHERE id = $1
    `, [user.id]);

    const enrichedUser = await fetchUserWithOrganizationById(user.id);
    if (!enrichedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate JWT token
    const token = JWTService.generateToken(buildTokenPayload(enrichedUser));

    // Set JWT cookie
    JWTService.setTokenCookie(res, token);

    res.json({
      message: 'Login successful',
      token,
      user: toAuthUserResponse(enrichedUser)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/verify-login-otp', async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    
    if (!email || !code) {
      return res.status(400).json({ error: 'Email and code are required' });
    }

    // Get the latest OTP for login
    const { rows } = await db.query(`
      SELECT id, email, otp_hash, expires_at
      FROM app.otp_requests 
      WHERE email = $1 AND purpose = 'login' AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    const otpRecord = rows[0];

    // Rate limiting disabled for better user experience
    // Check attempts
    // if (otpRecord.attempts >= 3) {
    //   return res.status(429).json({ error: 'Too many attempts. Please request a new OTP.' });
    // }

    // Verify OTP
    const isValid = await bcrypt.compare(code, otpRecord.otp_hash);
    
    // Rate limiting disabled - no attempt tracking
    // await db.query(`
    //   UPDATE app.otp_requests 
    //   SET attempts = attempts + 1 
    //   WHERE id = $1
    // `, [otpRecord.id]);

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    // Mark as used by deleting the OTP
    await db.query(`
      DELETE FROM app.otp_requests 
      WHERE id = $1
    `, [otpRecord.id]);

    const userResult = await db.query(`
      UPDATE app.users 
      SET email_verified_at = COALESCE(email_verified_at, NOW()),
          last_login_at = NOW(),
          updated_at = NOW()
      WHERE email = $1 AND deleted_at IS NULL
      RETURNING id
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = await fetchUserWithOrganizationById(userResult.rows[0].id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const token = JWTService.generateToken(buildTokenPayload(user));
    JWTService.setTokenCookie(res, token);

    res.json({
      message: 'Login successful',
      token,
      user: toAuthUserResponse(user)
    });
  } catch (error) {
    console.error('Verify login OTP error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/logout', (req: Request, res: Response) => {
  // Clear JWT cookie using standardized helper
  clearAuthCookie(res);
  
  res.json({ message: 'Logged out successfully' });
});

// This route is now handled by the enhanced middleware at the bottom

router.post('/change-password', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = (req as any).user?.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    // Get user's current password hash
    const userResult = await db.query(`
      SELECT password_hash FROM app.users WHERE id = $1 AND deleted_at IS NULL
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValidPassword = await PasswordService.comparePassword(
      currentPassword, 
      userResult.rows[0].password_hash
    );

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const newPasswordHash = await PasswordService.hashPassword(newPassword);

    // Update password
    await db.query(`
      UPDATE app.users SET password_hash = $1, updated_at = NOW() WHERE id = $2
    `, [newPasswordHash, userId]);

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Test database insert capability
router.post('/test-insert', async (req: Request, res: Response) => {
  try {
    const testEmail = `test-${Date.now()}@example.com`;
    
    // Try to insert a test user matching your GUI format exactly
    const result = await db.query(`
      INSERT INTO app.users (email, first_name, last_name, mobile, country_code, password_hash, created_at) 
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING id, email, first_name, last_name, name
    `, [testEmail, 'Test', 'User', '123456', '+1', 'test-hash']);
    
    if (result.rows.length > 0) {
      // Clean up the test user
      await db.query('DELETE FROM app.users WHERE email = $1', [testEmail]);
      res.json({ 
        ok: true, 
        message: 'Database insert works', 
        testUser: result.rows[0] 
      });
    } else {
      res.status(500).json({ 
        ok: false, 
        error: 'Insert succeeded but no rows returned' 
      });
    }
  } catch (error) {
    console.error('Database insert test failed:', error);
    res.status(500).json({ 
      ok: false, 
      error: 'Database insert failed',
      details: error instanceof Error ? error.message : String(error),
      code: error instanceof Error && 'code' in error ? (error as any).code : undefined
    });
  }
});

// Test database connection and schema
router.get('/test-db', async (req: Request, res: Response) => {
  try {
    // Test basic connection
    const connectionTest = await db.query('SELECT NOW() as current_time');
    
    // Test table exists and columns
    const tableInfo = await db.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    // Test RLS status
    const rlsStatus = await db.query(`
      SELECT relname, relrowsecurity 
      FROM pg_class 
      WHERE relnamespace = 'app'::regnamespace 
        AND relname = 'users'
    `);
    
    res.json({
      ok: true,
      connection: connectionTest.rows[0],
      tableInfo: tableInfo.rows,
      rlsStatus: rlsStatus.rows[0],
      message: 'Database connection and schema check completed'
    });
  } catch (error) {
    console.error('Database test failed:', error);
    res.status(500).json({ 
      ok: false, 
      error: 'Database test failed',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// Simple database test
router.get('/simple-test', async (req: Request, res: Response) => {
  try {
    const result = await db.query('SELECT 1 as test');
    res.json({ ok: true, test: result.rows[0].test });
  } catch (error) {
    res.status(500).json({ 
      ok: false, 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// GET /auth/me - Get current user info (enhanced with DB validation)
router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    // User data is already validated and attached by authenticateToken middleware
    const user = (req as any).user?.dbUser;
    
    if (!user) {
      return res.status(401).json({ 
        error: 'User not found or deleted', 
        code: 'USER_NOT_FOUND' 
      });
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        fullName: user.full_name,
        organizationId: user.organization_id,
        emailVerified: !!user.email_verified_at,
        createdAt: user.created_at,
        lastLoginAt: user.last_login_at
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /auth/check - Check authentication status
router.get('/check', checkAuth);

// GET /auth/debug-otp/:email - Debug endpoint to get latest OTP (development only)
router.get('/debug-otp/:email', async (req: Request, res: Response) => {
  try {
    const { email } = req.params;
    
    // Only allow in development
    if (process.env.NODE_ENV !== 'development') {
      return res.status(404).json({ ok: false, error: 'Not found' });
    }
    
    // Get latest OTP for this email
    const otpResult = await db.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (otpResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'No OTP found for this email' });
    }
    
    const otpRecord = otpResult.rows[0];
    const isExpired = new Date(otpRecord.expires_at) < new Date();
    
    res.json({
      ok: true,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      isExpired,
      createdAt: otpRecord.created_at
    });
  } catch (error) {
    console.error('Debug OTP error:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

// POST /auth/logout - Logout user
router.post('/logout', (req: Request, res: Response) => {
  try {
    // Clear the auth cookie using standardized helper
    clearAuthCookie(res);

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Failed to logout' });
  }
});

export default router;

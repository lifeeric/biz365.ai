import { Router, Request, Response } from 'express';
import { JWTService, authenticateToken } from '../lib/jwt';
import { PasswordService } from '../lib/password';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Register endpoint - Request OTP for signup
router.post('/register', async (req: Request, res: Response) => {
  try {
    console.log('Register request received:', { body: req.body, headers: req.headers });
    
    const { email, firstName, lastName, mobile, countryCode, organizationName } = req.body;

    // Validate required fields
    if (!email || !firstName || !lastName || !mobile || !organizationName) {
      console.log('Missing required fields:', { 
        email: !!email, 
        firstName: !!firstName, 
        lastName: !!lastName, 
        mobile: !!mobile,
        organizationName: !!organizationName 
      });
      return res.status(400).json({ 
        error: 'Email, first name, last name, mobile, and organization name are required' 
      });
    }

    // Validate email format
    if (!/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check if user already exists
    console.log('Checking if user exists for email:', email);
    const existingUser = await db.query('SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL', [email]);
    if (existingUser.rows.length > 0) {
      console.log('User already exists');
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Store pending user data temporarily (you could use Redis for this)
    const pendingUserData = {
      email,
      firstName,
      lastName,
      mobile: `${countryCode || '+1'}${mobile}`,
      organizationName,
      timestamp: new Date().toISOString()
    };

    // For now, we'll store it in a simple way - in production you'd use Redis
    console.log('Pending user data stored:', pendingUserData);

    // Request OTP for signup
    const { sendHtml } = await import('../services/email');
    const { renderOtpEmail } = await import('../templates/otp');
    const { hash } = await import('bcryptjs');
    
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_hash = await hash(code, 10); // Add salt rounds
    const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP request in database
    await db.query(
      `INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4)`,
      [email, 'signup', otp_hash, expires_at]
    );

    // Send OTP email
    try {
      const html = renderOtpEmail(code, 10);
      await sendHtml(email, 'Your Biz365 verification code', html);
      console.log('OTP email sent successfully to:', email);
    } catch (emailError) {
      console.error('Email sending error:', emailError);
      // Continue anyway for demo purposes
    }

    return res.status(200).json({
      message: 'OTP sent to your email. Please check your inbox and verify your account.',
      email: email,
      debug: process.env.NODE_ENV === 'development' ? { code } : undefined
    });

  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : undefined
    });
    
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Login endpoint - Request OTP for login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    if (!/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check if user exists
    const userResult = await db.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.status
      FROM app.users u
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'No account found with this email address' });
    }

    const user = userResult.rows[0];

    if (user.status !== 'active') {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    // Generate and send OTP
    const { sendHtml } = await import('../services/email');
    const { renderOtpEmail } = await import('../templates/otp');
    const { hash } = await import('bcryptjs');
    
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_hash = await hash(code, 10); // Add salt rounds
    const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP request in database
    await db.query(
      `INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4)`,
      [email, 'login', otp_hash, expires_at]
    );

    // Send OTP email
    try {
      const html = renderOtpEmail(code, 10);
      await sendHtml(email, 'Your Biz365 login code', html);
      console.log('Login OTP email sent successfully to:', email);
    } catch (emailError) {
      console.error('Email sending error:', emailError);
      // Continue anyway for demo purposes
    }

    return res.status(200).json({
      message: 'OTP sent to your email. Please check your inbox.',
      email: email,
      debug: process.env.NODE_ENV === 'development' ? { code } : undefined
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Login with OTP verification
router.post('/verify-login-otp', async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and OTP code are required' });
    }

    // Check if OTP is valid format
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid OTP format' });
    }

    // Verify OTP from database
    const { compare } = await import('bcryptjs');
    
    // Get the latest OTP request for this email
    const otpResult = await db.query(
      `SELECT otp_hash, expires_at, purpose FROM app.otp_requests 
       WHERE email = $1 AND purpose = 'login' AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [email]
    );

    if (otpResult.rows.length === 0) {
      return res.status(400).json({ error: 'OTP not found or expired' });
    }

    const { otp_hash } = otpResult.rows[0];

    // Verify OTP code
    const isValidOtp = await compare(code, otp_hash);
    if (!isValidOtp) {
      return res.status(400).json({ error: 'Invalid OTP code' });
    }

    // Get user with organization
    const userResult = await db.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.status, u.onboarding_completed,
             om.role as user_role, o.id as org_id, o.name as org_name
      FROM app.users u
      JOIN app.organization_members om ON om.user_id = u.id
      JOIN app.organizations o ON o.id = om.organization_id
      WHERE u.email = $1 AND u.deleted_at IS NULL AND om.status = 'active'
      ORDER BY om.created_at DESC LIMIT 1
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    if (user.status !== 'active') {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    // Update last login
    await db.query('UPDATE app.users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    // Mark OTP as verified
    await db.query(
      `UPDATE app.otp_requests SET verified_at = NOW() WHERE email = $1 AND purpose = 'login'`,
      [email]
    );

    // Generate JWT token
    const token = JWTService.generateToken({
      userId: user.id,
      email: user.email,
      orgId: user.org_id,
      role: user.user_role,
    });

    // Set token cookie
    JWTService.setTokenCookie(res, token);

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phone: user.phone,
        role: user.user_role,
        orgId: user.org_id,
        orgName: user.org_name,
        onboardingCompleted: user.onboarding_completed,
      },
    });

  } catch (error) {
    console.error('Login OTP verification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout endpoint
router.post('/logout', (req: Request, res: Response) => {
  JWTService.clearTokenCookie(res);
  return res.json({ message: 'Logout successful' });
});

// Get current user endpoint
router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userResult = await db.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.org_id, u.last_login,
             o.name as org_name
      FROM users u
      JOIN organizations o ON u.org_id = o.id
      WHERE u.id = $1
    `, [req.user!.userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        orgId: user.org_id,
        orgName: user.org_name,
        lastLogin: user.last_login,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password endpoint
router.post('/change-password', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    // Validate new password
    const passwordValidation = PasswordService.validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      return res.status(400).json({ 
        error: 'New password validation failed', 
        details: passwordValidation.errors 
      });
    }

    // Get current user
    const userResult = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user!.userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValidPassword = await PasswordService.comparePassword(currentPassword, userResult.rows[0].password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const newPasswordHash = await PasswordService.hashPassword(newPassword);

    // Update password
    await db.query('UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', 
      [newPasswordHash, req.user!.userId]);

    return res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// OTP verification endpoint
router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    const { email, code, firstName, lastName, mobile, organizationName } = req.body;

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and OTP code are required' });
    }

    // Check if OTP is valid format
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid OTP format' });
    }

    console.log(`OTP verification for ${email} with code: ${code}`);

    // Verify OTP from database
    const { compare } = await import('bcryptjs');
    
    // Get the latest OTP request for this email
    const otpResult = await db.query(
      `SELECT otp_hash, expires_at, purpose FROM app.otp_requests 
       WHERE email = $1 AND purpose = 'signup' AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [email]
    );

    if (otpResult.rows.length === 0) {
      return res.status(400).json({ error: 'OTP not found or expired' });
    }

    const { otp_hash, expires_at } = otpResult.rows[0];

    // Verify OTP code
    const isValidOtp = await compare(code, otp_hash);
    if (!isValidOtp) {
      return res.status(400).json({ error: 'Invalid OTP code' });
    }

    // Check if user already exists (double-check)
    const existingUser = await db.query('SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User already exists' });
    }

    // Create user and organization in transaction
    const result = await db.transaction(async (client: any) => {
      // Create organization
      const orgResult = await client.query(
        `INSERT INTO app.organizations (name, slug, subscription_tier, subscription_status, is_demo) 
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [organizationName, organizationName.toLowerCase().replace(/\s+/g, '-'), 'free', 'active', false]
      );
      const orgId = orgResult.rows[0].id;

      // Create user
      const userResult = await client.query(
        `INSERT INTO app.users (email, first_name, last_name, phone, email_verified_at, onboarding_completed, status) 
         VALUES ($1, $2, $3, $4, NOW(), false, 'active') RETURNING id, email, first_name, last_name, phone`,
        [email, firstName, lastName, mobile]
      );
      const user = userResult.rows[0];

      // Add user to organization as owner
      await client.query(
        `INSERT INTO app.organization_members (organization_id, user_id, role, status, joined_at) 
         VALUES ($1, $2, $3, $4, NOW())`,
        [orgId, user.id, 'owner', 'active']
      );

      // Mark OTP as verified
      await client.query(
        `UPDATE app.otp_requests SET verified_at = NOW() WHERE email = $1 AND purpose = 'signup'`,
        [email]
      );

      return { user, orgId };
    });

    // Generate JWT token
    const token = JWTService.generateToken({
      userId: result.user.id,
      email: result.user.email,
      orgId: result.orgId,
      role: 'owner',
    });

    // Set token cookie
    JWTService.setTokenCookie(res, token);

    return res.json({ 
      ok: true,
      message: 'Account created successfully!',
      token,
      user: {
        id: result.user.id,
        email: result.user.email,
        firstName: result.user.first_name,
        lastName: result.user.last_name,
        phone: result.user.phone,
        organizationId: result.orgId,
        role: 'owner',
        onboardingCompleted: false
      }
    });

  } catch (error) {
    console.error('OTP verification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Request OTP endpoint (for signup and login)
router.post('/request-otp', async (req: Request, res: Response) => {
  try {
    const { email, purpose = 'verify_email' } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    if (!/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // For login purpose, check if user exists
    if (purpose === 'login') {
      const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL', [email]);
      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: 'No account found with this email address' });
      }
    }

    // For signup purpose, check if user doesn't exist
    if (purpose === 'signup') {
      const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 AND deleted_at IS NULL', [email]);
      if (userResult.rows.length > 0) {
        return res.status(409).json({ error: 'User with this email already exists' });
      }
    }

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const { hash } = await import('bcryptjs');
    const otp_hash = await hash(code, 10); // Add salt rounds
    const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP request in database
    await db.query(
      `INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4)`,
      [email, purpose, otp_hash, expires_at]
    );
    
    console.log(`OTP for ${email} (${purpose}): ${code}`);
    
    try {
      // Import email functionality
      const { sendHtml } = await import('../services/email');
      const { renderOtpEmail } = await import('../templates/otp');
      
      // Generate email HTML
      const html = renderOtpEmail(code, 10);
      
      // Send email
      await sendHtml(email, 'Your Biz365 verification code', html);
      
      return res.json({ 
        ok: true,
        message: 'OTP sent successfully to your email'
      });
    } catch (emailError) {
      console.error('Email sending error:', emailError);
      // For demo purposes, still return success even if email fails
      return res.json({ 
        ok: true,
        message: 'OTP sent successfully (check console for code)',
        debug: process.env.NODE_ENV === 'development' ? { code } : undefined
      });
    }
  } catch (error) {
    console.error('Request OTP error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

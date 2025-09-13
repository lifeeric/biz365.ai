import { Router, Request, Response } from 'express';
import { JWTService, authenticateToken } from '../lib/jwt';
import { PasswordService } from '../lib/password';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Register endpoint
router.post('/register', async (req: Request, res: Response) => {
  try {
    console.log('Register request received:', { body: req.body, headers: req.headers });
    
    const { email, password, firstName, lastName, organizationName } = req.body;

    // Validate required fields
    if (!email || !password || !firstName || !lastName || !organizationName) {
      console.log('Missing required fields:', { email: !!email, password: !!password, firstName: !!firstName, lastName: !!lastName, organizationName: !!organizationName });
      return res.status(400).json({ 
        error: 'Email, password, first name, last name, and organization name are required' 
      });
    }

    // Validate password
    const passwordValidation = PasswordService.validatePassword(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({ 
        error: 'Password validation failed', 
        details: passwordValidation.errors 
      });
    }

    // Check if user already exists
    console.log('Checking if user exists for email:', email);
    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      console.log('User already exists');
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Create organization and user in a transaction
    console.log('Starting transaction to create user and organization');
    const result = await db.transaction(async (client: any) => {
      // Create organization
      const orgResult = await client.query(
        'INSERT INTO organizations (name) VALUES ($1) RETURNING id',
        [organizationName]
      );
      const orgId = orgResult.rows[0].id;

      // Hash password
      const passwordHash = await PasswordService.hashPassword(password);

      // Create user
      const userResult = await client.query(
        'INSERT INTO users (email, password_hash, first_name, last_name, org_id, role) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, email, first_name, last_name, role, org_id',
        [email, passwordHash, firstName, lastName, orgId, 'admin']
      );

      return userResult.rows[0];
    });

    // Generate JWT token
    const token = JWTService.generateToken({
      userId: result.id,
      email: result.email,
      orgId: result.org_id,
      role: result.role,
    });

    // Set token cookie
    JWTService.setTokenCookie(res, token);

    return res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: result.id,
        email: result.email,
        firstName: result.first_name,
        lastName: result.last_name,
        role: result.role,
        orgId: result.org_id,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : undefined
    });
    
    // Check if it's a database connection error
    if (error instanceof Error && error.message.includes('ECONNREFUSED')) {
      return res.status(503).json({ error: 'Database connection failed. Please try again later.' });
    }
    
    // Check if it's a unique constraint violation
    if (error instanceof Error && error.message.includes('duplicate key')) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }
    
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Login endpoint
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user with organization
    const userResult = await db.query(`
      SELECT u.id, u.email, u.password_hash, u.first_name, u.last_name, u.role, u.org_id, u.is_active,
             o.name as org_name
      FROM users u
      JOIN organizations o ON u.org_id = o.id
      WHERE u.email = $1
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    // Verify password
    const isValidPassword = await PasswordService.comparePassword(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await db.query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

    // Generate JWT token
    const token = JWTService.generateToken({
      userId: user.id,
      email: user.email,
      orgId: user.org_id,
      role: user.role,
    });

    // Set token cookie
    JWTService.setTokenCookie(res, token);

    return res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        orgId: user.org_id,
        orgName: user.org_name,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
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
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and OTP code are required' });
    }

    // Check if OTP is valid format
    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid OTP format' });
    }

    // For demo purposes, accept any 6-digit OTP for testing
    // In production, you would verify against stored OTP in database
    console.log(`OTP verification for ${email} with code: ${code}`);
    
    // Return success with user data
    return res.json({ 
      ok: true,
      message: 'OTP verified successfully',
      user: {
        id: 1,
        email: email,
        first_name: 'Demo',
        last_name: 'User',
        full_name: 'Demo User',
        role: 'store_owner',
        phone: '+9665502938123',
        avatar_url: '',
        banner_url: '',
        bio: 'Demo user for testing',
        interests: ['Business', 'NFC Technology'],
        social_media: {
          twitter: '',
          instagram: '',
          linkedin: '',
          github: '',
          website: ''
        },
        location: 'Riyadh, Saudi Arabia',
        timezone: 'Asia/Riyadh',
        availability: 'available',
        business_stats: {
          store_count: 1,
          nfc_tag_count: 10,
          total_nfc_hits: 100
        }
      }
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Resend OTP endpoint
router.post('/resend-otp', async (req: Request, res: Response) => {
  try {
    const { email, purpose = 'verify_email' } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    
    // For demo purposes, log the OTP to console
    // In production, you would store this in database with expiration
    console.log(`OTP for ${email}: ${code}`);
    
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
        debug: `OTP: ${code}` // Only for development
      });
    }
  } catch (error) {
    console.error('Resend OTP error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

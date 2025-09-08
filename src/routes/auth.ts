import { Router, Request, Response } from 'express';
import { JWTService, authenticateToken } from '../lib/jwt';
import { PasswordService } from '../lib/password';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Register endpoint
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, organizationName } = req.body;

    // Validate required fields
    if (!email || !password || !firstName || !lastName || !organizationName) {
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
    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Create organization and user in a transaction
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

// OTP verification endpoint (simplified for demo)
router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    const { mobile, otp } = req.body;

    if (!mobile || !otp) {
      return res.status(400).json({ error: 'Mobile number and OTP are required' });
    }

    // For demo purposes, accept any 6-digit OTP
    if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Invalid OTP format' });
    }

    // In a real implementation, you would verify the OTP with a service like Twilio
    // For now, we'll just return success
    return res.json({ 
      message: 'OTP verified successfully',
      user: {
        id: 1,
        email: 'demo@biz365.ai',
        firstName: 'Demo',
        lastName: 'User',
        role: 'admin',
        orgId: 1,
        orgName: 'Demo Organization'
      }
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Resend OTP endpoint (simplified for demo)
router.post('/resend-otp', async (req: Request, res: Response) => {
  try {
    const { mobile } = req.body;

    if (!mobile) {
      return res.status(400).json({ error: 'Mobile number is required' });
    }

    // In a real implementation, you would send OTP via SMS
    // For now, we'll just return success
    return res.json({ 
      message: 'OTP sent successfully',
      otp: '123456' // For demo purposes only
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

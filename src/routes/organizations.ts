import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Get organization details
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const orgResult = await db.query(`
      SELECT id, name, domain, settings, created_at, updated_at
      FROM organizations
      WHERE id = $1
    `, [req.user!.orgId]);

    if (orgResult.rows.length === 0) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    res.json({ organization: orgResult.rows[0] });
  } catch (error) {
    console.error('Get organization error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Update organization
router.put('/', authenticateToken, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const { name, domain, settings } = req.body;

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updateFields.push(`name = $${paramCount++}`);
      values.push(name);
    }

    if (domain !== undefined) {
      updateFields.push(`domain = $${paramCount++}`);
      values.push(domain);
    }

    if (settings !== undefined) {
      updateFields.push(`settings = $${paramCount++}`);
      values.push(JSON.stringify(settings));
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(req.user!.orgId);

    const query = `
      UPDATE organizations 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, name, domain, settings, created_at, updated_at
    `;

    const result = await db.query(query, values);

    res.json({ organization: result.rows[0] });
  } catch (error) {
    console.error('Update organization error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get organization users
router.get('/users', authenticateToken, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE u.org_id = $1';
    const values = [req.user!.orgId];
    let paramCount = 2;

    if (search) {
      whereClause += ` AND (u.email ILIKE $${paramCount} OR u.first_name ILIKE $${paramCount} OR u.last_name ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }

    const usersResult = await db.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.is_active, u.last_login, u.created_at
      FROM users u
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, Number(limit), offset]);

    const countResult = await db.query(`
      SELECT COUNT(*) as total
      FROM users u
      ${whereClause}
    `, values.slice(0, -2));

    res.json({
      users: usersResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get organization users error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Create user in organization
router.post('/users', authenticateToken, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, role = 'user' } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ 
        error: 'Email, password, first name, and last name are required' 
      });
    }

    // Check if user already exists
    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const { PasswordService } = await import('../lib/password');
    const passwordHash = await PasswordService.hashPassword(password);

    // Create user
    const userResult = await db.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, org_id, role)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, email, first_name, last_name, role, is_active, created_at
    `, [email, passwordHash, firstName, lastName, req.user!.orgId, role]);

    res.status(201).json({
      message: 'User created successfully',
      user: userResult.rows[0],
    });
  } catch (error) {
    console.error('Create user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user
router.put('/users/:userId', authenticateToken, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { firstName, lastName, role, isActive } = req.body;

    // Check if user exists and belongs to organization
    const userResult = await db.query(`
      SELECT id FROM users WHERE id = $1 AND org_id = $2
    `, [userId, req.user!.orgId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (firstName !== undefined) {
      updateFields.push(`first_name = $${paramCount++}`);
      values.push(firstName);
    }

    if (lastName !== undefined) {
      updateFields.push(`last_name = $${paramCount++}`);
      values.push(lastName);
    }

    if (role !== undefined) {
      updateFields.push(`role = $${paramCount++}`);
      values.push(role);
    }

    if (isActive !== undefined) {
      updateFields.push(`is_active = $${paramCount++}`);
      values.push(isActive);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const query = `
      UPDATE users 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, email, first_name, last_name, role, is_active, last_login, created_at, updated_at
    `;

    const result = await db.query(query, values);

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user
router.delete('/users/:userId', authenticateToken, requireRole(['admin']), async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    // Prevent deleting own account
    if (userId === req.user!.userId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Check if user exists and belongs to organization
    const userResult = await db.query(`
      SELECT id FROM users WHERE id = $1 AND org_id = $2
    `, [userId, req.user!.orgId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await db.query('DELETE FROM users WHERE id = $1', [userId]);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

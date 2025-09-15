import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import { SessionManager } from '../utils/sessionManager';
import { pool } from '../db/database';

const router = Router();

// Apply authentication to all admin routes
router.use(authenticateToken);
router.use(requireRole(['admin', 'super_admin']));

/**
 * DELETE /admin/users/:id - Delete a user and invalidate their sessions
 */
router.delete('/users/:id', async (req: Request, res: Response) => {
  try {
    const userId = req.params.id;
    
    // Check if user exists
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name 
      FROM app.users 
      WHERE id = $1 AND deleted_at IS NULL
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = userResult.rows[0];

    // Soft delete the user
    await pool.query(`
      UPDATE app.users 
      SET deleted_at = NOW(), is_active = false
      WHERE id = $1
    `, [userId]);

    // Invalidate all sessions for this user
    await SessionManager.invalidateUserSessions(userId);

    // Log the deletion
    console.log(`User deleted: ${user.email} (${user.first_name} ${user.last_name})`);

    res.json({
      success: true,
      message: 'User deleted successfully',
      user: {
        id: user.id,
        email: user.email,
        name: `${user.first_name} ${user.last_name}`
      }
    });

  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ 
      error: 'Failed to delete user',
      code: 'DELETE_ERROR'
    });
  }
});

/**
 * POST /admin/users/:id/restore - Restore a deleted user
 */
router.post('/users/:id/restore', async (req: Request, res: Response) => {
  try {
    const userId = req.params.id;
    
    // Restore the user
    const result = await pool.query(`
      UPDATE app.users 
      SET deleted_at = NULL, is_active = true
      WHERE id = $1
      RETURNING id, email, first_name, last_name
    `, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      message: 'User restored successfully',
      user: {
        id: user.id,
        email: user.email,
        name: `${user.first_name} ${user.last_name}`
      }
    });

  } catch (error) {
    console.error('Restore user error:', error);
    res.status(500).json({ 
      error: 'Failed to restore user',
      code: 'RESTORE_ERROR'
    });
  }
});

/**
 * POST /admin/users/:id/deactivate - Deactivate a user
 */
router.post('/users/:id/deactivate', async (req: Request, res: Response) => {
  try {
    const userId = req.params.id;
    
    // Deactivate the user
    const result = await pool.query(`
      UPDATE app.users 
      SET is_active = false
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id, email, first_name, last_name
    `, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = result.rows[0];

    // Invalidate all sessions for this user
    await SessionManager.invalidateUserSessions(userId);

    res.json({
      success: true,
      message: 'User deactivated successfully',
      user: {
        id: user.id,
        email: user.email,
        name: `${user.first_name} ${user.last_name}`
      }
    });

  } catch (error) {
    console.error('Deactivate user error:', error);
    res.status(500).json({ 
      error: 'Failed to deactivate user',
      code: 'DEACTIVATE_ERROR'
    });
  }
});

/**
 * POST /admin/users/:id/activate - Activate a user
 */
router.post('/users/:id/activate', async (req: Request, res: Response) => {
  try {
    const userId = req.params.id;
    
    // Activate the user
    const result = await pool.query(`
      UPDATE app.users 
      SET is_active = true
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id, email, first_name, last_name
    `, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      message: 'User activated successfully',
      user: {
        id: user.id,
        email: user.email,
        name: `${user.first_name} ${user.last_name}`
      }
    });

  } catch (error) {
    console.error('Activate user error:', error);
    res.status(500).json({ 
      error: 'Failed to activate user',
      code: 'ACTIVATE_ERROR'
    });
  }
});

export default router;

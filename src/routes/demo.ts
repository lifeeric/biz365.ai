import { Router, Request, Response } from 'express';
import { query } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Get demo status for current user
 */
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const result = await query('SELECT app.get_demo_status($1) as demo_status', [userEmail]);
    const demoStatus = result.rows[0].demo_status;

    res.json({
      success: true,
      data: demoStatus
    });
  } catch (error: any) {
    console.error('Demo status error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get demo status' 
    });
  }
});

/**
 * Initialize demo for current user
 */
router.post('/initialize', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const result = await query('SELECT app.initialize_demo_for_user($1) as demo_record', [userEmail]);
    const demoRecord = result.rows[0].demo_record;

    res.json({
      success: true,
      data: {
        id: demoRecord.id,
        startDate: demoRecord.demo_start_date,
        durationDays: demoRecord.demo_duration_days,
        isActive: demoRecord.is_active
      }
    });
  } catch (error: any) {
    console.error('Demo initialization error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to initialize demo' 
    });
  }
});

/**
 * Reset demo for current user (admin only)
 */
router.post('/reset', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Check if user is admin (you can modify this logic based on your admin system)
    const userResult = await query(
      'SELECT role FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );
    
    if (!userResult.rows[0] || userResult.rows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Reset demo for user
    await query(
      'UPDATE app.demo_tracking SET deleted_at = NOW() WHERE user_id = (SELECT id FROM app.users WHERE email = $1)',
      [userEmail]
    );

    // Initialize new demo
    const result = await query('SELECT app.initialize_demo_for_user($1) as demo_record', [userEmail]);
    const demoRecord = result.rows[0].demo_record;

    res.json({
      success: true,
      message: 'Demo reset successfully',
      data: {
        id: demoRecord.id,
        startDate: demoRecord.demo_start_date,
        durationDays: demoRecord.demo_duration_days,
        isActive: demoRecord.is_active
      }
    });
  } catch (error: any) {
    console.error('Demo reset error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to reset demo' 
    });
  }
});

/**
 * Extend demo for current user (admin only)
 */
router.post('/extend', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userEmail = req.user?.email;
    const { additionalDays = 7 } = req.body;

    if (!userEmail) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Check if user is admin
    const userResult = await query(
      'SELECT role FROM app.users WHERE email = $1 AND deleted_at IS NULL',
      [userEmail]
    );
    
    if (!userResult.rows[0] || userResult.rows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Extend demo duration
    const result = await query(`
      UPDATE app.demo_tracking 
      SET demo_duration_days = demo_duration_days + $2,
          updated_at = NOW()
      WHERE user_id = (SELECT id FROM app.users WHERE email = $1)
        AND deleted_at IS NULL
      RETURNING *
    `, [userEmail, additionalDays]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Demo record not found' });
    }

    const demoRecord = result.rows[0];

    res.json({
      success: true,
      message: `Demo extended by ${additionalDays} days`,
      data: {
        id: demoRecord.id,
        startDate: demoRecord.demo_start_date,
        durationDays: demoRecord.demo_duration_days,
        isActive: demoRecord.is_active
      }
    });
  } catch (error: any) {
    console.error('Demo extension error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to extend demo' 
    });
  }
});

export default router;

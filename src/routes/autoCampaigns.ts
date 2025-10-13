import express, { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { pool } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Helper function to get user's organization ID
const getUserOrgId = (req: Request): string => {
  return (req as any).user?.orgId;
};

// Helper function to get user ID
const getUserId = (req: Request): string => {
  return (req as any).user?.userId;
};

// GET /api/autocampaigns/drafts - Get all draft AutoCampaigns
router.get('/drafts', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT 
        id, autocampaign_id, name, type, offer_mode, status,
        audience_count, channels, content_config, template_config,
        loyalty_points, discount_config, free_item_config,
        schedule_config, is_automated, recurrence_config,
        validation_errors, created_at, updated_at
      FROM app.autocampaign_drafts
      WHERE organization_id = $1 AND user_id = $2
      ORDER BY created_at DESC
    `, [organizationId, userId]);

    res.json({
      success: true,
      drafts: result.rows
    });
  } catch (error) {
    console.error('Error fetching AutoCampaign drafts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch AutoCampaign drafts'
    });
  }
});

// GET /api/autocampaigns/history - Get all AutoCampaign history
router.get('/history', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { page = 1, limit = 20, status, type, offer_mode } = req.query;

    let query = `
      SELECT 
        id, autocampaign_id, name, type, offer_mode,
        execution_status, execution_started_at, execution_completed_at,
        target_audience_count, successful_deliveries, failed_deliveries,
        channel_performance, loyalty_points_issued, loyalty_recipients,
        offer_redemptions, response_rate, engagement_metrics,
        outcome_summary, created_at, updated_at
      FROM app.autocampaign_history
      WHERE organization_id = $1 AND user_id = $2
    `;
    
    const queryParams: any[] = [organizationId, userId];
    let paramCount = 2;

    // Add filters
    if (status) {
      query += ` AND execution_status = $${++paramCount}`;
      queryParams.push(status);
    }
    if (type) {
      query += ` AND type = $${++paramCount}`;
      queryParams.push(type);
    }
    if (offer_mode) {
      query += ` AND offer_mode = $${++paramCount}`;
      queryParams.push(offer_mode);
    }

    query += ` ORDER BY created_at DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(parseInt(limit as string), (parseInt(page as string) - 1) * parseInt(limit as string));

    const result = await pool.query(query, queryParams);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM app.autocampaign_history
      WHERE organization_id = $1 AND user_id = $2
    `;
    const countParams: any[] = [organizationId, userId];
    let countParamCount = 2;

    if (status) {
      countQuery += ` AND execution_status = $${++countParamCount}`;
      countParams.push(status);
    }
    if (type) {
      countQuery += ` AND type = $${++countParamCount}`;
      countParams.push(type);
    }
    if (offer_mode) {
      countQuery += ` AND offer_mode = $${++countParamCount}`;
      countParams.push(offer_mode);
    }

    const countResult = await pool.query(countQuery, countParams);

    res.json({
      success: true,
      history: result.rows,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / parseInt(limit as string))
      }
    });
  } catch (error) {
    console.error('Error fetching AutoCampaign history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch AutoCampaign history'
    });
  }
});

// POST /api/autocampaigns/drafts - Create new AutoCampaign draft
router.post('/drafts', [
  authenticateToken,
  body('name').notEmpty().withMessage('Name is required'),
  body('type').isIn(['birthday', 'anniversary', 'data_collection', 'custom']).withMessage('Invalid type'),
  body('offer_mode').isIn(['wishing_only', 'loyalty_incentive', 'discount', 'free_item']).withMessage('Invalid offer mode'),
  body('channels').isArray().withMessage('Channels must be an array'),
  body('content_config').isObject().withMessage('Content config must be an object'),
  body('schedule_config').isObject().withMessage('Schedule config must be an object')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const {
      name, type, offer_mode, audience_criteria, channels, channel_config,
      content_config, template_config, loyalty_points, discount_config,
      free_item_config, schedule_config, is_automated, recurrence_config
    } = req.body;

    // Generate AutoCampaign ID
    const autocampaignIdResult = await pool.query('SELECT generate_autocampaign_id() as id');
    const autocampaignId = autocampaignIdResult.rows[0].id;

    // Calculate audience count (placeholder for now)
    const audienceCount = 0;

    const result = await pool.query(`
      INSERT INTO app.autocampaign_drafts (
        organization_id, user_id, autocampaign_id, name, type, offer_mode,
        audience_criteria, audience_count, channels, channel_config,
        content_config, template_config, loyalty_points, discount_config,
        free_item_config, schedule_config, is_automated, recurrence_config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *
    `, [
      organizationId, userId, autocampaignId, name, type, offer_mode,
      JSON.stringify(audience_criteria || {}), audienceCount,
      JSON.stringify(channels || []), JSON.stringify(channel_config || {}),
      JSON.stringify(content_config || {}), JSON.stringify(template_config || {}),
      loyalty_points || 0, JSON.stringify(discount_config || {}),
      JSON.stringify(free_item_config || {}), JSON.stringify(schedule_config || {}),
      is_automated || false, JSON.stringify(recurrence_config || {})
    ]);

    res.status(201).json({
      success: true,
      draft: result.rows[0],
      message: 'AutoCampaign draft created successfully'
    });
  } catch (error) {
    console.error('Error creating AutoCampaign draft:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create AutoCampaign draft'
    });
  }
});

// PUT /api/autocampaigns/drafts/:id - Update AutoCampaign draft
router.put('/drafts/:id', [
  authenticateToken,
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('type').optional().isIn(['birthday', 'anniversary', 'data_collection', 'custom']).withMessage('Invalid type'),
  body('offer_mode').optional().isIn(['wishing_only', 'loyalty_incentive', 'discount', 'free_item']).withMessage('Invalid offer mode')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const draftId = req.params.id;
    const updateData = req.body;

    // Build dynamic update query
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramCount = 0;

    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== undefined) {
        updateFields.push(`${key} = $${++paramCount}`);
        if (typeof updateData[key] === 'object') {
          updateValues.push(JSON.stringify(updateData[key]));
        } else {
          updateValues.push(updateData[key]);
        }
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No fields to update'
      });
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(organizationId, userId, draftId);

    const result = await pool.query(`
      UPDATE app.autocampaign_drafts
      SET ${updateFields.join(', ')}
      WHERE organization_id = $${++paramCount} AND user_id = $${++paramCount} AND id = $${++paramCount}
      RETURNING *
    `, updateValues);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'AutoCampaign draft not found'
      });
    }

    res.json({
      success: true,
      draft: result.rows[0],
      message: 'AutoCampaign draft updated successfully'
    });
  } catch (error) {
    console.error('Error updating AutoCampaign draft:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update AutoCampaign draft'
    });
  }
});

// DELETE /api/autocampaigns/drafts/:id - Delete AutoCampaign draft
router.delete('/drafts/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const draftId = req.params.id;

    const result = await pool.query(`
      DELETE FROM app.autocampaign_drafts
      WHERE organization_id = $1 AND user_id = $2 AND id = $3
      RETURNING *
    `, [organizationId, userId, draftId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'AutoCampaign draft not found'
      });
    }

    res.json({
      success: true,
      message: 'AutoCampaign draft deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting AutoCampaign draft:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete AutoCampaign draft'
    });
  }
});

// POST /api/autocampaigns/drafts/:id/execute - Execute AutoCampaign draft
router.post('/drafts/:id/execute', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const draftId = req.params.id;

    // Get the draft
    const draftResult = await pool.query(`
      SELECT * FROM app.autocampaign_drafts
      WHERE organization_id = $1 AND user_id = $2 AND id = $3
    `, [organizationId, userId, draftId]);

    if (draftResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'AutoCampaign draft not found'
      });
    }

    const draft = draftResult.rows[0];

    // Validate draft before execution
    if (draft.status !== 'ready') {
      return res.status(400).json({
        success: false,
        error: 'AutoCampaign draft is not ready for execution'
      });
    }

    // Move draft to history
    const historyResult = await pool.query(`
      INSERT INTO app.autocampaign_history (
        organization_id, user_id, autocampaign_id, name, type, offer_mode,
        execution_status, target_audience_count, config_snapshot
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [
      organizationId, userId, draft.autocampaign_id, draft.name, draft.type, draft.offer_mode,
      'scheduled', draft.audience_count, JSON.stringify(draft)
    ]);

    // Delete the draft
    await pool.query(`
      DELETE FROM app.autocampaign_drafts
      WHERE id = $1
    `, [draftId]);

    res.json({
      success: true,
      history: historyResult.rows[0],
      message: 'AutoCampaign execution started'
    });
  } catch (error) {
    console.error('Error executing AutoCampaign:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute AutoCampaign'
    });
  }
});

// GET /api/autocampaigns/settings - Get AutoCampaign settings
router.get('/settings', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT 
        always_wish_birthdays, always_wish_anniversaries, default_loyalty_points,
        default_channels, auto_execution_enabled, execution_time_offset,
        retry_failed_deliveries, max_retry_attempts, notify_on_completion,
        notify_on_failure, created_at, updated_at
      FROM app.autocampaign_settings
      WHERE organization_id = $1 AND user_id = $2
    `, [organizationId, userId]);

    if (result.rows.length === 0) {
      // Create default settings if none exist
      const defaultResult = await pool.query(`
        INSERT INTO app.autocampaign_settings (
          organization_id, user_id, always_wish_birthdays, always_wish_anniversaries,
          default_loyalty_points, default_channels, auto_execution_enabled,
          execution_time_offset, retry_failed_deliveries, max_retry_attempts,
          notify_on_completion, notify_on_failure
        ) VALUES ($1, $2, true, true, 10, $3, true, 0, true, 3, true, true)
        RETURNING *
      `, [organizationId, userId, JSON.stringify(['email', 'sms'])]);

      return res.json({
        success: true,
        settings: defaultResult.rows[0]
      });
    }

    res.json({
      success: true,
      settings: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching AutoCampaign settings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch AutoCampaign settings'
    });
  }
});

// PUT /api/autocampaigns/settings - Update AutoCampaign settings
router.put('/settings', [
  authenticateToken,
  body('always_wish_birthdays').optional().isBoolean(),
  body('always_wish_anniversaries').optional().isBoolean(),
  body('default_loyalty_points').optional().isInt({ min: 0 }),
  body('default_channels').optional().isArray(),
  body('auto_execution_enabled').optional().isBoolean(),
  body('execution_time_offset').optional().isInt(),
  body('retry_failed_deliveries').optional().isBoolean(),
  body('max_retry_attempts').optional().isInt({ min: 1, max: 10 }),
  body('notify_on_completion').optional().isBoolean(),
  body('notify_on_failure').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const updateData = req.body;

    // Build dynamic update query
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramCount = 0;

    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== undefined) {
        updateFields.push(`${key} = $${++paramCount}`);
        if (typeof updateData[key] === 'object') {
          updateValues.push(JSON.stringify(updateData[key]));
        } else {
          updateValues.push(updateData[key]);
        }
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No fields to update'
      });
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(organizationId, userId);

    const result = await pool.query(`
      UPDATE app.autocampaign_settings
      SET ${updateFields.join(', ')}
      WHERE organization_id = $${++paramCount} AND user_id = $${++paramCount}
      RETURNING *
    `, updateValues);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'AutoCampaign settings not found'
      });
    }

    res.json({
      success: true,
      settings: result.rows[0],
      message: 'AutoCampaign settings updated successfully'
    });
  } catch (error) {
    console.error('Error updating AutoCampaign settings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update AutoCampaign settings'
    });
  }
});

// GET /api/autocampaigns/audience-analysis - Get audience analysis for AutoCampaigns
router.get('/audience-analysis', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    // Get customer data completeness analysis
    const customerAnalysis = await pool.query(`
      SELECT 
        COUNT(*) as total_customers,
        COUNT(CASE WHEN phone IS NOT NULL AND phone != '' THEN 1 END) as with_phone,
        COUNT(CASE WHEN phone IS NULL OR phone = '' THEN 1 END) as without_phone,
        COUNT(CASE WHEN email IS NOT NULL AND email != '' THEN 1 END) as with_email,
        COUNT(CASE WHEN email IS NULL OR email = '' THEN 1 END) as without_email,
        COUNT(CASE WHEN birth_date IS NOT NULL THEN 1 END) as with_birth_date,
        COUNT(CASE WHEN birth_date IS NULL THEN 1 END) as without_birth_date,
        COUNT(CASE WHEN anniversary_date IS NOT NULL THEN 1 END) as with_anniversary_date,
        COUNT(CASE WHEN anniversary_date IS NULL THEN 1 END) as without_anniversary_date
      FROM app.customers
      WHERE organization_id = $1
    `, [organizationId]);

    // Get upcoming birthdays and anniversaries
    const upcomingEvents = await pool.query(`
      SELECT 
        'birthday' as event_type,
        COUNT(*) as count,
        DATE_TRUNC('month', birth_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM birth_date))) as event_month
      FROM app.customers
      WHERE organization_id = $1 AND birth_date IS NOT NULL
        AND DATE_TRUNC('month', birth_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM birth_date))) >= DATE_TRUNC('month', CURRENT_DATE)
        AND DATE_TRUNC('month', birth_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM birth_date))) <= DATE_TRUNC('month', CURRENT_DATE + INTERVAL '12 months')
      GROUP BY event_month
      
      UNION ALL
      
      SELECT 
        'anniversary' as event_type,
        COUNT(*) as count,
        DATE_TRUNC('month', anniversary_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM anniversary_date))) as event_month
      FROM app.customers
      WHERE organization_id = $1 AND anniversary_date IS NOT NULL
        AND DATE_TRUNC('month', anniversary_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM anniversary_date))) >= DATE_TRUNC('month', CURRENT_DATE)
        AND DATE_TRUNC('month', anniversary_date + INTERVAL '1 year' * (EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM anniversary_date))) <= DATE_TRUNC('month', CURRENT_DATE + INTERVAL '12 months')
      GROUP BY event_month
      
      ORDER BY event_month
    `, [organizationId]);

    res.json({
      success: true,
      analysis: {
        customerData: customerAnalysis.rows[0],
        upcomingEvents: upcomingEvents.rows
      }
    });
  } catch (error) {
    console.error('Error fetching audience analysis:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch audience analysis'
    });
  }
});

export default router;
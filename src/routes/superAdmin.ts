/**
 * Super Admin Routes
 * API endpoints for Biz365 platform administration
 * View and manage all organizations, users, and customers
 */

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { isSuperAdmin } from '../middleware/superAdmin';
import { pool } from '../db/pg';

const router = Router();

// Apply authentication and super admin middleware to all routes
router.use(authenticateToken);
router.use(isSuperAdmin);

// =====================================================
// ORGANIZATIONS MANAGEMENT
// =====================================================

/**
 * GET /api/super-admin/organizations
 * Get all organizations with statistics
 */
router.get('/organizations', async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 20, search = '', status = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereConditions = ['o.deleted_at IS NULL'];
    const values: any[] = [];
    let paramCount = 0;

    // Search filter
    if (search) {
      paramCount++;
      whereConditions.push(`(o.name ILIKE $${paramCount} OR o.email ILIKE $${paramCount})`);
      values.push(`%${search}%`);
    }

    // Status filter
    if (status) {
      paramCount++;
      whereConditions.push(`o.is_active = $${paramCount}`);
      values.push(status === 'active');
    }

    const whereClause = whereConditions.join(' AND ');

    // Get organizations with comprehensive stats
    const query = `
      SELECT 
        o.id,
        o.name,
        o.email,
        o.phone,
        o.industry,
        o.business_type,
        o.is_active,
        o.is_demo,
        o.created_at,
        o.updated_at,
        
        -- User stats
        COUNT(DISTINCT u.id) as total_users,
        COUNT(DISTINCT CASE WHEN u.is_active = true THEN u.id END) as active_users,
        COUNT(DISTINCT CASE WHEN u.role = 'owner' THEN u.id END) as owners,
        COUNT(DISTINCT CASE WHEN u.role = 'admin' THEN u.id END) as admins,
        
        -- Customer stats
        COUNT(DISTINCT c.id) as total_customers,
        COUNT(DISTINCT CASE WHEN c.customer_status = 'active' THEN c.id END) as active_customers,
        COUNT(DISTINCT CASE WHEN c.created_at > NOW() - INTERVAL '30 days' THEN c.id END) as new_customers_30d,
        
        -- Campaign stats
        COUNT(DISTINCT cam.id) as total_campaigns,
        COUNT(DISTINCT CASE WHEN cam.status = 'active' THEN cam.id END) as active_campaigns,
        
        -- QR Code stats
        COUNT(DISTINCT qr.id) as total_qr_codes,
        COUNT(DISTINCT qrs.id) as total_qr_scans,
        
        -- Membership stats
        COUNT(DISTINCT mp.id) as total_membership_plans,
        COUNT(DISTINCT m.id) as total_memberships,
        COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END) as active_memberships,
        
        -- Loyalty stats
        COALESCE(SUM(DISTINCT ll.points_earned), 0) as total_loyalty_points_issued,
        
        -- WhatsApp stats
        COUNT(DISTINCT ct.id) as total_whatsapp_threads,
        COUNT(DISTINCT cm.id) as total_whatsapp_messages
        
      FROM app.organizations o
      LEFT JOIN app.users u ON o.id = u.organization_id AND u.deleted_at IS NULL
      LEFT JOIN app.customers c ON o.id = c.organization_id AND c.deleted_at IS NULL
      LEFT JOIN app.campaigns cam ON o.id = cam.organization_id AND cam.deleted_at IS NULL
      LEFT JOIN app.qr_codes qr ON o.id = qr.organization_id AND qr.deleted_at IS NULL
      LEFT JOIN app.qr_scans qrs ON qr.id = qrs.qr_code_id
      LEFT JOIN app.membership_plans mp ON o.id = mp.organization_id
      LEFT JOIN app.memberships m ON o.id = m.organization_id
      LEFT JOIN app.loyalty_ledger ll ON o.id = ll.organization_id
      LEFT JOIN app.chat_threads ct ON o.id = ct.organization_id
      LEFT JOIN app.chat_messages cm ON ct.id = cm.thread_id
      WHERE ${whereClause}
      GROUP BY o.id, o.name, o.email, o.phone, o.industry, o.business_type, 
               o.is_active, o.is_demo, o.created_at, o.updated_at
      ORDER BY o.created_at DESC
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `;

    values.push(Number(limit), offset);

    const result = await pool.query(query, values);

    // Get total count
    const countQuery = `
      SELECT COUNT(DISTINCT o.id) as total
      FROM app.organizations o
      WHERE ${whereConditions.join(' AND ')}
    `;
    
    const countResult = await pool.query(countQuery, values.slice(0, paramCount));
    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organizations',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id
 * Get detailed information about a specific organization
 */
router.get('/organizations/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        o.*,
        
        -- User stats
        COUNT(DISTINCT u.id) as total_users,
        COUNT(DISTINCT CASE WHEN u.is_active = true THEN u.id END) as active_users,
        
        -- Customer stats
        COUNT(DISTINCT c.id) as total_customers,
        COUNT(DISTINCT CASE WHEN c.customer_status = 'active' THEN c.id END) as active_customers,
        
        -- Campaign stats
        COUNT(DISTINCT cam.id) as total_campaigns,
        COUNT(DISTINCT CASE WHEN cam.status = 'active' THEN cam.id END) as active_campaigns,
        
        -- Revenue stats (from memberships and payments)
        COALESCE(SUM(DISTINCT mt.amount), 0) as total_revenue,
        COALESCE(SUM(DISTINCT CASE WHEN mt.created_at > NOW() - INTERVAL '30 days' THEN mt.amount END), 0) as revenue_30d
        
      FROM app.organizations o
      LEFT JOIN app.users u ON o.id = u.organization_id AND u.deleted_at IS NULL
      LEFT JOIN app.customers c ON o.id = c.organization_id AND c.deleted_at IS NULL
      LEFT JOIN app.campaigns cam ON o.id = cam.organization_id AND cam.deleted_at IS NULL
      LEFT JOIN app.membership_transactions mt ON o.id = mt.organization_id AND mt.payment_status = 'completed'
      WHERE o.id = $1 AND o.deleted_at IS NULL
      GROUP BY o.id
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Organization not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization details',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/users
 * Get all users belonging to an organization
 */
router.get('/organizations/:id/users', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const query = `
      SELECT 
        u.id,
        u.email,
        u.phone,
        u.firstname,
        u.lastname,
        u.role,
        u.is_active,
        u.email_verified,
        u.created_at,
        u.last_login_at,
        
        -- Customer creation stats
        COUNT(DISTINCT c.id) as customers_created
        
      FROM app.users u
      LEFT JOIN app.customers c ON u.id = c.created_by AND c.deleted_at IS NULL
      WHERE u.organization_id = $1 AND u.deleted_at IS NULL
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await pool.query(query, [id, Number(limit), offset]);

    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) as total FROM app.users WHERE organization_id = $1 AND deleted_at IS NULL',
      [id]
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit))
      }
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/users:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization users',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/customers
 * Get all customers belonging to an organization
 */
router.get('/organizations/:id/customers', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20, status = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'c.organization_id = $1 AND c.deleted_at IS NULL';
    const values: any[] = [id];

    if (status) {
      values.push(status);
      whereClause += ` AND c.customer_status = $${values.length}`;
    }

    const query = `
      SELECT 
        c.id,
        c.firstname,
        c.lastname,
        c.email,
        c.phone,
        c.customer_status,
        c.customer_source,
        c.created_at,
        
        -- Creator info
        u.email as created_by_email,
        u.firstname as created_by_firstname,
        
        -- Activity stats
        COUNT(DISTINCT ll.id) as loyalty_transactions,
        COALESCE(SUM(ll.points_earned), 0) as total_points_earned,
        COUNT(DISTINCT m.id) as active_memberships
        
      FROM app.customers c
      LEFT JOIN app.users u ON c.created_by = u.id
      LEFT JOIN app.loyalty_ledger ll ON c.id = ll.customer_id
      LEFT JOIN app.memberships m ON c.id = m.customer_id AND m.status = 'active'
      WHERE ${whereClause}
      GROUP BY c.id, u.email, u.firstname
      ORDER BY c.created_at DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;

    values.push(Number(limit), offset);

    const result = await pool.query(query, values);

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM app.customers c WHERE ${whereClause}`,
      [id, ...(status ? [status] : [])]
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit))
      }
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/customers:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization customers',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/stats
 * Get real-time statistics for an organization
 */
router.get('/organizations/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get comprehensive stats
    const statsQuery = `
      WITH org_stats AS (
        SELECT 
          -- Users
          COUNT(DISTINCT u.id) FILTER (WHERE u.is_active = true) as active_users,
          COUNT(DISTINCT u.id) as total_users,
          
          -- Customers
          COUNT(DISTINCT c.id) FILTER (WHERE c.customer_status = 'active') as active_customers,
          COUNT(DISTINCT c.id) as total_customers,
          COUNT(DISTINCT c.id) FILTER (WHERE c.created_at > NOW() - INTERVAL '7 days') as new_customers_7d,
          COUNT(DISTINCT c.id) FILTER (WHERE c.created_at > NOW() - INTERVAL '30 days') as new_customers_30d,
          
          -- Campaigns
          COUNT(DISTINCT cam.id) FILTER (WHERE cam.status = 'active') as active_campaigns,
          COUNT(DISTINCT cam.id) as total_campaigns,
          COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type = 'email_sent') as total_emails_sent,
          COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type = 'sms_sent') as total_sms_sent,
          COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type LIKE '%whatsapp%') as total_whatsapp_sent,
          
          -- QR Codes
          COUNT(DISTINCT qr.id) as total_qr_codes,
          COUNT(DISTINCT qrs.id) as total_qr_scans,
          COUNT(DISTINCT qrs.session_id) as unique_qr_scans,
          
          -- Memberships
          COUNT(DISTINCT mp.id) as total_membership_plans,
          COUNT(DISTINCT m.id) FILTER (WHERE m.status = 'active') as active_memberships,
          COALESCE(SUM(DISTINCT mt.amount) FILTER (WHERE mt.payment_status = 'completed'), 0) as membership_revenue,
          
          -- Loyalty
          COALESCE(SUM(ll.points_earned), 0) as total_loyalty_points_issued,
          COALESCE(SUM(ll.points_redeemed), 0) as total_loyalty_points_redeemed,
          COUNT(DISTINCT ll.customer_id) as loyalty_active_customers,
          
          -- WhatsApp
          COUNT(DISTINCT ct.id) as whatsapp_threads,
          COUNT(DISTINCT cm.id) as whatsapp_messages,
          COUNT(DISTINCT cm.id) FILTER (WHERE cm.direction = 'inbound') as whatsapp_received,
          COUNT(DISTINCT cm.id) FILTER (WHERE cm.direction = 'outbound') as whatsapp_sent
          
        FROM app.organizations o
        LEFT JOIN app.users u ON o.id = u.organization_id AND u.deleted_at IS NULL
        LEFT JOIN app.customers c ON o.id = c.organization_id AND c.deleted_at IS NULL
        LEFT JOIN app.campaigns cam ON o.id = cam.organization_id AND cam.deleted_at IS NULL
        LEFT JOIN app.campaign_analytics ca ON cam.id = ca.campaign_id
        LEFT JOIN app.qr_codes qr ON o.id = qr.organization_id AND qr.deleted_at IS NULL
        LEFT JOIN app.qr_scans qrs ON qr.id = qrs.qr_code_id
        LEFT JOIN app.membership_plans mp ON o.id = mp.organization_id
        LEFT JOIN app.memberships m ON o.id = m.organization_id
        LEFT JOIN app.membership_transactions mt ON o.id = mt.organization_id
        LEFT JOIN app.loyalty_ledger ll ON o.id = ll.organization_id
        LEFT JOIN app.chat_threads ct ON o.id = ct.organization_id
        LEFT JOIN app.chat_messages cm ON ct.id = cm.thread_id
        WHERE o.id = $1 AND o.deleted_at IS NULL
      )
      SELECT * FROM org_stats
    `;

    const result = await pool.query(statsQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Organization not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/campaigns
 * Get all campaigns for an organization
 */
router.get('/organizations/:id/campaigns', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const query = `
      SELECT 
        c.id,
        c.campaign_name,
        c.campaign_title,
        c.description,
        c.status,
        c.channels,
        c.start_date,
        c.end_date,
        c.created_at,
        
        -- Creator info
        u.email as created_by_email,
        
        -- Campaign stats
        cl.full_url as campaign_link,
        cl.click_count,
        COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type LIKE '%sent%') as total_sent,
        COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type LIKE '%opened%') as total_opened,
        COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type LIKE '%clicked%') as total_clicked
        
      FROM app.campaigns c
      LEFT JOIN app.users u ON c.created_by = u.id
      LEFT JOIN app.campaign_links cl ON c.id = cl.campaign_id
      LEFT JOIN app.campaign_analytics ca ON c.id = ca.campaign_id
      WHERE c.organization_id = $1 AND c.deleted_at IS NULL
      GROUP BY c.id, u.email, cl.full_url, cl.click_count
      ORDER BY c.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await pool.query(query, [id, Number(limit), offset]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/campaigns:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization campaigns',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/dashboard
 * Get platform-wide dashboard statistics
 */
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const query = `
      SELECT 
        -- Organizations
        COUNT(DISTINCT o.id) as total_organizations,
        COUNT(DISTINCT CASE WHEN o.is_active = true THEN o.id END) as active_organizations,
        COUNT(DISTINCT CASE WHEN o.is_demo = true THEN o.id END) as demo_organizations,
        COUNT(DISTINCT CASE WHEN o.created_at > NOW() - INTERVAL '7 days' THEN o.id END) as new_orgs_7d,
        COUNT(DISTINCT CASE WHEN o.created_at > NOW() - INTERVAL '30 days' THEN o.id END) as new_orgs_30d,
        
        -- Users
        COUNT(DISTINCT u.id) as total_users,
        COUNT(DISTINCT CASE WHEN u.is_active = true THEN u.id END) as active_users,
        COUNT(DISTINCT CASE WHEN u.created_at > NOW() - INTERVAL '7 days' THEN u.id END) as new_users_7d,
        
        -- Customers
        COUNT(DISTINCT c.id) as total_customers,
        COUNT(DISTINCT CASE WHEN c.customer_status = 'active' THEN c.id END) as active_customers,
        COUNT(DISTINCT CASE WHEN c.created_at > NOW() - INTERVAL '7 days' THEN c.id END) as new_customers_7d,
        COUNT(DISTINCT CASE WHEN c.created_at > NOW() - INTERVAL '30 days' THEN c.id END) as new_customers_30d,
        
        -- Campaigns
        COUNT(DISTINCT cam.id) as total_campaigns,
        COUNT(DISTINCT CASE WHEN cam.status = 'active' THEN cam.id END) as active_campaigns,
        COUNT(DISTINCT ca.id) FILTER (WHERE ca.event_type LIKE '%sent%') as total_messages_sent,
        
        -- QR Codes
        COUNT(DISTINCT qr.id) as total_qr_codes,
        COUNT(DISTINCT qrs.id) as total_qr_scans,
        
        -- Memberships
        COUNT(DISTINCT m.id) FILTER (WHERE m.status = 'active') as active_memberships,
        COALESCE(SUM(mt.amount) FILTER (WHERE mt.payment_status = 'completed'), 0) as total_revenue,
        COALESCE(SUM(mt.amount) FILTER (WHERE mt.payment_status = 'completed' AND mt.created_at > NOW() - INTERVAL '30 days'), 0) as revenue_30d,
        
        -- Loyalty
        COALESCE(SUM(ll.points_earned), 0) as total_loyalty_points
        
      FROM app.organizations o
      LEFT JOIN app.users u ON o.id = u.organization_id AND u.deleted_at IS NULL
      LEFT JOIN app.customers c ON o.id = c.organization_id AND c.deleted_at IS NULL
      LEFT JOIN app.campaigns cam ON o.id = cam.organization_id AND cam.deleted_at IS NULL
      LEFT JOIN app.campaign_analytics ca ON cam.id = ca.campaign_id
      LEFT JOIN app.qr_codes qr ON o.id = qr.organization_id AND qr.deleted_at IS NULL
      LEFT JOIN app.qr_scans qrs ON qr.id = qrs.qr_code_id
      LEFT JOIN app.memberships m ON o.id = m.organization_id
      LEFT JOIN app.membership_transactions mt ON o.id = mt.organization_id
      LEFT JOIN app.loyalty_ledger ll ON o.id = ll.organization_id
      WHERE o.deleted_at IS NULL
    `;

    const result = await pool.query(query);

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/dashboard:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get dashboard statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/activity
 * Get recent activity for an organization
 */
router.get('/organizations/:id/activity', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { limit = 50 } = req.query;

    // Combine recent activities from different tables
    const query = `
      (
        SELECT 
          'customer_created' as activity_type,
          c.created_at as timestamp,
          json_build_object(
            'customer_name', CONCAT(c.firstname, ' ', c.lastname),
            'customer_email', c.email,
            'created_by', u.email
          ) as details
        FROM app.customers c
        LEFT JOIN app.users u ON c.created_by = u.id
        WHERE c.organization_id = $1
        ORDER BY c.created_at DESC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT 
          'campaign_created' as activity_type,
          cam.created_at as timestamp,
          json_build_object(
            'campaign_name', cam.campaign_name,
            'status', cam.status,
            'channels', cam.channels
          ) as details
        FROM app.campaigns cam
        WHERE cam.organization_id = $1
        ORDER BY cam.created_at DESC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT 
          'user_joined' as activity_type,
          u.created_at as timestamp,
          json_build_object(
            'user_email', u.email,
            'role', u.role
          ) as details
        FROM app.users u
        WHERE u.organization_id = $1
        ORDER BY u.created_at DESC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT 
          'membership_purchased' as activity_type,
          m.created_at as timestamp,
          json_build_object(
            'plan_name', mp.name,
            'customer_name', CONCAT(c.firstname, ' ', c.lastname),
            'amount', m.amount_paid
          ) as details
        FROM app.memberships m
        JOIN app.membership_plans mp ON m.plan_id = mp.id
        JOIN app.customers c ON m.customer_id = c.id
        WHERE m.organization_id = $1
        ORDER BY m.created_at DESC
        LIMIT 10
      )
      ORDER BY timestamp DESC
      LIMIT $2
    `;

    const result = await pool.query(query, [id, Number(limit)]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/activity:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization activity',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/revenue
 * Get revenue statistics for an organization
 */
router.get('/organizations/:id/revenue', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        COALESCE(SUM(amount) FILTER (WHERE payment_status = 'completed'), 0) as total_revenue,
        COALESCE(SUM(amount) FILTER (WHERE payment_status = 'completed' AND created_at > NOW() - INTERVAL '7 days'), 0) as revenue_7d,
        COALESCE(SUM(amount) FILTER (WHERE payment_status = 'completed' AND created_at > NOW() - INTERVAL '30 days'), 0) as revenue_30d,
        COALESCE(SUM(amount) FILTER (WHERE payment_status = 'pending'), 0) as pending_revenue,
        COUNT(*) FILTER (WHERE payment_status = 'completed') as completed_transactions,
        COUNT(*) FILTER (WHERE payment_status = 'failed') as failed_transactions,
        
        -- Revenue by type
        COALESCE(SUM(amount) FILTER (WHERE type = 'purchase' AND payment_status = 'completed'), 0) as purchase_revenue,
        COALESCE(SUM(amount) FILTER (WHERE type = 'renewal' AND payment_status = 'completed'), 0) as renewal_revenue
        
      FROM app.membership_transactions
      WHERE organization_id = $1
    `;

    const result = await pool.query(query, [id]);

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/revenue:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get revenue statistics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * PATCH /api/super-admin/organizations/:id/status
 * Update organization status (activate/deactivate)
 */
router.patch('/organizations/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'is_active must be a boolean value'
      });
    }

    const query = `
      UPDATE app.organizations
      SET is_active = $1, updated_at = NOW()
      WHERE id = $2 AND deleted_at IS NULL
      RETURNING id, name, is_active
    `;

    const result = await pool.query(query, [is_active, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Organization not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: `Organization ${is_active ? 'activated' : 'deactivated'} successfully`
    });

  } catch (error) {
    console.error('Error in PATCH /api/super-admin/organizations/:id/status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update organization status',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/organizations/:id/analytics/timeline
 * Get activity timeline analytics for an organization
 */
router.get('/organizations/:id/analytics/timeline', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { days = 30 } = req.query;

    const query = `
      SELECT 
        DATE(created_at) as date,
        COUNT(*) FILTER (WHERE table_name = 'customers') as customers_added,
        COUNT(*) FILTER (WHERE table_name = 'campaigns') as campaigns_created,
        COUNT(*) FILTER (WHERE table_name = 'qr_scans') as qr_scans,
        COUNT(*) FILTER (WHERE table_name = 'memberships') as memberships_sold
      FROM (
        SELECT 'customers' as table_name, created_at FROM app.customers WHERE organization_id = $1
        UNION ALL
        SELECT 'campaigns' as table_name, created_at FROM app.campaigns WHERE organization_id = $1
        UNION ALL
        SELECT 'qr_scans' as table_name, scanned_at as created_at FROM app.qr_scans qs 
        JOIN app.qr_codes qr ON qs.qr_code_id = qr.id WHERE qr.organization_id = $1
        UNION ALL
        SELECT 'memberships' as table_name, created_at FROM app.memberships WHERE organization_id = $1
      ) as activities
      WHERE created_at > NOW() - INTERVAL '${Number(days)} days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `;

    const result = await pool.query(query, [id]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/organizations/:id/analytics/timeline:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get timeline analytics',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/super-admin/search
 * Global search across organizations, users, and customers
 */
router.get('/search', async (req: Request, res: Response) => {
  try {
    const { q = '', type = 'all' } = req.query;

    if (!q || (q as string).length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Search query must be at least 2 characters'
      });
    }

    const searchTerm = `%${q}%`;
    const results: any = {
      organizations: [],
      users: [],
      customers: []
    };

    // Search organizations
    if (type === 'all' || type === 'organizations') {
      const orgQuery = `
        SELECT 
          o.id,
          o.name,
          o.email,
          o.phone,
          o.is_active,
          COUNT(DISTINCT c.id) as customer_count
        FROM app.organizations o
        LEFT JOIN app.customers c ON o.id = c.organization_id AND c.deleted_at IS NULL
        WHERE (o.name ILIKE $1 OR o.email ILIKE $1) AND o.deleted_at IS NULL
        GROUP BY o.id
        LIMIT 10
      `;
      const orgResult = await pool.query(orgQuery, [searchTerm]);
      results.organizations = orgResult.rows;
    }

    // Search users
    if (type === 'all' || type === 'users') {
      const userQuery = `
        SELECT 
          u.id,
          u.email,
          u.firstname,
          u.lastname,
          u.phone,
          u.role,
          u.is_active,
          o.name as organization_name,
          o.id as organization_id
        FROM app.users u
        LEFT JOIN app.organizations o ON u.organization_id = o.id
        WHERE (u.email ILIKE $1 OR u.firstname ILIKE $1 OR u.lastname ILIKE $1 OR u.phone ILIKE $1) 
          AND u.deleted_at IS NULL
        LIMIT 10
      `;
      const userResult = await pool.query(userQuery, [searchTerm]);
      results.users = userResult.rows;
    }

    // Search customers
    if (type === 'all' || type === 'customers') {
      const customerQuery = `
        SELECT 
          c.id,
          c.firstname,
          c.lastname,
          c.email,
          c.phone,
          c.customer_status,
          o.name as organization_name,
          o.id as organization_id
        FROM app.customers c
        LEFT JOIN app.organizations o ON c.organization_id = o.id
        WHERE (c.email ILIKE $1 OR c.firstname ILIKE $1 OR c.lastname ILIKE $1 OR c.phone ILIKE $1) 
          AND c.deleted_at IS NULL
        LIMIT 10
      `;
      const customerResult = await pool.query(customerQuery, [searchTerm]);
      results.customers = customerResult.rows;
    }

    res.json({
      success: true,
      data: results
    });

  } catch (error) {
    console.error('Error in GET /api/super-admin/search:', error);
    res.status(500).json({
      success: false,
      error: 'Search failed',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;





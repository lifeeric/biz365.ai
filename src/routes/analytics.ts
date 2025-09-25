import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Get analytics overview
router.get('/overview', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { period = '7d' } = req.query;
    
    let dateFilter = '';
    const values = [req.user!.orgId];
    let paramCount = 2;

    switch (period) {
      case '1d':
        dateFilter = `AND created_at >= CURRENT_DATE`;
        break;
      case '7d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '7 days'`;
        break;
      case '30d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '30 days'`;
        break;
      case '90d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '90 days'`;
        break;
      default:
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '7 days'`;
    }

    // Get total events
    const totalEventsResult = await db.query(`
      SELECT COUNT(*) as total_events
      FROM analytics
      WHERE org_id = $1 ${dateFilter}
    `, values);

    // Get events by type
    const eventsByTypeResult = await db.query(`
      SELECT event_type, COUNT(*) as count
      FROM analytics
      WHERE org_id = $1 ${dateFilter}
      GROUP BY event_type
      ORDER BY count DESC
    `, values);

    // Get NFC click stats
    const nfcStatsResult = await db.query(`
      SELECT 
        COUNT(*) as total_clicks,
        COUNT(DISTINCT nfc_tag_id) as unique_tags_clicked,
        AVG(click_count) as avg_clicks_per_tag
      FROM analytics a
      JOIN nfc_tags n ON a.nfc_tag_id = n.id
      WHERE a.org_id = $1 AND a.event_type = 'nfc_click' ${dateFilter}
    `, values);

    // Get top performing NFC tags
    const topTagsResult = await db.query(`
      SELECT n.uid, n.title, n.click_count, n.last_clicked
      FROM nfc_tags n
      WHERE n.org_id = $1 AND n.click_count > 0
      ORDER BY n.click_count DESC
      LIMIT 10
    `, [req.user!.orgId]);

    // Get daily activity for the period
    const dailyActivityResult = await db.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as events,
        COUNT(CASE WHEN event_type = 'nfc_click' THEN 1 END) as nfc_clicks
      FROM analytics
      WHERE org_id = $1 ${dateFilter}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `, values);

    return res.json({
      overview: {
        totalEvents: parseInt(totalEventsResult.rows[0].total_events),
        eventsByType: eventsByTypeResult.rows,
        nfcStats: nfcStatsResult.rows[0],
        topTags: topTagsResult.rows,
        dailyActivity: dailyActivityResult.rows,
      },
      period,
    });
  } catch (error) {
    console.error('Get analytics overview error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get NFC analytics
router.get('/nfc', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, period = '7d' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let dateFilter = '';
    const values = [req.user!.orgId];
    let paramCount = 2;

    switch (period) {
      case '1d':
        dateFilter = `AND a.created_at >= CURRENT_DATE`;
        break;
      case '7d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '7 days'`;
        break;
      case '30d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '30 days'`;
        break;
      case '90d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '90 days'`;
        break;
      default:
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '7 days'`;
    }

    const nfcAnalyticsResult = await db.query(`
      SELECT 
        n.id, n.uid, n.title, n.redirect_url, n.click_count, n.last_clicked,
        COUNT(a.id) as clicks_in_period,
        MAX(a.created_at) as last_click_in_period
      FROM nfc_tags n
      LEFT JOIN analytics a ON n.id = a.nfc_tag_id AND a.event_type = 'nfc_click' ${dateFilter}
      WHERE n.org_id = $1
      GROUP BY n.id, n.uid, n.title, n.redirect_url, n.click_count, n.last_clicked
      ORDER BY clicks_in_period DESC, n.click_count DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, Number(limit), offset]);

    const countResult = await db.query(`
      SELECT COUNT(*) as total
      FROM nfc_tags
      WHERE org_id = $1
    `, [req.user!.orgId]);

    res.json({
      nfcAnalytics: nfcAnalyticsResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
      },
      period,
    });
  } catch (error) {
    console.error('Get NFC analytics error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get customer analytics
router.get('/customers', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { period = '7d' } = req.query;

    let dateFilter = '';
    const values = [req.user!.orgId];
    let paramCount = 2;

    switch (period) {
      case '1d':
        dateFilter = `AND created_at >= CURRENT_DATE`;
        break;
      case '7d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '7 days'`;
        break;
      case '30d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '30 days'`;
        break;
      case '90d':
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '90 days'`;
        break;
      default:
        dateFilter = `AND created_at >= CURRENT_DATE - INTERVAL '7 days'`;
    }

    // Get total customers
    const totalCustomersResult = await db.query(`
      SELECT COUNT(*) as total_customers
      FROM customers
      WHERE org_id = $1
    `, [req.user!.orgId]);

    // Get new customers in period
    const newCustomersResult = await db.query(`
      SELECT COUNT(*) as new_customers
      FROM customers
      WHERE org_id = $1 ${dateFilter}
    `, values);

    // Get customer engagement (customers who clicked NFC tags)
    const engagedCustomersResult = await db.query(`
      SELECT COUNT(DISTINCT a.customer_id) as engaged_customers
      FROM analytics a
      WHERE a.org_id = $1 AND a.event_type = 'nfc_click' AND a.customer_id IS NOT NULL ${dateFilter}
    `, values);

    // Get customer activity by day
    const customerActivityResult = await db.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as new_customers
      FROM customers
      WHERE org_id = $1 ${dateFilter}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `, values);

    res.json({
      customerAnalytics: {
        totalCustomers: parseInt(totalCustomersResult.rows[0].total_customers),
        newCustomers: parseInt(newCustomersResult.rows[0].new_customers),
        engagedCustomers: parseInt(engagedCustomersResult.rows[0].engaged_customers),
        dailyActivity: customerActivityResult.rows,
      },
      period,
    });
  } catch (error) {
    console.error('Get customer analytics error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get detailed analytics events
router.get('/events', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 50, eventType, period = '7d' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let dateFilter = '';
    let eventFilter = '';
    const values = [req.user!.orgId];
    let paramCount = 2;

    switch (period) {
      case '1d':
        dateFilter = `AND a.created_at >= CURRENT_DATE`;
        break;
      case '7d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '7 days'`;
        break;
      case '30d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '30 days'`;
        break;
      case '90d':
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '90 days'`;
        break;
      default:
        dateFilter = `AND a.created_at >= CURRENT_DATE - INTERVAL '7 days'`;
    }

    if (eventType) {
      eventFilter = `AND a.event_type = $${paramCount++}`;
      values.push(eventType as string);
    }

    const eventsResult = await db.query(`
      SELECT 
        a.id, a.event_type, a.event_data, a.created_at, a.ip_address,
        u.email as user_email,
        c.email as customer_email, c.first_name, c.last_name,
        n.uid as nfc_uid, n.title as nfc_title
      FROM analytics a
      LEFT JOIN users u ON a.user_id = u.id
      LEFT JOIN customers c ON a.customer_id = c.id
      LEFT JOIN nfc_tags n ON a.nfc_tag_id = n.id
      WHERE a.org_id = $1 ${dateFilter} ${eventFilter}
      ORDER BY a.created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, Number(limit), offset]);

    const countResult = await db.query(`
      SELECT COUNT(*) as total
      FROM analytics a
      WHERE a.org_id = $1 ${dateFilter} ${eventFilter}
    `, values);

    res.json({
      events: eventsResult.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
      },
      period,
      eventType,
    });
  } catch (error) {
    console.error('Get analytics events error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Record public analytics event (for NFC redirects and other public events)
router.post('/events/public', async (req: Request, res: Response) => {
  try {
    const { eventType, eventData } = req.body;

    if (!eventType) {
      return res.status(400).json({ error: 'Event type is required' });
    }

    // For public events, we don't require organization ID
    const eventResult = await db.query(`
      INSERT INTO analytics (org_id, event_type, event_data, user_id, customer_id, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, created_at
    `, [
      null, // No organization ID for public events
      eventType,
      JSON.stringify(eventData || {}),
      null, // No user ID for public events
      null, // No customer ID
      req.ip,
      req.get('User-Agent'),
    ]);

    res.status(201).json({
      message: 'Event recorded successfully',
      event: eventResult.rows[0],
    });
  } catch (error) {
    console.error('Record public analytics event error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Record custom analytics event
router.post('/events', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { eventType, eventData, customerId } = req.body;

    if (!eventType) {
      return res.status(400).json({ error: 'Event type is required' });
    }

    const eventResult = await db.query(`
      INSERT INTO analytics (org_id, event_type, event_data, user_id, customer_id, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, created_at
    `, [
      req.user!.orgId,
      eventType,
      JSON.stringify(eventData || {}),
      req.user!.userId,
      customerId,
      req.ip,
      req.get('User-Agent'),
    ]);

    res.status(201).json({
      message: 'Event recorded successfully',
      event: eventResult.rows[0],
    });
  } catch (error) {
    console.error('Record analytics event error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

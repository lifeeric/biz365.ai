import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { pool } from '../db/database';

const router = Router();

/**
 * Get all businesses for an organization
 * GET /api/businesses
 */
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    
    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const businesses = await pool.query(`
      SELECT 
        b.*,
        COALESCE(
          json_build_object(
            'total_reviews', rs.total_reviews,
            'average_rating', rs.average_rating,
            'positive_reviews', rs.positive_reviews,
            'recent_reviews', rs.recent_reviews
          ), 
          '{}'::json
        ) as reputation_summary
      FROM app.businesses b
      LEFT JOIN LATERAL app.get_business_reputation_summary(b.id) rs ON true
      WHERE b.organization_id = $1
      ORDER BY b.created_at DESC
    `, [organizationId]);

    res.json({
      success: true,
      businesses: businesses.rows
    });
  } catch (error) {
    console.error('Error fetching businesses:', error);
    res.status(500).json({ 
      error: 'Failed to fetch businesses',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Create a new business
 * POST /api/businesses
 */
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const {
      name,
      description,
      address,
      city,
      state,
      country,
      postal_code,
      phone,
      email,
      website,
      google_place_id,
      industry
    } = req.body;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!name) {
      return res.status(400).json({ error: 'Business name is required' });
    }

    const result = await pool.query(`
      INSERT INTO app.businesses (
        organization_id, name, description, address, city, state, country,
        postal_code, phone, email, website, google_place_id, industry
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      organizationId, name, description, address, city, state, country,
      postal_code, phone, email, website, google_place_id, industry
    ]);

    res.status(201).json({
      success: true,
      business: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating business:', error);
    res.status(500).json({ 
      error: 'Failed to create business',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get a specific business by ID
 * GET /api/businesses/:id
 */
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const result = await pool.query(`
      SELECT 
        b.*,
        COALESCE(
          json_build_object(
            'total_reviews', rs.total_reviews,
            'average_rating', rs.average_rating,
            'positive_reviews', rs.positive_reviews,
            'neutral_reviews', rs.neutral_reviews,
            'negative_reviews', rs.negative_reviews,
            'recent_reviews', rs.recent_reviews,
            'platform_breakdown', rs.platform_breakdown
          ), 
          '{}'::json
        ) as reputation_summary
      FROM app.businesses b
      LEFT JOIN LATERAL app.get_business_reputation_summary(b.id) rs ON true
      WHERE b.id = $1 AND b.organization_id = $2
    `, [businessId, organizationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    res.json({
      success: true,
      business: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching business:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Update a business
 * PUT /api/businesses/:id
 */
router.put('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.id;
    const updateData = req.body;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Build dynamic update query
    const allowedFields = [
      'name', 'description', 'address', 'city', 'state', 'country',
      'postal_code', 'phone', 'email', 'website', 'google_place_id',
      'google_business_profile_id', 'yelp_business_id', 'facebook_page_id',
      'industry', 'status'
    ];

    const updateFields = Object.keys(updateData).filter(key => allowedFields.includes(key));
    
    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const setClause = updateFields.map((field, index) => `${field} = $${index + 2}`).join(', ');
    const values = [businessId, ...updateFields.map(field => updateData[field])];

    const result = await pool.query(`
      UPDATE app.businesses 
      SET ${setClause}, updated_at = NOW()
      WHERE id = $1 AND organization_id = $${updateFields.length + 2}
      RETURNING *
    `, [...values, organizationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    res.json({
      success: true,
      business: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating business:', error);
    res.status(500).json({ 
      error: 'Failed to update business',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Delete a business
 * DELETE /api/businesses/:id
 */
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    const result = await pool.query(`
      DELETE FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
      RETURNING id
    `, [businessId, organizationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    res.json({
      success: true,
      message: 'Business deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting business:', error);
    res.status(500).json({ 
      error: 'Failed to delete business',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get business reputation analysis
 * GET /api/businesses/:id/reputation
 */
router.get('/:id/reputation', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Get reputation summary
    const reputationResult = await pool.query(`
      SELECT * FROM app.get_business_reputation_summary($1)
    `, [businessId]);

    // Get recent reviews
    const reviewsResult = await pool.query(`
      SELECT * FROM app.reviews 
      WHERE business_id = $1 
      ORDER BY review_date DESC 
      LIMIT 10
    `, [businessId]);

    // Get sentiment trends (last 12 months)
    const trendsResult = await pool.query(`
      SELECT 
        DATE_TRUNC('month', review_date) as month,
        sentiment,
        COUNT(*) as count
      FROM app.reviews 
      WHERE business_id = $1 
        AND review_date >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', review_date), sentiment
      ORDER BY month DESC
    `, [businessId]);

    res.json({
      success: true,
      reputation: reputationResult.rows[0] || {},
      recent_reviews: reviewsResult.rows,
      sentiment_trends: trendsResult.rows
    });
  } catch (error) {
    console.error('Error fetching business reputation:', error);
    res.status(500).json({ 
      error: 'Failed to fetch business reputation',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;

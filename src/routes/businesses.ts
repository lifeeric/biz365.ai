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
            'total_reviews', COALESCE(rs.total_reviews, 0),
            'average_rating', COALESCE(rs.average_rating, 0),
            'positive_reviews', COALESCE(rs.positive_reviews, 0),
            'recent_reviews', COALESCE(rs.recent_reviews, 0)
          ), 
          '{}'::json
        ) as reputation_summary
      FROM app.businesses b
      LEFT JOIN (
        SELECT 
          establishment_id,
          COUNT(*) as total_reviews,
          ROUND(AVG(rating), 1) as average_rating,
          COUNT(*) FILTER (WHERE sentiment = 'positive') as positive_reviews,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as recent_reviews
        FROM app.reviews 
        GROUP BY establishment_id
      ) rs ON b.id = rs.establishment_id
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

    // Get reputation summary using direct query since function might not exist
    const reputationResult = await pool.query(`
      SELECT 
        COUNT(*) as total_reviews,
        ROUND(AVG(r.rating), 1) as average_rating,
        COUNT(*) FILTER (WHERE r.sentiment = 'positive') as positive_reviews,
        COUNT(*) FILTER (WHERE r.sentiment = 'neutral') as neutral_reviews,
        COUNT(*) FILTER (WHERE r.sentiment = 'negative') as negative_reviews,
        COUNT(*) FILTER (WHERE r.created_at >= NOW() - INTERVAL '30 days') as recent_reviews,
        jsonb_object_agg(
          r.platform, 
          jsonb_build_object(
            'count', platform_counts.count,
            'average_rating', platform_counts.avg_rating
          )
        ) as platform_breakdown
      FROM app.reviews r
      LEFT JOIN (
        SELECT 
          platform,
          COUNT(*) as count,
          ROUND(AVG(rating), 1) as avg_rating
        FROM app.reviews 
        WHERE establishment_id = $1
        GROUP BY platform
      ) platform_counts ON r.platform = platform_counts.platform
      WHERE r.establishment_id = $1
      GROUP BY r.establishment_id
    `, [businessId]);

    // Get recent reviews
    const reviewsResult = await pool.query(`
      SELECT 
        id,
        establishment_id as business_id,
        platform,
        platform_review_id,
        reviewer_name,
        reviewer_avatar_url as reviewer_photo_url,
        rating,
        content as review_text,
        created_at as review_date,
        business_response as response_text,
        response_created_at as response_date,
        sentiment,
        is_verified,
        created_at,
        updated_at
      FROM app.reviews 
      WHERE establishment_id = $1 
      ORDER BY created_at DESC 
      LIMIT 10
    `, [businessId]);

    // Get sentiment trends (last 12 months)
    const trendsResult = await pool.query(`
      SELECT 
        DATE_TRUNC('month', created_at) as month,
        sentiment,
        COUNT(*) as count
      FROM app.reviews 
      WHERE establishment_id = $1 
        AND created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', created_at), sentiment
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

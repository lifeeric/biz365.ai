import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { pool } from '../db/database';
import { GoogleBusinessService } from '../services/googleBusinessService';

const router = Router();

/**
 * Get reviews for a business
 * GET /api/businesses/:businessId/reviews
 */
router.get('/:businessId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;
    const { platform, rating, sentiment, limit = 50, offset = 0 } = req.query;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Verify business belongs to organization
    const businessCheck = await pool.query(`
      SELECT id FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
    `, [businessId, organizationId]);

    if (businessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    // Build dynamic query - using establishment_id instead of business_id
    let whereClause = 'WHERE r.establishment_id = $1';
    const queryParams = [businessId];
    let paramIndex = 2;

    if (platform) {
      whereClause += ` AND r.platform = $${paramIndex}`;
      queryParams.push(platform as string);
      paramIndex++;
    }

    if (rating) {
      whereClause += ` AND r.rating = $${paramIndex}`;
      queryParams.push(rating as string);
      paramIndex++;
    }

    if (sentiment) {
      whereClause += ` AND r.sentiment = $${paramIndex}`;
      queryParams.push(sentiment as string);
      paramIndex++;
    }

    const reviews = await pool.query(`
      SELECT 
        r.id,
        r.establishment_id as business_id,
        r.platform,
        r.platform_review_id,
        r.reviewer_name,
        r.reviewer_avatar_url as reviewer_photo_url,
        r.rating,
        r.content as review_text,
        r.created_at as review_date,
        r.business_response as response_text,
        r.response_created_at as response_date,
        r.sentiment,
        r.is_verified,
        r.created_at,
        r.updated_at,
        b.name as business_name
      FROM app.reviews r
      JOIN app.businesses b ON r.establishment_id = b.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...queryParams, parseInt(limit as string), parseInt(offset as string)]);

    res.json({
      success: true,
      reviews: reviews.rows
    });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ 
      error: 'Failed to fetch reviews',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Respond to a review
 * POST /api/businesses/:businessId/reviews/:reviewId/respond
 */
router.post('/:businessId/:reviewId/respond', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;
    const reviewId = req.params.reviewId;
    const { response_text } = req.body;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    if (!response_text) {
      return res.status(400).json({ error: 'Response text is required' });
    }

    // Verify business belongs to organization
    const businessCheck = await pool.query(`
      SELECT id FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
    `, [businessId, organizationId]);

    if (businessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    // Get review details
    const reviewResult = await pool.query(`
      SELECT * FROM app.reviews 
      WHERE id = $1 AND establishment_id = $2
    `, [reviewId, businessId]);

    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const review = reviewResult.rows[0];

    // If it's a Google review, try to respond via Google Business API
    if (review.platform === 'google' && review.platform_review_id) {
      try {
        // Note: This would need accountId and locationId to work properly
        // For now, we'll just store the response in the database
        console.log('Google Business response not implemented yet - storing in database only');
      } catch (error) {
        console.error('Error responding via Google Business API:', error);
        // Continue with database update even if API call fails
      }
    }

    // Update review with response
    const updateResult = await pool.query(`
      UPDATE app.reviews 
      SET business_response = $1, response_created_at = NOW(), updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `, [response_text, reviewId]);

    res.json({
      success: true,
      review: updateResult.rows[0]
    });
  } catch (error) {
    console.error('Error responding to review:', error);
    res.status(500).json({ 
      error: 'Failed to respond to review',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Sync reviews from Google Business Profile
 * POST /api/businesses/:businessId/reviews/sync
 */
router.post('/:businessId/sync', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Verify business belongs to organization
    const businessResult = await pool.query(`
      SELECT * FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
    `, [businessId, organizationId]);

    if (businessResult.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    const business = businessResult.rows[0];

    if (!business.google_business_profile_id) {
      return res.status(400).json({ error: 'Google Business Profile not connected for this business' });
    }

    // Get Google Business reviews
    // Note: This would need accountId and locationId to work properly
    // For now, we'll return empty array
    const googleReviews: any[] = [];
    console.log('Google Business reviews sync not fully implemented yet');

    let syncedCount = 0;
    let errorCount = 0;

    for (const review of googleReviews) {
      try {
        // Check if review already exists
        const existingReview = await pool.query(`
          SELECT id FROM app.reviews 
          WHERE business_id = $1 AND platform_review_id = $2
        `, [businessId, review.reviewId]);

        if (existingReview.rows.length > 0) {
          // Update existing review
          await pool.query(`
            UPDATE app.reviews 
            SET 
              reviewer_name = $1,
              reviewer_photo_url = $2,
              rating = $3,
              review_text = $4,
              review_date = $5,
              response_text = $6,
              response_date = $7,
              updated_at = NOW()
            WHERE business_id = $8 AND platform_review_id = $9
          `, [
            review.reviewer?.displayName || 'Anonymous',
            review.reviewer?.profilePhotoUrl || null,
            review.starRating,
            review.comment || '',
            review.createTime ? new Date(review.createTime) : null,
            null, // reply comment
            null, // reply date
            businessId,
            review.reviewId
          ]);
        } else {
          // Insert new review
          await pool.query(`
            INSERT INTO app.reviews (
              business_id, platform, platform_review_id, reviewer_name,
              reviewer_photo_url, rating, review_text, review_date,
              response_text, response_date, sentiment
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          `, [
            businessId,
            'google',
            review.reviewId,
            review.reviewer?.displayName || 'Anonymous',
            review.reviewer?.profilePhotoUrl || null,
            review.starRating,
            review.comment || '',
            review.createTime ? new Date(review.createTime) : null,
            null, // reply comment
            null, // reply date
            parseInt(review.starRating) >= 4 ? 'positive' : parseInt(review.starRating) >= 3 ? 'neutral' : 'negative'
          ]);
        }
        syncedCount++;
      } catch (error) {
        console.error('Error syncing review:', error);
        errorCount++;
      }
    }

    res.json({
      success: true,
      message: `Synced ${syncedCount} reviews, ${errorCount} errors`,
      synced_count: syncedCount,
      error_count: errorCount
    });
  } catch (error) {
    console.error('Error syncing reviews:', error);
    res.status(500).json({ 
      error: 'Failed to sync reviews',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get review statistics
 * GET /api/businesses/:businessId/reviews/stats
 */
router.get('/:businessId/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req.user as any)?.orgId;
    const businessId = req.params.businessId;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID not found' });
    }

    // Verify business belongs to organization
    const businessCheck = await pool.query(`
      SELECT id FROM app.businesses 
      WHERE id = $1 AND organization_id = $2
    `, [businessId, organizationId]);

    if (businessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Business not found' });
    }

    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total_reviews,
        ROUND(AVG(rating), 1) as average_rating,
        COUNT(*) FILTER (WHERE sentiment = 'positive') as positive_count,
        COUNT(*) FILTER (WHERE sentiment = 'neutral') as neutral_count,
        COUNT(*) FILTER (WHERE sentiment = 'negative') as negative_count,
        COUNT(*) FILTER (WHERE review_date >= NOW() - INTERVAL '30 days') as recent_reviews,
        COUNT(*) FILTER (WHERE response_text IS NOT NULL) as responded_count,
        jsonb_object_agg(
          platform, 
          jsonb_build_object(
            'count', platform_stats.count,
            'average_rating', platform_stats.avg_rating
          )
        ) as platform_breakdown
      FROM app.reviews r
      LEFT JOIN (
        SELECT 
          platform,
          COUNT(*) as count,
          ROUND(AVG(rating), 1) as avg_rating
        FROM app.reviews 
        WHERE business_id = $1
        GROUP BY platform
      ) platform_stats ON r.platform = platform_stats.platform
      WHERE r.business_id = $1
      GROUP BY r.business_id
    `, [businessId]);

    res.json({
      success: true,
      stats: stats.rows[0] || {}
    });
  } catch (error) {
    console.error('Error fetching review stats:', error);
    res.status(500).json({ 
      error: 'Failed to fetch review statistics',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
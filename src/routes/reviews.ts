import { Router, Request, Response } from 'express';
import { query } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Get all reviews for the authenticated user
 */
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { 
      establishment = 'all', 
      platform = 'all', 
      rating = 'all', 
      date = 'all',
      status = 'all',
      page = 1,
      limit = 10
    } = req.query;

    let whereClause = 'WHERE r.deleted_at IS NULL';
    let params: any[] = [userId];
    let paramCount = 1;

    // Filter by establishment
    if (establishment !== 'all') {
      paramCount++;
      whereClause += ` AND r.establishment_id = $${paramCount}`;
      params.push(establishment);
    }

    // Filter by platform
    if (platform !== 'all') {
      paramCount++;
      whereClause += ` AND r.platform = $${paramCount}`;
      params.push(platform);
    }

    // Filter by rating
    if (rating !== 'all') {
      const ratingNum = parseInt(rating as string);
      if (!isNaN(ratingNum)) {
        paramCount++;
        whereClause += ` AND r.rating = $${paramCount}`;
        params.push(ratingNum);
      }
    }

    // Filter by date range
    if (date !== 'all') {
      const now = new Date();
      let startDate: Date;
      
      switch (date) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
          break;
        case 'year':
          startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
          break;
        default:
          startDate = new Date(0);
      }
      
      paramCount++;
      whereClause += ` AND r.created_at >= $${paramCount}`;
      params.push(startDate);
    }

    // Filter by status
    if (status !== 'all') {
      if (status === 'answered') {
        whereClause += ` AND r.business_response IS NOT NULL`;
      } else if (status === 'unanswered') {
        whereClause += ` AND r.business_response IS NULL`;
      }
    }

    // Get total count
    const countResult = await query(`
      SELECT COUNT(*) as total
      FROM app.reviews r
      LEFT JOIN app.establishments e ON r.establishment_id = e.id
      ${whereClause}
    `, params);

    const total = parseInt(countResult.rows[0].total);

    // Get reviews with pagination
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    paramCount++;
    params.push(parseInt(limit as string));
    paramCount++;
    params.push(offset);

    const reviewsResult = await query(`
      SELECT 
        r.*,
        e.name as establishment_name,
        e.address as establishment_address,
        e.phone as establishment_phone,
        e.website as establishment_website
      FROM app.reviews r
      LEFT JOIN app.establishments e ON r.establishment_id = e.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${paramCount - 1} OFFSET $${paramCount}
    `, params);

    // Get review counts by status
    const statusCounts = await query(`
      SELECT 
        COUNT(*) FILTER (WHERE business_response IS NOT NULL) as answered,
        COUNT(*) FILTER (WHERE business_response IS NULL) as unanswered,
        COUNT(*) as total
      FROM app.reviews r
      LEFT JOIN app.establishments e ON r.establishment_id = e.id
      ${whereClause.replace('WHERE r.deleted_at IS NULL', 'WHERE r.deleted_at IS NULL')}
    `, params.slice(0, -2)); // Remove limit and offset params

    res.json({
      success: true,
      data: {
        reviews: reviewsResult.rows,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string))
        },
        counts: statusCounts.rows[0]
      }
    });

  } catch (error: any) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch reviews' 
    });
  }
});

/**
 * Get review by ID
 */
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;

    const result = await query(`
      SELECT 
        r.*,
        e.name as establishment_name,
        e.address as establishment_address,
        e.phone as establishment_phone,
        e.website as establishment_website
      FROM app.reviews r
      LEFT JOIN app.establishments e ON r.establishment_id = e.id
      WHERE r.id = $1 AND r.deleted_at IS NULL
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error: any) {
    console.error('Error fetching review:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch review' 
    });
  }
});

/**
 * Respond to a review using AI
 */
router.post('/:id/respond', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { response, useAI = false } = req.body;
    const userId = req.user?.userId;

    if (!response && !useAI) {
      return res.status(400).json({ error: 'Response text or AI flag required' });
    }

    let finalResponse = response;

    // If using AI, generate response
    if (useAI && !response) {
      // Get the review details
      const reviewResult = await query(`
        SELECT r.*, e.name as establishment_name
        FROM app.reviews r
        LEFT JOIN app.establishments e ON r.establishment_id = e.id
        WHERE r.id = $1 AND r.deleted_at IS NULL
      `, [id]);

      if (reviewResult.rows.length === 0) {
        return res.status(404).json({ error: 'Review not found' });
      }

      const review = reviewResult.rows[0];
      
      // Generate AI response (placeholder - integrate with your AI service)
      finalResponse = await generateAIResponse(review);
    }

    // Update the review with the response
    const result = await query(`
      UPDATE app.reviews 
      SET 
        business_response = $1,
        response_created_at = NOW(),
        updated_at = NOW()
      WHERE id = $2 AND deleted_at IS NULL
      RETURNING *
    `, [finalResponse, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Response added successfully'
    });

  } catch (error: any) {
    console.error('Error responding to review:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to respond to review' 
    });
  }
});

/**
 * Get review statistics
 */
router.get('/stats/overview', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { establishment = 'all', timeframe = 'month' } = req.query;

    let whereClause = 'WHERE r.deleted_at IS NULL';
    let params: any[] = [userId];
    let paramCount = 1;

    // Filter by establishment
    if (establishment !== 'all') {
      paramCount++;
      whereClause += ` AND r.establishment_id = $${paramCount}`;
      params.push(establishment);
    }

    // Filter by timeframe
    const now = new Date();
    let startDate: Date;
    
    switch (timeframe) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
        break;
      case 'year':
        startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
    
    paramCount++;
    whereClause += ` AND r.created_at >= $${paramCount}`;
    params.push(startDate);

    const result = await query(`
      SELECT 
        AVG(r.rating) as average_rating,
        COUNT(*) as total_reviews,
        COUNT(*) FILTER (WHERE r.business_response IS NOT NULL) as answered_reviews,
        COUNT(*) FILTER (WHERE r.business_response IS NULL) as unanswered_reviews,
        COUNT(*) FILTER (WHERE r.rating >= 4) as positive_reviews,
        COUNT(*) FILTER (WHERE r.rating <= 2) as negative_reviews,
        COUNT(*) FILTER (WHERE r.created_at >= NOW() - INTERVAL '7 days') as reviews_this_week,
        COUNT(*) FILTER (WHERE r.created_at >= NOW() - INTERVAL '30 days') as reviews_this_month
      FROM app.reviews r
      LEFT JOIN app.establishments e ON r.establishment_id = e.id
      ${whereClause}
    `, params);

    const stats = result.rows[0];

    res.json({
      success: true,
      data: {
        averageRating: parseFloat(stats.average_rating || 0).toFixed(1),
        totalReviews: parseInt(stats.total_reviews || 0),
        answeredReviews: parseInt(stats.answered_reviews || 0),
        unansweredReviews: parseInt(stats.unanswered_reviews || 0),
        positiveReviews: parseInt(stats.positive_reviews || 0),
        negativeReviews: parseInt(stats.negative_reviews || 0),
        reviewsThisWeek: parseInt(stats.reviews_this_week || 0),
        reviewsThisMonth: parseInt(stats.reviews_this_month || 0),
        responseRate: stats.total_reviews > 0 
          ? Math.round((stats.answered_reviews / stats.total_reviews) * 100)
          : 0
      }
    });

  } catch (error: any) {
    console.error('Error fetching review stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch review statistics' 
    });
  }
});

/**
 * Generate AI response for a review
 */
async function generateAIResponse(review: any): Promise<string> {
  // This is a placeholder - integrate with your AI service
  // You can use OpenAI, Claude, or any other AI service
  
  const prompt = `Generate a professional business response to this customer review:

Reviewer: ${review.reviewer_name}
Rating: ${review.rating}/5 stars
Review: "${review.content}"
Business: ${review.establishment_name}

Please generate a helpful, professional response that addresses the customer's feedback appropriately.`;

  try {
    // Placeholder AI response - replace with actual AI service call
    const responses = [
      "Thank you for your feedback! We appreciate you taking the time to share your experience with us.",
      "We're grateful for your review and are pleased to hear about your positive experience!",
      "Thank you for bringing this to our attention. We're committed to improving our service and would love to discuss this further with you.",
      "We appreciate your feedback and are glad we could provide you with a great experience!",
      "Thank you for your review! We're always working to improve our service and appreciate your input."
    ];

    // Simple logic to choose appropriate response based on rating
    if (review.rating >= 4) {
      return responses[1] || responses[0];
    } else if (review.rating <= 2) {
      return responses[2] || responses[0];
    } else {
      return responses[0];
    }
  } catch (error) {
    console.error('AI response generation failed:', error);
    return "Thank you for your feedback! We appreciate you taking the time to share your experience with us.";
  }
}

export default router;

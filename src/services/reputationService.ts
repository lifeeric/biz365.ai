import { pool } from '../db/database';
import { GoogleBusinessService } from './googleBusinessService';

export interface ReputationData {
  businessId: string;
  totalReviews: number;
  averageRating: number;
  positiveReviews: number;
  neutralReviews: number;
  negativeReviews: number;
  recentReviews: number;
  platformBreakdown: Record<string, {
    count: number;
    averageRating: number;
  }>;
  sentimentTrends: Array<{
    month: string;
    sentiment: string;
    count: number;
  }>;
  lastUpdated: Date;
}

export class ReputationService {
  /**
   * Get real-time reputation data for a business
   */
  static async getReputationData(businessId: string, organizationId: string): Promise<ReputationData> {
    try {
      // Verify business belongs to organization
      const businessCheck = await pool.query(`
        SELECT id, google_business_profile_id FROM app.businesses 
        WHERE id = $1 AND organization_id = $2
      `, [businessId, organizationId]);

      if (businessCheck.rows.length === 0) {
        throw new Error('Business not found or not authorized');
      }

      const business = businessCheck.rows[0];

      // Get current reputation data from database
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

      const reputation = reputationResult.rows[0] || {
        total_reviews: 0,
        average_rating: 0,
        positive_reviews: 0,
        neutral_reviews: 0,
        negative_reviews: 0,
        recent_reviews: 0,
        platform_breakdown: {}
      };

      return {
        businessId,
        totalReviews: parseInt(reputation.total_reviews) || 0,
        averageRating: parseFloat(reputation.average_rating) || 0,
        positiveReviews: parseInt(reputation.positive_reviews) || 0,
        neutralReviews: parseInt(reputation.neutral_reviews) || 0,
        negativeReviews: parseInt(reputation.negative_reviews) || 0,
        recentReviews: parseInt(reputation.recent_reviews) || 0,
        platformBreakdown: reputation.platform_breakdown || {},
        sentimentTrends: trendsResult.rows.map(trend => ({
          month: trend.month,
          sentiment: trend.sentiment,
          count: parseInt(trend.count)
        })),
        lastUpdated: new Date()
      };

    } catch (error) {
      console.error('Error getting reputation data:', error);
      throw error;
    }
  }

  /**
   * Sync real-time data from Google Business Profile
   */
  static async syncFromGoogleBusiness(businessId: string, organizationId: string): Promise<{
    syncedCount: number;
    errorCount: number;
    reputationData: ReputationData;
  }> {
    try {
      // Get business with Google Business Profile ID
      const businessResult = await pool.query(`
        SELECT google_business_profile_id FROM app.businesses 
        WHERE id = $1 AND organization_id = $2
      `, [businessId, organizationId]);

      if (businessResult.rows.length === 0) {
        throw new Error('Business not found or not authorized');
      }

      const business = businessResult.rows[0];

      if (!business.google_business_profile_id) {
        throw new Error('Google Business Profile not connected for this business');
      }

      // Extract account and location IDs from the resource name
      const resourceName = business.google_business_profile_id;
      const accountMatch = resourceName.match(/accounts\/([^\/]+)/);
      const locationMatch = resourceName.match(/locations\/([^\/]+)/);

      if (!accountMatch || !locationMatch) {
        throw new Error('Invalid Google Business Profile resource name');
      }

      const accountId = accountMatch[1];
      const locationId = locationMatch[1];

      // Get Google Business reviews
      const googleReviews = await GoogleBusinessService.getReviews(organizationId, accountId, locationId);
      
      let syncedCount = 0;
      let errorCount = 0;

      // Sync reviews to database
      for (const review of googleReviews) {
        try {
          // Check if review already exists
          const existingReview = await pool.query(`
            SELECT id FROM app.reviews 
            WHERE platform = 'google' 
              AND platform_review_id = $1 
              AND establishment_id = $2
          `, [review.name, businessId]);

          if (existingReview.rows.length === 0) {
            // Insert new review
            await pool.query(`
              INSERT INTO app.reviews (
                establishment_id, platform, platform_review_id, 
                reviewer_name, reviewer_avatar_url, rating, content, 
                created_at, business_response, response_created_at, 
                sentiment, is_verified, is_public
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            `, [
              businessId,
              'google',
              review.name,
              review.reviewer?.displayName || 'Anonymous',
              review.reviewer?.profilePhotoUrl || null,
              parseInt(review.starRating) || 0,
              review.comment || '',
              review.createTime ? new Date(review.createTime) : new Date(),
              null, // business response
              null, // response date
              parseInt(review.starRating) >= 4 ? 'positive' : 
              parseInt(review.starRating) >= 3 ? 'neutral' : 'negative',
              true, // is_verified
              true  // is_public
            ]);
          } else {
            // Update existing review
            await pool.query(`
              UPDATE app.reviews
              SET
                rating = $1,
                content = $2,
                created_at = $3,
                business_response = $4,
                response_created_at = $5,
                sentiment = $6,
                updated_at = NOW()
              WHERE id = $7
            `, [
              parseInt(review.starRating) || 0,
              review.comment || '',
              review.createTime ? new Date(review.createTime) : new Date(),
              null, // business response
              null, // response date
              parseInt(review.starRating) >= 4 ? 'positive' : 
              parseInt(review.starRating) >= 3 ? 'neutral' : 'negative',
              existingReview.rows[0].id
            ]);
          }
          syncedCount++;
        } catch (error) {
          console.error('Error syncing review:', error);
          errorCount++;
        }
      }

      // Get updated reputation data
      const reputationData = await this.getReputationData(businessId, organizationId);

      return {
        syncedCount,
        errorCount,
        reputationData
      };

    } catch (error) {
      console.error('Error syncing from Google Business:', error);
      throw error;
    }
  }

  /**
   * Get real-time reputation summary for all businesses in an organization
   */
  static async getOrganizationReputationSummary(organizationId: string): Promise<{
    totalBusinesses: number;
    totalReviews: number;
    averageRating: number;
    businesses: Array<{
      id: string;
      name: string;
      totalReviews: number;
      averageRating: number;
      lastUpdated: Date;
    }>;
  }> {
    try {
      const result = await pool.query(`
        SELECT 
          b.id,
          b.name,
          COUNT(r.id) as total_reviews,
          ROUND(AVG(r.rating), 1) as average_rating,
          MAX(r.created_at) as last_review_date
        FROM app.businesses b
        LEFT JOIN app.reviews r ON b.id = r.establishment_id
        WHERE b.organization_id = $1
        GROUP BY b.id, b.name
        ORDER BY last_review_date DESC NULLS LAST
      `, [organizationId]);

      const businesses = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        totalReviews: parseInt(row.total_reviews) || 0,
        averageRating: parseFloat(row.average_rating) || 0,
        lastUpdated: row.last_review_date || new Date()
      }));

      const totalReviews = businesses.reduce((sum, biz) => sum + biz.totalReviews, 0);
      const averageRating = businesses.length > 0 
        ? businesses.reduce((sum, biz) => sum + biz.averageRating, 0) / businesses.length 
        : 0;

      return {
        totalBusinesses: businesses.length,
        totalReviews,
        averageRating: Math.round(averageRating * 10) / 10,
        businesses
      };

    } catch (error) {
      console.error('Error getting organization reputation summary:', error);
      throw error;
    }
  }
}

import { pool } from '../db/database';
import { runtimeEnv } from '../config/runtimeEnv';
import { Review } from '../models/Review';
import { Customer } from '../models/Customer';
import { initOrganization } from '../models/Organization';

export interface GoogleReviewData {
  name: string;
  reviewId: string;
  reviewer: {
    displayName: string;
    profilePhotoUrl?: string;
    isAnonymous: boolean;
  };
  starRating: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE';
  comment: string;
  createTime: string;
  updateTime: string;
  reviewReply?: {
    comment: string;
    updateTime: string;
  };
}

export interface GoogleBusinessProfile {
  name: string;
  accountId: string;
  locationId: string;
  title: string;
  address: string;
  phoneNumber?: string;
  websiteUri?: string;
  primaryCategory: string;
  rating: number;
  totalReviewCount: number;
}

export interface ReviewSyncResult {
  syncedCount: number;
  newReviews: number;
  updatedReviews: number;
  errors: string[];
  lastSyncTime: Date;
}

export class GoogleReviewsService {
  /**
   * Get Google Business Profile access token for organization
   */
  private static async getAccessToken(organizationId: string): Promise<string> {
    const result = await pool.query(`
      SELECT access_token, refresh_token, token_expires_at 
      FROM google_business_accounts 
      WHERE organization_id = $1 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [organizationId]);

    if (result.rows.length === 0) {
      throw new Error('Google Business Profile not connected');
    }

    const account = result.rows[0];
    
    // Check if token is expired
    if (new Date() >= new Date(account.token_expires_at)) {
      return await this.refreshAccessToken(account.refresh_token, organizationId);
    }

    return account.access_token;
  }

  /**
   * Refresh expired access token
   */
  private static async refreshAccessToken(refreshToken: string, organizationId: string): Promise<string> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: runtimeEnv.googleBusinessClientId,
        client_secret: runtimeEnv.googleBusinessClientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to refresh Google Business Profile token');
    }

    const tokenData = await response.json();
    
    // Update token in database
    await pool.query(`
      UPDATE google_business_accounts 
      SET access_token = $1, token_expires_at = $2, updated_at = NOW()
      WHERE organization_id = $3
    `, [
      (tokenData as any).access_token,
      new Date(Date.now() + (tokenData as any).expires_in * 1000),
      organizationId
    ]);

    return (tokenData as any).access_token;
  }

  /**
   * Get Google Business Profile accounts for organization
   */
  static async getBusinessProfiles(organizationId: string): Promise<GoogleBusinessProfile[]> {
    const accessToken = await this.getAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpAccountMgmtApi}/accounts`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch business profiles: ${response.statusText}`);
    }

    const data = await response.json();
    const profiles: GoogleBusinessProfile[] = [];

    for (const account of (data as any).accounts || []) {
      // Get locations for each account
      const locationsResponse = await fetch(
        `${runtimeEnv.gbpBusinessInfoApi}/accounts/${account.name}/locations`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (locationsResponse.ok) {
        const locationsData = await locationsResponse.json();
        
        for (const location of (locationsData as any).locations || []) {
          profiles.push({
            name: location.name,
            accountId: account.name,
            locationId: location.name,
            title: location.title || 'Business Location',
            address: location.storefrontAddress?.addressLines?.join(', ') || '',
            phoneNumber: location.primaryPhone,
            websiteUri: location.websiteUri,
            primaryCategory: location.primaryCategory?.displayName || '',
            rating: parseFloat(location.regularHours?.rating) || 0,
            totalReviewCount: parseInt(location.regularHours?.totalReviewCount) || 0,
          });
        }
      }
    }

    return profiles;
  }

  /**
   * Fetch reviews from Google Business Profile
   */
  static async fetchGoogleReviews(
    organizationId: string, 
    accountId: string, 
    locationId: string
  ): Promise<GoogleReviewData[]> {
    const accessToken = await this.getAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch reviews: ${response.statusText}`);
    }

    const data = await response.json();
    return (data as any).reviews || [];
  }

  /**
   * Sync Google reviews to database
   */
  static async syncReviewsToDatabase(
    organizationId: string,
    accountId: string,
    locationId: string
  ): Promise<ReviewSyncResult> {
    const result: ReviewSyncResult = {
      syncedCount: 0,
      newReviews: 0,
      updatedReviews: 0,
      errors: [],
      lastSyncTime: new Date(),
    };

    try {
      const googleReviews = await this.fetchGoogleReviews(organizationId, accountId, locationId);
      
      for (const googleReview of googleReviews) {
        try {
          // Check if review already exists
          const existingReview = await Review.findOne({
            where: {
              organizationId,
              platform: 'google',
              platformReviewId: googleReview.reviewId,
            },
          });

          // Convert Google star rating to number
          const ratingMap = {
            'ONE': 1,
            'TWO': 2,
            'THREE': 3,
            'FOUR': 4,
            'FIVE': 5,
          };
          const rating = ratingMap[googleReview.starRating] || 0;

          // Perform sentiment analysis
          const sentimentAnalysis = await this.analyzeSentiment(googleReview.comment);
          
          // Try to find customer by email or phone
          let customerId: string | undefined;
          if (googleReview.reviewer.displayName && !googleReview.reviewer.isAnonymous) {
            // This is a simplified approach - in production, you might want to match by email/phone
            const customer = await Customer.findOne({
              where: {
                organizationId,
                firstName: googleReview.reviewer.displayName.split(' ')[0],
                lastName: googleReview.reviewer.displayName.split(' ').slice(1).join(' '),
              },
            });
            customerId = customer?.id;
          }

          if (existingReview) {
            // Update existing review
            await existingReview.update({
              rating,
              reviewText: googleReview.comment,
              reviewerName: googleReview.reviewer.displayName,
              sentiment: sentimentAnalysis.sentiment,
              sentimentScore: sentimentAnalysis.score,
              sentimentAnalysis: sentimentAnalysis.analysis,
              isVerified: true,
              isResponded: !!googleReview.reviewReply,
              responseText: googleReview.reviewReply?.comment,
              responseDate: googleReview.reviewReply ? new Date(googleReview.reviewReply.updateTime) : undefined,
              updatedAt: new Date(),
            });
            result.updatedReviews++;
          } else {
            // Create new review
            await Review.create({
              organizationId,
              customerId,
              platform: 'google',
              platformReviewId: googleReview.reviewId,
              rating,
              reviewText: googleReview.comment,
              reviewerName: googleReview.reviewer.displayName,
              reviewUrl: `https://www.google.com/maps/place/?q=place_id:${locationId}`,
              sentiment: sentimentAnalysis.sentiment,
              sentimentScore: sentimentAnalysis.score,
              sentimentAnalysis: sentimentAnalysis.analysis,
              isVerified: true,
              isPublic: true,
              isResponded: !!googleReview.reviewReply,
              responseText: googleReview.reviewReply?.comment,
              responseDate: googleReview.reviewReply ? new Date(googleReview.reviewReply.updateTime) : undefined,
              helpfulVotes: 0,
              totalVotes: 0,
              metadata: {
                googleReviewId: googleReview.reviewId,
                accountId,
                locationId,
                reviewerPhoto: googleReview.reviewer.profilePhotoUrl,
                isAnonymous: googleReview.reviewer.isAnonymous,
                createTime: googleReview.createTime,
                updateTime: googleReview.updateTime,
              },
            });
            result.newReviews++;
          }
          
          result.syncedCount++;
        } catch (error) {
          result.errors.push(`Failed to sync review ${googleReview.reviewId}: ${(error as any).message}`);
        }
      }
    } catch (error) {
      result.errors.push(`Failed to fetch reviews: ${(error as any).message}`);
    }

    return result;
  }

  /**
   * Respond to a Google review
   */
  static async respondToReview(
    organizationId: string,
    accountId: string,
    locationId: string,
    reviewId: string,
    responseText: string
  ): Promise<void> {
    const accessToken = await this.getAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews/${reviewId}/reply`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          comment: responseText,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to respond to review: ${response.statusText}`);
    }

    // Update local database
    await Review.update(
      {
        isResponded: true,
        responseText,
        responseDate: new Date(),
        updatedAt: new Date(),
      },
      {
        where: {
          organizationId,
          platform: 'google',
          platformReviewId: reviewId,
        },
      }
    );
  }

  /**
   * Get review statistics for organization
   */
  static async getReviewStatistics(organizationId: string): Promise<{
    totalReviews: number;
    averageRating: number;
    ratingDistribution: { [key: number]: number };
    sentimentDistribution: { positive: number; negative: number; neutral: number };
    platformDistribution: { [key: string]: number };
    recentReviews: number;
    responseRate: number;
  }> {
    const reviews = await Review.findAll({
      where: { organizationId },
      attributes: [
        'rating',
        'sentiment',
        'platform',
        'createdAt',
        'isResponded',
      ],
    });

    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0 
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews 
      : 0;

    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const sentimentDistribution = { positive: 0, negative: 0, neutral: 0 };
    const platformDistribution: { [key: string]: number } = {};
    
    let respondedCount = 0;
    let recentReviews = 0;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    for (const review of reviews) {
      ratingDistribution[review.rating as keyof typeof ratingDistribution]++;
      sentimentDistribution[review.sentiment]++;
      platformDistribution[review.platform] = (platformDistribution[review.platform] || 0) + 1;
      
      if (review.isResponded) respondedCount++;
      if (review.createdAt >= thirtyDaysAgo) recentReviews++;
    }

    return {
      totalReviews,
      averageRating: Math.round(averageRating * 10) / 10,
      ratingDistribution,
      sentimentDistribution,
      platformDistribution,
      recentReviews,
      responseRate: totalReviews > 0 ? Math.round((respondedCount / totalReviews) * 100) : 0,
    };
  }

  /**
   * Simple sentiment analysis (in production, use a proper NLP service)
   */
  private static async analyzeSentiment(text: string): Promise<{
    sentiment: 'positive' | 'negative' | 'neutral';
    score: number;
    analysis: any;
  }> {
    if (!text) {
      return {
        sentiment: 'neutral',
        score: 0,
        analysis: { overall: 'neutral', aspects: {}, keywords: [], emotions: [] },
      };
    }

    const positiveWords = [
      'excellent', 'amazing', 'great', 'wonderful', 'fantastic', 'outstanding',
      'perfect', 'love', 'best', 'awesome', 'brilliant', 'superb', 'incredible',
      'delicious', 'fresh', 'clean', 'friendly', 'helpful', 'professional',
      'fast', 'quick', 'efficient', 'recommend', 'satisfied', 'happy'
    ];

    const negativeWords = [
      'terrible', 'awful', 'horrible', 'disgusting', 'worst', 'hate',
      'disappointed', 'bad', 'poor', 'slow', 'dirty', 'rude', 'unprofessional',
      'expensive', 'overpriced', 'waste', 'never', 'avoid', 'complaint'
    ];

    const words = text.toLowerCase().split(/\s+/);
    let positiveCount = 0;
    let negativeCount = 0;

    for (const word of words) {
      if (positiveWords.some(pw => word.includes(pw))) positiveCount++;
      if (negativeWords.some(nw => word.includes(nw))) negativeCount++;
    }

    const totalWords = words.length;
    const positiveScore = positiveCount / totalWords;
    const negativeScore = negativeCount / totalWords;

    let sentiment: 'positive' | 'negative' | 'neutral';
    let score: number;

    if (positiveScore > negativeScore && positiveScore > 0.1) {
      sentiment = 'positive';
      score = positiveScore;
    } else if (negativeScore > positiveScore && negativeScore > 0.1) {
      sentiment = 'negative';
      score = -negativeScore;
    } else {
      sentiment = 'neutral';
      score = 0;
    }

    return {
      sentiment,
      score,
      analysis: {
        overall: sentiment,
        aspects: {
          service: sentiment === 'positive' ? 0.8 : sentiment === 'negative' ? -0.8 : 0,
          quality: sentiment === 'positive' ? 0.7 : sentiment === 'negative' ? -0.7 : 0,
        },
        keywords: words.filter(word => 
          positiveWords.some(pw => word.includes(pw)) || 
          negativeWords.some(nw => word.includes(nw))
        ),
        emotions: sentiment === 'positive' ? ['satisfied', 'happy'] : 
                 sentiment === 'negative' ? ['disappointed', 'frustrated'] : ['neutral'],
      },
    };
  }

  /**
   * Generate Google Review link for customers
   */
  static generateReviewLink(organizationId: string, locationId?: string): string {
    // This would typically use the business's Google Place ID
    // For now, we'll use a generic format
    if (locationId) {
      return `https://www.google.com/maps/place/?q=place_id:${locationId}&action=write_review`;
    }
    
    // Fallback to search-based link
    return `https://www.google.com/search?q=write+review+google+maps`;
  }

  /**
   * Check if Google Business Profile is connected
   */
  static async isConnected(organizationId: string): Promise<boolean> {
    try {
      await this.getAccessToken(organizationId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get connection status and business profile info
   */
  static async getConnectionStatus(organizationId: string): Promise<{
    connected: boolean;
    businessProfiles: GoogleBusinessProfile[];
    lastSyncTime?: Date;
    error?: string;
  }> {
    try {
      const connected = await this.isConnected(organizationId);
      if (!connected) {
        return { connected: false, businessProfiles: [] };
      }

      const businessProfiles = await this.getBusinessProfiles(organizationId);
      
      // Get last sync time from database
      const lastReview = await Review.findOne({
        where: { organizationId, platform: 'google' },
        order: [['updatedAt', 'DESC']],
        attributes: ['updatedAt'],
      });

      return {
        connected: true,
        businessProfiles,
        lastSyncTime: lastReview?.updatedAt,
      };
    } catch (error) {
      return {
        connected: false,
        businessProfiles: [],
        error: (error as any).message,
      };
    }
  }
}

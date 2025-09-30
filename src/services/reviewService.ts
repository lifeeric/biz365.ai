import { Op } from 'sequelize';
import Review from '../models/Review';
import Feedback from '../models/Feedback';

export interface ReviewSyncData {
  platform: 'google' | 'zomato' | 'swiggy' | 'instagram';
  platformReviewId: string;
  rating: number;
  reviewText?: string;
  reviewerName?: string;
  reviewerEmail?: string;
  reviewerPhone?: string;
  reviewUrl?: string;
  createdAt: Date;
}

class ReviewService {
  /**
   * Sync external reviews from various platforms
   */
  async syncExternalReviews(organizationId: string, reviews: ReviewSyncData[]): Promise<void> {
    try {
      for (const reviewData of reviews) {
        // Check if review already exists
        const existingReview = await Review.findOne({
          where: {
            organizationId,
            platform: reviewData.platform,
            platformReviewId: reviewData.platformReviewId,
          },
        });

        if (!existingReview) {
          // Analyze sentiment
          const sentiment = this.analyzeSentiment(reviewData.rating, reviewData.reviewText);
          
          // Create new review
          await Review.create({
            organizationId,
            platform: reviewData.platform,
            platformReviewId: reviewData.platformReviewId,
            rating: reviewData.rating,
            reviewText: reviewData.reviewText,
            reviewerName: reviewData.reviewerName,
            reviewerEmail: reviewData.reviewerEmail,
            reviewerPhone: reviewData.reviewerPhone,
            reviewUrl: reviewData.reviewUrl,
            sentiment: sentiment.sentiment,
            sentimentScore: sentiment.score,
            sentimentAnalysis: sentiment.analysis,
            isVerified: true,
            isPublic: true,
            isResponded: false,
            helpfulVotes: 0,
            totalVotes: 0,
            createdAt: reviewData.createdAt,
          });
        }
      }
    } catch (error) {
      console.error('Error syncing external reviews:', error);
      throw error;
    }
  }

  /**
   * Analyze sentiment of review text
   */
  private analyzeSentiment(rating: number, text?: string): {
    sentiment: 'positive' | 'negative' | 'neutral';
    score: number;
    analysis: {
      overall: 'positive' | 'negative' | 'neutral';
      aspects: {
        food?: number;
        service?: number;
        ambiance?: number;
        value?: number;
        cleanliness?: number;
      };
      keywords: string[];
      emotions: string[];
    };
  } {
    let score = (rating - 3) / 2; // Convert 1-5 rating to -1 to 1 score
    let keywords: string[] = [];
    let emotions: string[] = [];

    if (text) {
      // Enhanced sentiment analysis
      const positiveWords = [
        'good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'love', 'perfect',
        'delicious', 'fresh', 'clean', 'friendly', 'helpful', 'fast', 'quick', 'efficient',
        'comfortable', 'cozy', 'beautiful', 'nice', 'awesome', 'outstanding', 'superb'
      ];
      
      const negativeWords = [
        'bad', 'terrible', 'awful', 'horrible', 'disappointed', 'hate', 'worst', 'poor',
        'slow', 'dirty', 'rude', 'unfriendly', 'cold', 'stale', 'overpriced', 'expensive',
        'crowded', 'noisy', 'uncomfortable', 'disgusting', 'mediocre', 'bland'
      ];

      const emotionWords = {
        happy: ['happy', 'joy', 'pleased', 'satisfied', 'delighted', 'thrilled'],
        sad: ['sad', 'disappointed', 'upset', 'frustrated', 'angry', 'annoyed'],
        excited: ['excited', 'thrilled', 'amazed', 'impressed', 'surprised'],
        calm: ['peaceful', 'relaxed', 'comfortable', 'serene'],
      };

      const words = text.toLowerCase().split(/\s+/);
      const positiveCount = words.filter(word => positiveWords.includes(word)).length;
      const negativeCount = words.filter(word => negativeWords.includes(word)).length;
      
      // Extract keywords
      keywords = words.filter(word => 
        word.length > 3 && 
        (positiveWords.includes(word) || negativeWords.includes(word))
      );

      // Extract emotions
      Object.entries(emotionWords).forEach(([emotion, words]) => {
        if (words.some(word => text.toLowerCase().includes(word))) {
          emotions.push(emotion);
        }
      });

      // Adjust score based on text sentiment
      if (positiveCount > negativeCount) {
        score = Math.min(1, score + 0.2);
      } else if (negativeCount > positiveCount) {
        score = Math.max(-1, score - 0.2);
      }
    }

    let sentiment: 'positive' | 'negative' | 'neutral';
    if (score > 0.1) {
      sentiment = 'positive';
    } else if (score < -0.1) {
      sentiment = 'negative';
    } else {
      sentiment = 'neutral';
    }

    // Analyze aspects (simplified - in production, use proper NLP)
    const aspects = {
      food: this.extractAspectScore(text, ['food', 'taste', 'delicious', 'fresh', 'quality', 'menu']),
      service: this.extractAspectScore(text, ['service', 'staff', 'friendly', 'helpful', 'quick', 'fast']),
      ambiance: this.extractAspectScore(text, ['ambiance', 'atmosphere', 'decor', 'music', 'lighting', 'environment']),
      value: this.extractAspectScore(text, ['price', 'value', 'worth', 'expensive', 'cheap', 'affordable']),
      cleanliness: this.extractAspectScore(text, ['clean', 'dirty', 'hygiene', 'tidy', 'messy']),
    };

    return {
      sentiment,
      score,
      analysis: {
        overall: sentiment,
        aspects,
        keywords: [...new Set(keywords)], // Remove duplicates
        emotions: [...new Set(emotions)], // Remove duplicates
      },
    };
  }

  /**
   * Extract aspect-specific sentiment score
   */
  private extractAspectScore(text: string | undefined, keywords: string[]): number {
    if (!text) return 0;

    const words = text.toLowerCase().split(/\s+/);
    const aspectWords = words.filter(word => keywords.includes(word));
    
    if (aspectWords.length === 0) return 0;

    // Simple scoring based on context
    const positiveContext = ['good', 'great', 'excellent', 'amazing', 'wonderful'];
    const negativeContext = ['bad', 'terrible', 'awful', 'poor', 'disappointing'];

    let score = 0;
    aspectWords.forEach(word => {
      const wordIndex = words.indexOf(word);
      const context = words.slice(Math.max(0, wordIndex - 2), wordIndex + 3);
      
      if (context.some(c => positiveContext.includes(c))) {
        score += 1;
      } else if (context.some(c => negativeContext.includes(c))) {
        score -= 1;
      }
    });

    return Math.max(-1, Math.min(1, score / aspectWords.length));
  }

  /**
   * Get unified review dashboard data
   */
  async getReviewDashboard(organizationId: string, filters: any = {}): Promise<any> {
    try {
      const whereClause: any = { organizationId };
      
      if (filters.startDate) {
        whereClause.createdAt = { [Op.gte]: filters.startDate };
      }
      if (filters.endDate) {
        whereClause.createdAt = { ...whereClause.createdAt, [Op.lte]: filters.endDate };
      }
      if (filters.platform) {
        whereClause.platform = filters.platform;
      }
      if (filters.sentiment) {
        whereClause.sentiment = filters.sentiment;
      }

      const reviews = await Review.findAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
      });

      // Calculate unified metrics
      const totalReviews = reviews.length;
      const averageRating = totalReviews > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews : 0;
      
      const platformBreakdown = reviews.reduce((acc, r) => {
        acc[r.platform] = (acc[r.platform] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const sentimentBreakdown = {
        positive: reviews.filter(r => r.sentiment === 'positive').length,
        negative: reviews.filter(r => r.sentiment === 'negative').length,
        neutral: reviews.filter(r => r.sentiment === 'neutral').length,
      };

      const ratingDistribution = {
        1: reviews.filter(r => r.rating === 1).length,
        2: reviews.filter(r => r.rating === 2).length,
        3: reviews.filter(r => r.rating === 3).length,
        4: reviews.filter(r => r.rating === 4).length,
        5: reviews.filter(r => r.rating === 5).length,
      };

      // Aspect analysis
      const aspectScores = this.calculateAspectScores(reviews);
      
      // Recent trends
      const trends = this.calculateReviewTrends(reviews);
      
      // Top keywords and emotions
      const topKeywords = this.extractTopKeywords(reviews);
      const topEmotions = this.extractTopEmotions(reviews);

      // Response rate
      const respondedReviews = reviews.filter(r => r.isResponded).length;
      const responseRate = totalReviews > 0 ? (respondedReviews / totalReviews) * 100 : 0;

      return {
        overview: {
          totalReviews,
          averageRating: Math.round(averageRating * 100) / 100,
          responseRate: Math.round(responseRate * 100) / 100,
          sentimentBreakdown,
        },
        platformBreakdown,
        ratingDistribution,
        aspectScores,
        trends,
        insights: {
          topKeywords,
          topEmotions,
          mostCommonComplaints: this.extractCommonComplaints(reviews),
          mostCommonPraises: this.extractCommonPraises(reviews),
        },
        recentReviews: reviews.slice(0, 10).map(r => ({
          id: r.id,
          platform: r.platform,
          rating: r.rating,
          reviewText: r.reviewText,
          reviewerName: r.reviewerName,
          sentiment: r.sentiment,
          createdAt: r.createdAt,
          isResponded: r.isResponded,
        })),
      };
    } catch (error) {
      console.error('Error getting review dashboard:', error);
      throw error;
    }
  }

  /**
   * Calculate aspect scores across all reviews
   */
  private calculateAspectScores(reviews: any[]): any {
    const aspects = ['food', 'service', 'ambiance', 'value', 'cleanliness'];
    const scores: Record<string, number> = {};

    aspects.forEach(aspect => {
      const aspectReviews = reviews.filter(r => r.sentimentAnalysis?.aspects?.[aspect] !== undefined);
      if (aspectReviews.length > 0) {
        const totalScore = aspectReviews.reduce((sum, r) => sum + (r.sentimentAnalysis.aspects[aspect] || 0), 0);
        scores[aspect] = Math.round((totalScore / aspectReviews.length) * 100) / 100;
      } else {
        scores[aspect] = 0;
      }
    });

    return scores;
  }

  /**
   * Calculate review trends over time
   */
  private calculateReviewTrends(reviews: any[]): any {
    const last30Days = reviews.filter(r => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      return r.createdAt >= thirtyDaysAgo;
    });

    const previous30Days = reviews.filter(r => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      return r.createdAt >= sixtyDaysAgo && r.createdAt < thirtyDaysAgo;
    });

    const currentAvg = last30Days.length > 0 ? 
      last30Days.reduce((sum, r) => sum + r.rating, 0) / last30Days.length : 0;
    const previousAvg = previous30Days.length > 0 ? 
      previous30Days.reduce((sum, r) => sum + r.rating, 0) / previous30Days.length : 0;

    return {
      currentPeriod: {
        count: last30Days.length,
        averageRating: Math.round(currentAvg * 100) / 100,
      },
      previousPeriod: {
        count: previous30Days.length,
        averageRating: Math.round(previousAvg * 100) / 100,
      },
      trend: currentAvg > previousAvg ? 'improving' : currentAvg < previousAvg ? 'declining' : 'stable',
      changePercentage: previousAvg > 0 ? Math.round(((currentAvg - previousAvg) / previousAvg) * 100) : 0,
    };
  }

  /**
   * Extract top keywords from all reviews
   */
  private extractTopKeywords(reviews: any[]): string[] {
    const keywordCounts: Record<string, number> = {};

    reviews.forEach(review => {
      if (review.sentimentAnalysis?.keywords) {
        review.sentimentAnalysis.keywords.forEach((keyword: string) => {
          keywordCounts[keyword] = (keywordCounts[keyword] || 0) + 1;
        });
      }
    });

    return Object.entries(keywordCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 20)
      .map(([keyword]) => keyword);
  }

  /**
   * Extract top emotions from all reviews
   */
  private extractTopEmotions(reviews: any[]): string[] {
    const emotionCounts: Record<string, number> = {};

    reviews.forEach(review => {
      if (review.sentimentAnalysis?.emotions) {
        review.sentimentAnalysis.emotions.forEach((emotion: string) => {
          emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
        });
      }
    });

    return Object.entries(emotionCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([emotion]) => emotion);
  }

  /**
   * Extract common complaints from negative reviews
   */
  private extractCommonComplaints(reviews: any[]): string[] {
    const negativeReviews = reviews.filter(r => r.sentiment === 'negative' && r.reviewText);
    const complaints: Record<string, number> = {};

    negativeReviews.forEach(review => {
      const words = review.reviewText.toLowerCase().split(/\s+/);
      words.forEach((word: string) => {
        if (word.length > 3) {
          complaints[word] = (complaints[word] || 0) + 1;
        }
      });
    });

    return Object.entries(complaints)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 15)
      .map(([word]) => word);
  }

  /**
   * Extract common praises from positive reviews
   */
  private extractCommonPraises(reviews: any[]): string[] {
    const positiveReviews = reviews.filter(r => r.sentiment === 'positive' && r.reviewText);
    const praises: Record<string, number> = {};

    positiveReviews.forEach(review => {
      const words = review.reviewText.toLowerCase().split(/\s+/);
      words.forEach((word: string) => {
        if (word.length > 3) {
          praises[word] = (praises[word] || 0) + 1;
        }
      });
    });

    return Object.entries(praises)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 15)
      .map(([word]) => word);
  }

  /**
   * Respond to a review
   */
  async respondToReview(reviewId: string, responseText: string, organizationId: string): Promise<void> {
    try {
      const review = await Review.findOne({
        where: { id: reviewId, organizationId },
      });

      if (!review) {
        throw new Error('Review not found');
      }

      await review.update({
        isResponded: true,
        responseText,
        responseDate: new Date(),
      });

      // In production, you would also post the response to the external platform
      // This would require platform-specific APIs
    } catch (error) {
      console.error('Error responding to review:', error);
      throw error;
    }
  }

  /**
   * Get reviews requiring response
   */
  async getReviewsRequiringResponse(organizationId: string): Promise<any[]> {
    try {
      const reviews = await Review.findAll({
        where: {
          organizationId,
          isResponded: false,
          isPublic: true,
        },
        order: [['createdAt', 'DESC']],
        limit: 50,
      });

      return reviews.map(review => ({
        id: review.id,
        platform: review.platform,
        rating: review.rating,
        reviewText: review.reviewText,
        reviewerName: review.reviewerName,
        sentiment: review.sentiment,
        createdAt: review.createdAt,
        reviewUrl: review.reviewUrl,
      }));
    } catch (error) {
      console.error('Error getting reviews requiring response:', error);
      throw error;
    }
  }

  /**
   * Get reviews with filters
   */
  async getReviews(organizationId: string, filters: any = {}): Promise<any> {
    try {
      const whereClause: any = { organizationId };
      
      if (filters.startDate) {
        whereClause.createdAt = { [Op.gte]: filters.startDate };
      }
      if (filters.endDate) {
        whereClause.createdAt = { ...whereClause.createdAt, [Op.lte]: filters.endDate };
      }
      if (filters.platform) {
        whereClause.platform = filters.platform;
      }
      if (filters.sentiment) {
        whereClause.sentiment = filters.sentiment;
      }
      if (filters.rating) {
        whereClause.rating = filters.rating;
      }

      const limit = parseInt(filters.limit) || 50;
      const offset = parseInt(filters.offset) || 0;

      const { count, rows } = await Review.findAndCountAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
        limit,
        offset,
      });

      return {
        reviews: rows.map(review => review.toJSON()),
        total: count,
        limit,
        offset,
      };
    } catch (error) {
      console.error('Error getting reviews:', error);
      throw error;
    }
  }

  /**
   * Get specific review
   */
  async getReview(reviewId: string, organizationId: string): Promise<any> {
    try {
      const review = await Review.findOne({
        where: { id: reviewId, organizationId },
      });

      return review ? review.toJSON() : null;
    } catch (error) {
      console.error('Error getting review:', error);
      throw error;
    }
  }

  /**
   * Update review
   */
  async updateReview(reviewId: string, organizationId: string, updateData: any): Promise<any> {
    try {
      const review = await Review.findOne({
        where: { id: reviewId, organizationId },
      });

      if (!review) {
        throw new Error('Review not found');
      }

      await review.update(updateData);
      return review.toJSON();
    } catch (error) {
      console.error('Error updating review:', error);
      throw error;
    }
  }

  /**
   * Delete review
   */
  async deleteReview(reviewId: string, organizationId: string): Promise<void> {
    try {
      const review = await Review.findOne({
        where: { id: reviewId, organizationId },
      });

      if (!review) {
        throw new Error('Review not found');
      }

      await review.destroy();
    } catch (error) {
      console.error('Error deleting review:', error);
      throw error;
    }
  }
}

export default new ReviewService();

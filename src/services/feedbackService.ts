import { Op } from 'sequelize';
import Feedback from '../models/Feedback';
import FeedbackTemplate from '../models/FeedbackTemplate';
import Review from '../models/Review';
// Import services (these will be implemented separately)
// import { sendSMS } from './smsService';
// import { sendWhatsApp } from './whatsappService';
// import { sendEmail } from './emailService';
// import { loyaltyService } from './loyaltyService';
// import { couponService } from './couponService';

export interface FeedbackTriggerData {
  organizationId: string;
  customerId?: string;
  transactionId?: string;
  posOrderId?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerName?: string;
  transactionAmount?: number;
  customerSegment?: string;
}

export interface FeedbackSubmissionData {
  templateId: string;
  rating: number;
  feedbackText?: string;
  answers: Record<string, any>;
  customerId?: string;
  transactionId?: string;
}

class FeedbackService {
  /**
   * Trigger feedback request after transaction
   */
  async triggerFeedback(data: FeedbackTriggerData): Promise<void> {
    try {
      // Get active feedback template for organization
      const template = await FeedbackTemplate.findOne({
        where: {
          organizationId: data.organizationId,
          isActive: true,
          triggerType: 'transaction',
        },
        order: [['isDefault', 'DESC'], ['createdAt', 'ASC']],
      });

      if (!template) {
        console.log(`No feedback template found for organization ${data.organizationId}`);
        return;
      }

      // Check if customer segment matches template segments
      if (template.customerSegments && template.customerSegments.length > 0) {
        if (!data.customerSegment || !template.customerSegments.includes(data.customerSegment)) {
          console.log(`Customer segment ${data.customerSegment} not in template segments`);
          return;
        }
      }

      // Schedule feedback request based on trigger delay
      setTimeout(async () => {
        await this.sendFeedbackRequest(template, data);
      }, template.triggerDelay * 60 * 1000); // Convert minutes to milliseconds

    } catch (error) {
      console.error('Error triggering feedback:', error);
      throw error;
    }
  }

  /**
   * Send feedback request via configured channels
   */
  private async sendFeedbackRequest(template: any, data: FeedbackTriggerData): Promise<void> {
    const feedbackUrl = `${process.env.APP_URL}/feedback/${template.id}?customer=${data.customerId}&transaction=${data.transactionId}`;
    
    for (const channel of template.channels) {
      try {
        switch (channel) {
          case 'sms':
            if (data.customerPhone) {
              await this.sendSMSFeedback(template, data.customerPhone, feedbackUrl);
            }
            break;
          case 'whatsapp':
            if (data.customerPhone) {
              await this.sendWhatsAppFeedback(template, data.customerPhone, feedbackUrl);
            }
            break;
          case 'email':
            if (data.customerEmail) {
              await this.sendEmailFeedback(template, data.customerEmail, feedbackUrl);
            }
            break;
        }
      } catch (error) {
        console.error(`Error sending feedback via ${channel}:`, error);
      }
    }
  }

  /**
   * Send SMS feedback request
   */
  private async sendSMSFeedback(template: any, phone: string, feedbackUrl: string): Promise<void> {
    const message = `Hi! How was your recent experience with ${template.branding.companyName}? 
Rate us: ${feedbackUrl}
Reply STOP to opt out.`;

    // TODO: Implement SMS service
    console.log(`SMS to ${phone}: ${message}`);
    // await sendSMS({
    //   to: phone,
    //   message,
    //   organizationId: template.organizationId,
    // });
  }

  /**
   * Send WhatsApp feedback request
   */
  private async sendWhatsAppFeedback(template: any, phone: string, feedbackUrl: string): Promise<void> {
    const message = `Hi! 👋 

How was your recent experience with *${template.branding.companyName}*? 

We'd love to hear your feedback! Please take a moment to rate us:

${feedbackUrl}

Thank you for choosing us! 🙏`;

    // TODO: Implement WhatsApp service
    console.log(`WhatsApp to ${phone}: ${message}`);
    // await sendWhatsApp({
    //   to: phone,
    //   message,
    //   organizationId: template.organizationId,
    // });
  }

  /**
   * Send Email feedback request
   */
  private async sendEmailFeedback(template: any, email: string, feedbackUrl: string): Promise<void> {
    const subject = `How was your experience with ${template.branding.companyName}?`;
    
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="text-align: center; padding: 20px; background-color: ${template.theme.primaryColor}; color: white;">
          ${template.branding.logoUrl ? `<img src="${template.branding.logoUrl}" alt="${template.branding.companyName}" style="max-height: 60px;">` : ''}
          <h1 style="margin: 10px 0;">${template.branding.companyName}</h1>
        </div>
        
        <div style="padding: 30px; background-color: ${template.theme.backgroundColor};">
          <h2 style="color: ${template.theme.textColor};">How was your experience?</h2>
          <p style="color: ${template.theme.textColor}; font-size: 16px; line-height: 1.6;">
            We hope you enjoyed your recent visit! Your feedback helps us improve our service.
          </p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${feedbackUrl}" 
               style="background-color: ${template.theme.primaryColor}; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-size: 18px; font-weight: bold;">
              Share Your Feedback
            </a>
          </div>
          
          ${template.branding.customMessage ? `<p style="color: ${template.theme.textColor}; font-style: italic;">${template.branding.customMessage}</p>` : ''}
        </div>
        
        <div style="text-align: center; padding: 20px; background-color: #f5f5f5; color: #666; font-size: 12px;">
          ${template.branding.footerText || 'Thank you for choosing us!'}
        </div>
      </div>
    `;

    // TODO: Implement email service
    console.log(`Email to ${email}: ${subject}`);
    // await sendEmail({
    //   to: email,
    //   subject,
    //   html: htmlContent,
    //   organizationId: template.organizationId,
    // });
  }

  /**
   * Submit feedback from customer
   */
  async submitFeedback(data: FeedbackSubmissionData): Promise<{ feedback: any; actions: any }> {
    try {
      const template = await FeedbackTemplate.findByPk(data.templateId);
      if (!template) {
        throw new Error('Feedback template not found');
      }

      // Analyze sentiment
      const sentiment = this.analyzeSentiment(data.rating, data.feedbackText);
      
      // Create feedback record
      const feedback = await Feedback.create({
        organizationId: template.organizationId,
        customerId: data.customerId,
        transactionId: data.transactionId,
        channel: 'in_app', // Assuming web submission
        rating: data.rating,
        feedbackText: data.feedbackText,
        sentiment: sentiment.sentiment,
        sentimentScore: sentiment.score,
        customQuestions: data.answers,
        customerSegment: await this.getCustomerSegment(data.customerId),
        isRedirectedToReview: false,
        managerNotified: false,
      });

      // Determine actions based on rating
      const actions = await this.processFeedbackActions(feedback, template);

      return { feedback, actions };
    } catch (error) {
      console.error('Error submitting feedback:', error);
      throw error;
    }
  }

  /**
   * Analyze sentiment from rating and text
   */
  private analyzeSentiment(rating: number, text?: string): { sentiment: 'positive' | 'negative' | 'neutral'; score: number } {
    let score = (rating - 3) / 2; // Convert 1-5 rating to -1 to 1 score

    // Simple text sentiment analysis (in production, use a proper NLP service)
    if (text) {
      const positiveWords = ['good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'love', 'perfect'];
      const negativeWords = ['bad', 'terrible', 'awful', 'horrible', 'disappointed', 'hate', 'worst', 'poor'];
      
      const words = text.toLowerCase().split(/\s+/);
      const positiveCount = words.filter(word => positiveWords.includes(word)).length;
      const negativeCount = words.filter(word => negativeWords.includes(word)).length;
      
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

    return { sentiment, score };
  }

  /**
   * Process actions based on feedback rating
   */
  private async processFeedbackActions(feedback: any, template: any): Promise<any> {
    const actions = {
      redirectedToReview: false,
      loyaltyPointsAwarded: 0,
      couponGenerated: null as { code: string } | null,
      managerNotified: false,
    };

    try {
      if (feedback.rating >= template.positiveThreshold) {
        // Positive feedback actions
        if (template.positiveActions.redirectToReview) {
          const reviewUrl = await this.generateReviewUrl(template.positiveActions.reviewPlatform, template.organizationId);
          await feedback.update({
            isRedirectedToReview: true,
            reviewPlatform: template.positiveActions.reviewPlatform,
            reviewUrl,
          });
          actions.redirectedToReview = true;
        }

        if (template.positiveActions.awardLoyaltyPoints && feedback.customerId) {
          const points = template.positiveActions.loyaltyPointsAmount;
          // TODO: Implement loyalty service
          console.log(`Awarding ${points} loyalty points to customer ${feedback.customerId}`);
          // await loyaltyService.awardPoints(feedback.customerId, points, 'feedback_reward', feedback.id);
          await feedback.update({ loyaltyPointsAwarded: points });
          actions.loyaltyPointsAwarded = points;
        }

        if (template.positiveActions.sendCoupon && feedback.customerId) {
          // TODO: Implement coupon service
          const couponCode = `COUPON_${Date.now()}`;
          console.log(`Generating coupon ${couponCode} for customer ${feedback.customerId}`);
          // const coupon = await couponService.generateCoupon({
          //   customerId: feedback.customerId,
          //   templateId: template.positiveActions.couponTemplateId,
          //   organizationId: template.organizationId,
          // });
          await feedback.update({ couponCode: couponCode });
          actions.couponGenerated = { code: couponCode };
        }
      } else if (feedback.rating <= template.negativeThreshold) {
        // Negative feedback actions
        if (template.negativeActions.notifyManager) {
          await this.notifyManager(feedback, template);
          await feedback.update({
            managerNotified: true,
            managerNotificationSentAt: new Date(),
          });
          actions.managerNotified = true;
        }
      }

      return actions;
    } catch (error) {
      console.error('Error processing feedback actions:', error);
      throw error;
    }
  }

  /**
   * Generate review URL for external platform
   */
  private async generateReviewUrl(platform: string, organizationId: string): Promise<string> {
    // In production, you would have organization-specific review URLs
    const baseUrls: { [key: string]: string } = {
      google: 'https://www.google.com/maps/place/your-business',
      zomato: 'https://www.zomato.com/your-restaurant',
      swiggy: 'https://www.swiggy.com/restaurant/your-restaurant',
      instagram: 'https://www.instagram.com/your-business',
    };

    return baseUrls[platform] || baseUrls.google;
  }

  /**
   * Notify manager about negative feedback
   */
  private async notifyManager(feedback: any, template: any): Promise<void> {
    const message = `🚨 Negative Feedback Alert!

Customer Rating: ${feedback.rating}/5
Feedback: ${feedback.feedbackText || 'No text provided'}
Customer ID: ${feedback.customerId || 'Anonymous'}
Transaction ID: ${feedback.transactionId || 'N/A'}
Time: ${feedback.createdAt}

Please review and take appropriate action.`;

    // Send notifications via configured channels
    for (const channel of template.negativeActions.notificationChannels) {
      try {
        switch (channel) {
          case 'email':
            for (const email of template.negativeActions.managerEmails) {
              // TODO: Implement email service
              console.log(`Manager email to ${email}: Negative Feedback Alert`);
              // await sendEmail({
              //   to: email,
              //   subject: 'Negative Feedback Alert',
              //   text: message,
              //   organizationId: template.organizationId,
              // });
            }
            break;
          case 'whatsapp':
            for (const phone of template.negativeActions.managerPhones) {
              // TODO: Implement WhatsApp service
              console.log(`Manager WhatsApp to ${phone}: ${message}`);
              // await sendWhatsApp({
              //   to: phone,
              //   message,
              //   organizationId: template.organizationId,
              // });
            }
            break;
          case 'sms':
            for (const phone of template.negativeActions.managerPhones) {
              // TODO: Implement SMS service
              console.log(`Manager SMS to ${phone}: ${message}`);
              // await sendSMS({
              //   to: phone,
              //   message,
              //   organizationId: template.organizationId,
              // });
            }
            break;
        }
      } catch (error) {
        console.error(`Error sending ${channel} notification:`, error);
      }
    }
  }

  /**
   * Get customer segment
   */
  private async getCustomerSegment(customerId?: string): Promise<string | undefined> {
    if (!customerId) return undefined;
    
    // In production, you would query the customer segmentation service
    // For now, return undefined
    return undefined;
  }

  /**
   * Get feedback templates for organization
   */
  async getFeedbackTemplates(organizationId: string): Promise<any[]> {
    try {
      const templates = await FeedbackTemplate.findAll({
        where: { organizationId },
        order: [['isDefault', 'DESC'], ['createdAt', 'ASC']],
      });

      return templates.map(template => template.toJSON());
    } catch (error) {
      console.error('Error getting feedback templates:', error);
      throw error;
    }
  }

  /**
   * Create feedback template
   */
  async createFeedbackTemplate(templateData: any): Promise<any> {
    try {
      const template = await FeedbackTemplate.create(templateData);
      return template.toJSON();
    } catch (error) {
      console.error('Error creating feedback template:', error);
      throw error;
    }
  }

  /**
   * Update feedback template
   */
  async updateFeedbackTemplate(templateId: string, organizationId: string, updateData: any): Promise<any> {
    try {
      const template = await FeedbackTemplate.findOne({
        where: { id: templateId, organizationId },
      });

      if (!template) {
        throw new Error('Template not found');
      }

      await template.update(updateData);
      return template.toJSON();
    } catch (error) {
      console.error('Error updating feedback template:', error);
      throw error;
    }
  }

  /**
   * Delete feedback template
   */
  async deleteFeedbackTemplate(templateId: string, organizationId: string): Promise<void> {
    try {
      const template = await FeedbackTemplate.findOne({
        where: { id: templateId, organizationId },
      });

      if (!template) {
        throw new Error('Template not found');
      }

      await template.destroy();
    } catch (error) {
      console.error('Error deleting feedback template:', error);
      throw error;
    }
  }

  /**
   * Get feedback template by ID
   */
  async getFeedbackTemplate(templateId: string): Promise<any> {
    try {
      const template = await FeedbackTemplate.findByPk(templateId);
      return template ? template.toJSON() : null;
    } catch (error) {
      console.error('Error getting feedback template:', error);
      throw error;
    }
  }

  /**
   * Get feedback analytics
   */
  async getFeedbackAnalytics(organizationId: string, filters: any = {}): Promise<any> {
    try {
      const whereClause: any = { organizationId };
      
      if (filters.startDate) {
        whereClause.createdAt = { [Op.gte]: filters.startDate };
      }
      if (filters.endDate) {
        whereClause.createdAt = { ...whereClause.createdAt, [Op.lte]: filters.endDate };
      }
      if (filters.channel) {
        whereClause.channel = filters.channel;
      }
      if (filters.sentiment) {
        whereClause.sentiment = filters.sentiment;
      }

      const feedbacks = await Feedback.findAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
      });

      // Calculate analytics
      const totalFeedbacks = feedbacks.length;
      const averageRating = totalFeedbacks > 0 ? feedbacks.reduce((sum, f) => sum + f.rating, 0) / totalFeedbacks : 0;
      
      const sentimentBreakdown = {
        positive: feedbacks.filter(f => f.sentiment === 'positive').length,
        negative: feedbacks.filter(f => f.sentiment === 'negative').length,
        neutral: feedbacks.filter(f => f.sentiment === 'neutral').length,
      };

      const ratingDistribution = {
        1: feedbacks.filter(f => f.rating === 1).length,
        2: feedbacks.filter(f => f.rating === 2).length,
        3: feedbacks.filter(f => f.rating === 3).length,
        4: feedbacks.filter(f => f.rating === 4).length,
        5: feedbacks.filter(f => f.rating === 5).length,
      };

      const channelBreakdown = feedbacks.reduce((acc, f) => {
        acc[f.channel] = (acc[f.channel] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const recentTrends = this.calculateTrends(feedbacks);

      return {
        totalFeedbacks,
        averageRating: Math.round(averageRating * 100) / 100,
        sentimentBreakdown,
        ratingDistribution,
        channelBreakdown,
        recentTrends,
        topComplaints: this.extractTopComplaints(feedbacks),
        topPraises: this.extractTopPraises(feedbacks),
      };
    } catch (error) {
      console.error('Error getting feedback analytics:', error);
      throw error;
    }
  }

  /**
   * Calculate trends over time
   */
  private calculateTrends(feedbacks: any[]): any {
    const last30Days = feedbacks.filter(f => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      return f.createdAt >= thirtyDaysAgo;
    });

    const previous30Days = feedbacks.filter(f => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      return f.createdAt >= sixtyDaysAgo && f.createdAt < thirtyDaysAgo;
    });

    const currentAvg = last30Days.length > 0 ? 
      last30Days.reduce((sum, f) => sum + f.rating, 0) / last30Days.length : 0;
    const previousAvg = previous30Days.length > 0 ? 
      previous30Days.reduce((sum, f) => sum + f.rating, 0) / previous30Days.length : 0;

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
   * Extract top complaints from negative feedback
   */
  private extractTopComplaints(feedbacks: any[]): string[] {
    const negativeFeedbacks = feedbacks.filter(f => f.sentiment === 'negative' && f.feedbackText);
    const complaints: Record<string, number> = {};

    negativeFeedbacks.forEach(feedback => {
      const words = feedback.feedbackText.toLowerCase().split(/\s+/);
      words.forEach((word: string) => {
        if (word.length > 3) { // Filter out short words
          complaints[word] = (complaints[word] || 0) + 1;
        }
      });
    });

    return Object.entries(complaints)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word);
  }

  /**
   * Extract top praises from positive feedback
   */
  private extractTopPraises(feedbacks: any[]): string[] {
    const positiveFeedbacks = feedbacks.filter(f => f.sentiment === 'positive' && f.feedbackText);
    const praises: Record<string, number> = {};

    positiveFeedbacks.forEach(feedback => {
      const words = feedback.feedbackText.toLowerCase().split(/\s+/);
      words.forEach((word: string) => {
        if (word.length > 3) { // Filter out short words
          praises[word] = (praises[word] || 0) + 1;
        }
      });
    });

    return Object.entries(praises)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word);
  }
}

export default new FeedbackService();

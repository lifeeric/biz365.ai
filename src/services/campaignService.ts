import { Op } from 'sequelize';
import { Campaign, CampaignAttributes, CampaignCreationAttributes, CampaignQueryParams } from '../models/Campaign';
import { UserCreditsAttributes, UserCreditsCreationAttributes } from '../models/UserCredits';
import { CreditTransactionAttributes, CreditTransactionCreationAttributes } from '../models/CreditTransaction';
import { CampaignLinkAttributes, CampaignLinkCreationAttributes } from '../models/CampaignLink';

// Get models from global scope
const UserCredits = (global as any).UserCredits;
const CreditTransaction = (global as any).CreditTransaction;
const CampaignLink = (global as any).CampaignLink;

// Type the global models properly
type UserCreditsModel = typeof UserCredits;
type CreditTransactionModel = typeof CreditTransaction;
type CampaignLinkModel = typeof CampaignLink;

export class CampaignService {
  
  // Create a new campaign
  async createCampaign(campaignData: CampaignCreationAttributes): Promise<CampaignAttributes> {
    try {
      // Generate campaign ID
      const campaignId = this.generateCampaignId(campaignData.userId || '');
      
      // Calculate credits if SMS content is provided
      const creditsUsed = this.calculateCreditsUsed(campaignData);
      
      // Generate campaign link
      const campaignLink = this.generateCampaignLink();
      
      const campaign = await Campaign.create({
        ...campaignData,
        id: campaignId,
        performance: {
          reach: 0,
          clicks: 0,
          conversions: 0,
          revenue: 0
        }
      });

      // Create campaign link record
      await CampaignLink.create({
        campaignId: campaign.id,
        linkCode: campaignLink.split('/').pop() || '',
        fullUrl: campaignLink,
        linkType: 'biz365'
      });

      // Deduct credits from user account
      if (Object.values(creditsUsed).some((credit: any) => credit > 0)) {
        await this.deductCredits(campaignData.userId!, campaignData.organizationId!, creditsUsed, campaign.id);
      }

      return campaign as any;
    } catch (error) {
      console.error('Error creating campaign:', error);
      throw new Error('Failed to create campaign');
    }
  }

  // Get campaigns with filtering and pagination
  async getCampaigns(params: CampaignQueryParams): Promise<{ campaigns: CampaignAttributes[]; total: number }> {
    try {
      const {
        status,
        rewardType,
        channels,
        userId,
        organizationId,
        limit = 20,
        offset = 0,
        search,
        sortBy = 'createdAt',
        sortOrder = 'DESC'
      } = params as any;

      const where: any = {};
      
      if (userId) where.userId = userId;
      if (organizationId) where.organizationId = organizationId;
      if (status) where.status = status;
      if (rewardType) where.rewardType = rewardType;
      if (channels && channels.length > 0) {
        where.channels = { [Op.contains]: channels };
      }
      if (search) {
        where[Op.or] = [
          { campaignName: { [Op.iLike]: `%${search}%` } },
          { campaignId: { [Op.iLike]: `%${search}%` } }
        ];
      }

      const { count, rows } = await Campaign.findAndCountAll({
        where,
        limit,
        offset,
        order: [[sortBy, sortOrder]],
        attributes: { exclude: ['updatedAt'] }
    });

    return {
        campaigns: rows.map((campaign: any) => (campaign as any).toJSON()),
        total: count
      };
    } catch (error) {
      console.error('Error getting campaigns:', error);
      throw new Error('Failed to get campaigns');
    }
  }

  // Get campaign by ID
  async getCampaignById(campaignId: string, userId: string): Promise<CampaignAttributes | null> {
    try {
      const campaign = await (Campaign as any).findOne({
        where: {
          id: campaignId,
          userId
        }
      });

      return campaign ? (campaign as any).toJSON() : null;
    } catch (error) {
      console.error('Error getting campaign by ID:', error);
      throw new Error('Failed to get campaign');
    }
  }

  // Update campaign
  async updateCampaign(campaignId: string, userId: string, updateData: Partial<CampaignAttributes>): Promise<CampaignAttributes | null> {
    try {
      const campaign = await (Campaign as any).findOne({
        where: {
          id: campaignId,
          userId
        }
      });

      if (!campaign) {
        return null;
      }

      // Recalculate credits if SMS content is updated
      if ((updateData as any).smsContent) {
        (updateData as any).creditsUsed = this.calculateCreditsUsed({
          ...(campaign as any).toJSON(),
          ...updateData
        });
      }

      await (campaign as any).update(updateData);
      return campaign as any;
    } catch (error) {
      console.error('Error updating campaign:', error);
      throw new Error('Failed to update campaign');
    }
  }

  // Delete campaign
  async deleteCampaign(campaignId: string, userId: string): Promise<boolean> {
    try {
      const campaign = await (Campaign as any).findOne({
        where: {
          id: campaignId,
          userId
        }
      });

    if (!campaign) {
        return false;
      }

      // Refund credits if campaign was published
      if (campaign.status === 'LIVE') {
        await this.refundCredits(userId, campaign.organizationId, (campaign as any).creditsUsed, campaignId);
      }

      await (campaign as any).destroy();
      return true;
    } catch (error) {
      console.error('Error deleting campaign:', error);
      throw new Error('Failed to delete campaign');
    }
  }

  // Publish campaign
  async publishCampaign(campaignId: string, userId: string): Promise<CampaignAttributes | null> {
    try {
      const campaign = await (Campaign as any).findOne({
        where: {
          id: campaignId,
          userId
        }
      });

      if (!campaign) {
        return null;
      }

      // Check if user has sufficient credits
      const userCredits = await UserCredits.findOne({
        where: {
          userId,
          organizationId: campaign.organizationId
        }
      });

      if (!userCredits) {
        throw new Error('User credits not found');
      }

      // Validate credits
      const creditsUsed = campaign.creditsUsed || { sms: 0, email: 0, whatsapp: 0 };
      if ((userCredits.smsUsed || 0) + creditsUsed.sms > userCredits.smsCredits ||
          (userCredits.emailUsed || 0) + creditsUsed.email > userCredits.emailCredits ||
          (userCredits.whatsappUsed || 0) + creditsUsed.whatsapp > userCredits.whatsappCredits) {
        throw new Error('Insufficient credits to publish campaign');
      }

      // Update campaign status
      await (campaign as any).update({
        status: 'LIVE' as any,
        publishedAt: new Date()
      });

      return campaign as any;
        } catch (error) {
      console.error('Error publishing campaign:', error);
      throw new Error('Failed to publish campaign');
    }
  }

  // Get campaign drafts
  async getDrafts(userId: string, organizationId: string): Promise<CampaignAttributes[]> {
    try {
      const campaigns = await Campaign.findAll({
        where: {
          userId,
          organizationId,
          status: 'DRAFT'
        },
        order: [['updatedAt', 'DESC']]
      });

      return campaigns.map((campaign: any) => (campaign as any).toJSON());
        } catch (error) {
      console.error('Error getting drafts:', error);
      throw new Error('Failed to get drafts');
    }
  }

  // Get published campaigns
  async getPublishedCampaigns(userId: string, organizationId: string): Promise<CampaignAttributes[]> {
    try {
      const campaigns = await Campaign.findAll({
        where: {
          userId,
          organizationId,
          status: ['PUBLISHED', 'COMPLETED']
        },
        order: [['publishedAt', 'DESC']]
      });

      return campaigns.map((campaign: any) => (campaign as any).toJSON());
        } catch (error) {
      console.error('Error getting published campaigns:', error);
      throw new Error('Failed to get published campaigns');
    }
  }

  // Generate unique campaign ID
  private generateCampaignId(userId: string): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const date = String(now.getDate()).padStart(2, '0');
    
    // Get user initials (simplified - in real app, get from user profile)
    const userInitials = 'BIZ';
    
    // Generate sequential number (simplified)
    const timestamp = Date.now().toString().slice(-3);
    
    return `${userInitials}-${year}-${month}-${date}-${timestamp}`;
  }

  // Calculate credits used for campaign
  private calculateCreditsUsed(campaignData: CampaignCreationAttributes | CampaignAttributes): any {
    const creditsUsed = {
      sms: 0,
      email: 0,
      whatsapp: 0
    };

    if (campaignData.channels) {
      Object.keys(campaignData.channels).forEach((channel: string) => {
        if (channel === 'sms' && (campaignData as any).smsContent) {
          // Calculate SMS credits based on character count
          const greeting = 'Dear Customer,';
          const companyName = `-${(campaignData as any).campaignName || 'Company'}`;
          const fullMessage = `${greeting}\n${(campaignData as any).smsContent}\n${companyName}`;
          const charCount = fullMessage.length;
          creditsUsed.sms = Math.ceil(charCount / 50);
        } else if (channel === 'email') {
          creditsUsed.email = 1;
        } else if (channel === 'whatsapp') {
          creditsUsed.whatsapp = 1;
        }
      });
    }

    return creditsUsed;
  }

  // Generate campaign link
  private generateCampaignLink(): string {
    const baseUrl = 'biz365.ai';
    const randomId = Math.random().toString(36).substr(2, 8).toUpperCase();
    return `https://${baseUrl}/c/${randomId}`;
  }

  // Deduct credits from user account
  private async deductCredits(userId: string, organizationId: string, creditsUsed: any, campaignId: string): Promise<void> {
    try {
      const userCredits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!userCredits) {
        throw new Error('User credits not found');
      }

      // Update used credits
      await userCredits.update({
        smsUsed: (userCredits.smsUsed || 0) + creditsUsed.sms,
        emailUsed: (userCredits.emailUsed || 0) + creditsUsed.email,
        whatsappUsed: (userCredits.whatsappUsed || 0) + creditsUsed.whatsapp,
        totalSmsTransactions: userCredits.totalSmsTransactions + (creditsUsed.sms > 0 ? 1 : 0),
        totalEmailTransactions: userCredits.totalEmailTransactions + (creditsUsed.email > 0 ? 1 : 0),
        totalWhatsappTransactions: userCredits.totalWhatsappTransactions + (creditsUsed.whatsapp > 0 ? 1 : 0)
      });

      // Record transaction
      if (Object.values(creditsUsed).some((credit: any) => credit > 0)) {
      Object.entries(creditsUsed).forEach(([channel, amount]) => {
        if ((amount as number) > 0) {
          CreditTransaction.create({
            userId,
            organizationId,
            campaignId,
            transactionType: 'debit',
            channel: channel as 'sms' | 'email' | 'whatsapp',
            amount: amount as number,
              description: `Campaign credits used`,
              balanceAfter: (userCredits as any)[`${channel}Credits`] - (userCredits as any)[`${channel}Used`] - (amount as number)
            });
          }
        });
      }
    } catch (error) {
      console.error('Error deducting credits:', error);
      throw new Error('Failed to deduct credits');
    }
  }

  // Refund credits to user account
  private async refundCredits(userId: string, organizationId: string, creditsUsed: any, campaignId: string): Promise<void> {
    try {
      const userCredits = await UserCredits.findOne({
        where: { userId, organizationId }
      });

      if (!userCredits) {
        return;
      }

      // Update used credits (subtract)
      await userCredits.update({
        smsUsed: Math.max(0, (userCredits.smsUsed || 0) - creditsUsed.sms),
        emailUsed: Math.max(0, (userCredits.emailUsed || 0) - creditsUsed.email),
        whatsappUsed: Math.max(0, (userCredits.whatsappUsed || 0) - creditsUsed.whatsapp)
      });

      // Record refund transaction
      Object.entries(creditsUsed).forEach(([channel, amount]) => {
        if ((amount as number) > 0) {
          CreditTransaction.create({
            userId,
            organizationId,
            campaignId,
            transactionType: 'refund',
            channel: channel as 'sms' | 'email' | 'whatsapp',
            amount: amount as number,
            description: `Campaign cancellation refund`,
            balanceAfter: (userCredits as any)[`${channel}Credits`] - (userCredits as any)[`${channel}Used`] + (amount as number)
          });
        }
      });
    } catch (error) {
      console.error('Error refunding credits:', error);
      throw new Error('Failed to refund credits');
    }
  }
}

export default new CampaignService();
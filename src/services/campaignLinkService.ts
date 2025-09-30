import { Op } from 'sequelize';
import { CampaignLinkAttributes, CampaignLinkCreationAttributes } from '../models/CampaignLink';

// Get models from global scope
const CampaignLink = (global as any).CampaignLink;
import { Campaign } from '../models/Campaign';
import crypto from 'crypto';

export interface LinkGenerationOptions {
  campaignId: string;
  linkType?: 'biz365' | 'custom';
  customUrl?: string;
  expirationDate?: Date;
  maxClicks?: number;
  trackingEnabled?: boolean;
}

export interface QRCodeOptions {
  size?: number;
  format?: 'png' | 'svg' | 'pdf';
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  margin?: number;
  color?: {
    dark: string;
    light: string;
  };
}

export interface LinkAnalytics {
  totalClicks: number;
  uniqueClicks: number;
  lastClickedAt: Date | null;
  clickHistory: Array<{
    timestamp: Date;
    userAgent: string;
    ipAddress: string;
    referrer?: string;
  }>;
  geographicData: Array<{
    country: string;
    city: string;
    clicks: number;
  }>;
  deviceData: Array<{
    device: string;
    clicks: number;
  }>;
}

export class CampaignLinkService {
  
  private readonly BASE_URL = process.env.CAMPAIGN_BASE_URL || 'https://biz365.ai';
  private readonly QR_CODE_API_URL = 'https://api.qrserver.com/v1/create-qr-code';
  
  
  // =====================================================
  // LINK GENERATION
  // =====================================================

  // Generate unique campaign link
  async generateCampaignLink(options: LinkGenerationOptions): Promise<CampaignLinkAttributes> {
    try {
      const { campaignId, linkType = 'biz365', customUrl } = options;

      // Verify campaign exists
      const campaign = await Campaign.findByPk(campaignId);
      if (!campaign) {
        throw new Error('Campaign not found');
      }

      // Check if link already exists
      const existingLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      if (existingLink) {
        return existingLink.toJSON();
      }

      // Generate unique link code
      const linkCode = await this.generateUniqueLinkCode();
      
      // Create full URL
      const fullUrl = linkType === 'custom' && customUrl 
        ? customUrl 
        : `${this.BASE_URL}/${linkCode}`;

      // Create campaign link record
      const campaignLink = await CampaignLink.create({
        campaignId,
        linkCode,
        fullUrl,
        linkType
      });

      // Update campaign with the link
      await (campaign as any).update({ campaignLink: fullUrl });

      return campaignLink.toJSON();
    } catch (error) {
      console.error('Error generating campaign link:', error);
      throw new Error('Failed to generate campaign link');
    }
  }

  // Generate unique link code
  private async generateUniqueLinkCode(): Promise<string> {
    let linkCode: string;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      // Generate 5-character alphanumeric code
      linkCode = crypto.randomBytes(3).toString('hex').toUpperCase();
      
      // Check if code already exists
      const existing = await CampaignLink.findOne({
        where: { linkCode }
      });
      
      if (!existing) {
        isUnique = true;
      }
      
      attempts++;
    }

    if (!isUnique) {
      throw new Error('Failed to generate unique link code');
    }

    return linkCode!;
  }

  // =====================================================
  // QR CODE GENERATION
  // =====================================================

  // Generate QR code URL
  generateQRCodeUrl(campaignLink: string, options: QRCodeOptions = {}): string {
    const {
      size = 200,
      format = 'png',
      errorCorrectionLevel = 'M',
      margin = 1,
      color = { dark: '#000000', light: '#FFFFFF' }
    } = options;

    const params = new URLSearchParams({
      size: `${size}x${size}`,
      format,
      ecc: errorCorrectionLevel,
      margin: margin.toString(),
      color: color.dark,
      bgcolor: color.light,
      data: campaignLink
    });

    return `${this.QR_CODE_API_URL}/?${params.toString()}`;
  }

  // Generate QR code for campaign
  async generateCampaignQRCode(campaignId: string, options: QRCodeOptions = {}): Promise<{ qrCodeUrl: string; downloadUrl: string }> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      if (!campaignLink) {
        throw new Error('Campaign link not found');
      }

      const qrCodeUrl = this.generateQRCodeUrl(campaignLink.fullUrl, options);
      
      // Update campaign link with QR code info
      await campaignLink.update({
        qrCodeUrl,
        qrCodeDownloadedAt: new Date()
      });

      return {
        qrCodeUrl,
        downloadUrl: qrCodeUrl // Same URL for download
      };
    } catch (error) {
      console.error('Error generating campaign QR code:', error);
      throw new Error('Failed to generate QR code');
    }
  }

  // =====================================================
  // LINK TRACKING
  // =====================================================

  // Track link click
  async trackLinkClick(linkCode: string, clickData: {
    userAgent?: string;
    ipAddress?: string;
    referrer?: string;
    timestamp?: Date;
  } = {}): Promise<CampaignLinkAttributes | null> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { linkCode },
        include: [{
          model: Campaign,
          as: 'campaign'
        }]
      });

      if (!campaignLink) {
        return null;
      }

      // Update click count
      await campaignLink.update({
        clickCount: campaignLink.clickCount + 1,
        lastClickedAt: clickData.timestamp || new Date()
      });

      // Log detailed click data (would typically be stored in a separate clicks table)
      await this.logClickData(campaignLink.id, clickData);

      // Update campaign performance
      await this.updateCampaignPerformance(campaignLink.campaignId, 'click');

      return campaignLink.toJSON();
    } catch (error) {
      console.error('Error tracking link click:', error);
      throw new Error('Failed to track link click');
    }
  }

  // Log detailed click data
  private async logClickData(campaignLinkId: string, clickData: any): Promise<void> {
    try {
      // This would typically store in a separate clicks table
      // For now, we'll just log it
      console.log(`Click tracked for campaign link ${campaignLinkId}:`, clickData);
    } catch (error) {
      console.error('Error logging click data:', error);
      // Don't throw error for logging failures
    }
  }

  // Update campaign performance
  private async updateCampaignPerformance(campaignId: string, eventType: 'click' | 'conversion'): Promise<void> {
    try {
      const campaign = await Campaign.findByPk(campaignId);
      if (!campaign) {
        return;
      }

      const performance = campaign.performance || { reach: 0, clicks: 0, conversions: 0, revenue: 0 };
      
      if (eventType === 'click') {
        performance.clicks = (performance.clicks || 0) + 1;
      } else if (eventType === 'conversion') {
        performance.conversions = (performance.conversions || 0) + 1;
      }

      // Recalculate CTR
      if (performance.reach > 0) {
        (performance as any).ctr = (performance.clicks / performance.reach) * 100;
      }

      await (campaign as any).update({ performance });
    } catch (error) {
      console.error('Error updating campaign performance:', error);
      // Don't throw error for performance update failures
    }
  }

  // =====================================================
  // LINK ANALYTICS
  // =====================================================

  // Get link analytics
  async getLinkAnalytics(campaignId: string): Promise<LinkAnalytics> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      if (!campaignLink) {
        throw new Error('Campaign link not found');
      }

      // This would typically query detailed click data
      // For now, return basic analytics
      const analytics: LinkAnalytics = {
        totalClicks: campaignLink.clickCount,
        uniqueClicks: Math.floor(campaignLink.clickCount * 0.8), // Assume 80% unique
        lastClickedAt: campaignLink.lastClickedAt,
        clickHistory: [], // Would be populated from clicks table
        geographicData: [], // Would be populated from IP geolocation
        deviceData: [] // Would be populated from user agent parsing
      };

      return analytics;
    } catch (error) {
      console.error('Error getting link analytics:', error);
      throw new Error('Failed to get link analytics');
    }
  }

  // =====================================================
  // LINK MANAGEMENT
  // =====================================================

  // Get campaign link by ID
  async getCampaignLink(campaignId: string): Promise<CampaignLinkAttributes | null> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      return campaignLink ? campaignLink.toJSON() : null;
    } catch (error) {
      console.error('Error getting campaign link:', error);
      throw new Error('Failed to get campaign link');
    }
  }

  // Update campaign link
  async updateCampaignLink(campaignId: string, updateData: Partial<CampaignLinkAttributes>): Promise<CampaignLinkAttributes | null> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      if (!campaignLink) {
        return null;
      }

      await campaignLink.update(updateData);
      return campaignLink.toJSON();
    } catch (error) {
      console.error('Error updating campaign link:', error);
      throw new Error('Failed to update campaign link');
    }
  }

  // Delete campaign link
  async deleteCampaignLink(campaignId: string): Promise<boolean> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { campaignId }
      });

      if (!campaignLink) {
        return false;
      }

      await campaignLink.destroy();
      return true;
    } catch (error) {
      console.error('Error deleting campaign link:', error);
      throw new Error('Failed to delete campaign link');
    }
  }

  // =====================================================
  // BULK OPERATIONS
  // =====================================================

  // Generate links for multiple campaigns
  async generateBulkCampaignLinks(campaignIds: string[]): Promise<CampaignLinkAttributes[]> {
    try {
      const results = await Promise.all(
        campaignIds.map(campaignId => 
          this.generateCampaignLink({ campaignId })
        )
      );

      return results;
    } catch (error) {
      console.error('Error generating bulk campaign links:', error);
      throw new Error('Failed to generate bulk campaign links');
    }
  }

  // Get links for organization
  async getOrganizationCampaignLinks(organizationId: string, limit: number = 50, offset: number = 0): Promise<{ links: CampaignLinkAttributes[]; total: number }> {
    try {
      const { count, rows } = await CampaignLink.findAndCountAll({
        include: [{
          model: Campaign,
          as: 'campaign',
          where: { organizationId }
        }],
        limit,
        offset,
        order: [['createdAt', 'DESC']]
      });

      return {
        links: rows.map((link: any) => link as any),
        total: count
      };
    } catch (error) {
      console.error('Error getting organization campaign links:', error);
      throw new Error('Failed to get organization campaign links');
    }
  }

  // =====================================================
  // LINK VALIDATION
  // =====================================================

  // Validate and redirect link
  async validateAndRedirect(linkCode: string, requestData: any): Promise<{ redirectUrl: string; campaignId: string } | null> {
    try {
      const campaignLink = await CampaignLink.findOne({
        where: { linkCode },
        include: [{
          model: Campaign,
          as: 'campaign'
        }]
      });

      if (!campaignLink) {
        return null;
      }

      // Check if campaign is active
      if (campaignLink.campaign?.status !== 'PUBLISHED' && campaignLink.campaign?.status !== 'LIVE') {
        return null;
      }

      // Track the click
      await this.trackLinkClick(linkCode, {
        userAgent: requestData.userAgent,
        ipAddress: requestData.ipAddress,
        referrer: requestData.referrer,
        timestamp: new Date()
      });

      // Return redirect URL (would typically be campaign landing page)
      const redirectUrl = process.env.CAMPAIGN_LANDING_URL || 'https://app.biz365.ai/campaign';
      
      return {
        redirectUrl: `${redirectUrl}/${campaignLink.campaignId}`,
        campaignId: campaignLink.campaignId
      };
    } catch (error) {
      console.error('Error validating and redirecting link:', error);
      throw new Error('Failed to validate link');
    }
  }
}

export default new CampaignLinkService();

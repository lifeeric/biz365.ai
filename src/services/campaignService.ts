import Campaign, { CampaignStatus, RewardType, RedemptionType } from '../models/Campaign';
import { generateShortUrl } from '../utils/urlShortener';
import { sendSMS } from '../services/smsService';
import emailService from '../services/emailService';
import { sendWhatsApp } from '../services/whatsappService';

export interface CreateCampaignData {
  organizationId: string;
  name: string;
  description?: string;
  channels: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
  };
  reward: {
    type: RewardType;
    value_percent?: number;
    value_amount?: number;
    item_label?: string;
    applies_to?: 'ENTIRE_PURCHASE' | 'SPECIFIC_PURCHASE';
    max_redeem_amount?: number;
    min_purchase_amount?: number;
    currency?: string;
  };
  titles: {
    headline: string;
    subheadline: string;
  };
  terms: {
    expiry_date: string; // MM/DD/YYYY
    redemption_per_customer: RedemptionType;
    clauses: string[];
    custom_text?: string;
    contact_number?: string;
  };
  creative: {
    theme_color: string;
    text_color: string;
    logo_url?: string;
    banner: {
      source: 'upload' | 'unsplash';
      query?: string;
      selected_url: string;
    };
  };
  messaging: {
    sms?: {
      copy: string;
      link: {
        mode: 'reelo' | 'custom';
        url: string;
      };
    };
    email?: {
      subject: string;
      preheader: string;
    };
    whatsapp?: {
      copy: string;
      link: {
        mode: 'reelo' | 'custom';
        url: string;
      };
    };
  };
  status?: CampaignStatus;
  isTemplate?: boolean;
  templateCategory?: string;
  scheduledAt?: Date;
}

export interface UpdateCampaignData {
  name?: string;
  description?: string;
  channels?: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
  };
  reward?: {
    type: RewardType;
    value_percent?: number;
    value_amount?: number;
    item_label?: string;
    applies_to?: 'ENTIRE_PURCHASE' | 'SPECIFIC_PURCHASE';
    max_redeem_amount?: number;
    min_purchase_amount?: number;
    currency?: string;
  };
  titles?: {
    headline: string;
    subheadline: string;
  };
  terms?: {
    expiry_date?: string;
    expiry_date_iso?: string;
    redemption_per_customer?: RedemptionType;
    clauses?: string[];
    custom_text?: string;
    contact_number?: string;
  };
  creative?: {
    theme_color: string;
    text_color: string;
    logo_url?: string;
    banner: {
      source: 'upload' | 'unsplash';
      query?: string;
      selected_url: string;
    };
  };
  messaging?: {
    sms?: {
      copy: string;
      link: {
        mode: 'reelo' | 'custom';
        url: string;
      };
    };
    email?: {
      subject: string;
      preheader: string;
    };
    whatsapp?: {
      copy: string;
      link: {
        mode: 'reelo' | 'custom';
        url: string;
      };
    };
  };
  status?: CampaignStatus;
  isTemplate?: boolean;
  templateCategory?: string;
  performance?: {
    reach: number;
    clicks: number;
    conversions: number;
    revenue: number;
  };
  scheduledAt?: Date;
}

export interface CampaignFilters {
  organizationId: string;
  status?: CampaignStatus;
  isTemplate?: boolean;
  templateCategory?: string;
  rewardType?: RewardType;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CampaignPerformance {
  totalCampaigns: number;
  liveCampaigns: number;
  draftCampaigns: number;
  scheduledCampaigns: number;
  completedCampaigns: number;
  totalReach: number;
  totalClicks: number;
  totalConversions: number;
  totalRevenue: number;
  averageCTR: number;
}

export class CampaignService {
  /**
   * Create a new campaign
   */
  static async createCampaign(data: CreateCampaignData): Promise<Campaign> {
    // Convert MM/DD/YYYY to ISO date
    const expiryDate = this.convertDateFormat(data.terms.expiry_date);
    
    // Generate campaign URLs if needed
    const messaging = await this.generateCampaignUrls(data.messaging, data.organizationId);
    
    // Validate campaign data
    await this.validateCampaignData(data);
    
    const campaignData: any = {
      ...data,
      terms: {
        ...data.terms,
        expiry_date_iso: expiryDate,
      },
      messaging,
      status: data.status || CampaignStatus.DRAFT,
      isTemplate: data.isTemplate || false,
    };
    
    const campaign = await Campaign.create(campaignData);
    
    return campaign;
  }

  /**
   * Update an existing campaign
   */
  static async updateCampaign(id: string, organizationId: string, data: UpdateCampaignData): Promise<Campaign> {
    const campaign = await Campaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (!Campaign.canBeEdited(campaign)) {
      throw new Error('Campaign cannot be edited in current status');
    }

    // Convert date if provided
    if (data.terms?.expiry_date) {
      const updatedData = {
        ...data,
        terms: {
          ...data.terms,
          expiry_date_iso: this.convertDateFormat(data.terms.expiry_date),
        }
      };
      data = updatedData as UpdateCampaignData;
    }

    // Generate URLs if messaging is updated
    if (data.messaging) {
      data.messaging = await this.generateCampaignUrls(data.messaging, organizationId);
    }

    const updatedCampaign = await Campaign.update(data as any, { id, organizationId });
    if (!updatedCampaign) {
      throw new Error('Campaign not found');
    }
    return updatedCampaign;
  }

  /**
   * Get campaigns with filters
   */
  static async getCampaigns(filters: CampaignFilters): Promise<{ campaigns: Campaign[]; total: number }> {
    const where: any = {
      organizationId: filters.organizationId,
    };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.isTemplate !== undefined) {
      where.isTemplate = filters.isTemplate;
    }

    if (filters.templateCategory) {
      where.templateCategory = filters.templateCategory;
    }

    if (filters.rewardType) {
      where.rewardType = filters.rewardType;
    }

    if (filters.search) {
      // For PostgreSQL, we'll handle search in the query
      where.search = filters.search;
    }

    const { count, rows } = await Campaign.findAndCountAll(where, {
      limit: filters.limit || 50,
      offset: filters.offset || 0,
      order: 'created_at DESC',
    });

    return {
      campaigns: rows,
      total: count,
    };
  }

  /**
   * Get campaign by ID
   */
  static async getCampaignById(id: string, organizationId: string): Promise<Campaign | null> {
    return await Campaign.findOne({ id, organizationId });
  }

  /**
   * Delete campaign
   */
  static async deleteCampaign(id: string, organizationId: string): Promise<boolean> {
    const campaign = await Campaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (!Campaign.canBeDeleted(campaign)) {
      throw new Error('Campaign cannot be deleted in current status');
    }

    const deleted = await Campaign.destroy({ id, organizationId });
    return deleted;
  }

  /**
   * Get campaign templates
   */
  static async getCampaignTemplates(category?: string): Promise<Campaign[]> {
    const where: any = {
      isTemplate: true,
    };

    if (category) {
      where.templateCategory = category;
    }

    return await Campaign.findAll(where, {
      order: 'name ASC',
    });
  }

  /**
   * Create campaign from template
   */
  static async createFromTemplate(templateId: string, organizationId: string, customizations?: Partial<CreateCampaignData>): Promise<Campaign> {
    const template = await Campaign.findOne({ id: templateId, isTemplate: true });

    if (!template) {
      throw new Error('Template not found');
    }

    // Convert template to campaign data
    const campaignData: CreateCampaignData = {
      organizationId,
      name: template.name,
      description: template.description,
      channels: template.channels,
      reward: template.reward,
      titles: template.titles,
      terms: {
        ...template.terms,
        expiry_date: this.convertISOToDisplay(template.terms.expiry_date_iso),
      },
      creative: template.creative,
      messaging: template.messaging,
      ...customizations,
    };

    return await this.createCampaign(campaignData);
  }

  /**
   * Update campaign performance
   */
  static async updateCampaignPerformance(id: string, organizationId: string, performance: {
    reach?: number;
    clicks?: number;
    conversions?: number;
    revenue?: number;
  }): Promise<Campaign> {
    const campaign = await Campaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    const currentPerformance = campaign.performance || {
      reach: 0,
      clicks: 0,
      conversions: 0,
      revenue: 0,
    };

    const updatedPerformance = {
      ...currentPerformance,
      ...performance,
    };

    const updatedCampaign = await Campaign.update(
      { performance: updatedPerformance },
      { id, organizationId }
    );
    
    if (!updatedCampaign) {
      throw new Error('Campaign not found');
    }
    
    return updatedCampaign;
  }

  /**
   * Get campaign performance summary
   */
  static async getCampaignPerformance(organizationId: string): Promise<CampaignPerformance> {
    const campaigns = await Campaign.findAll({ organizationId });

    const totalCampaigns = campaigns.length;
    const liveCampaigns = campaigns.filter(c => c.status === CampaignStatus.LIVE).length;
    const draftCampaigns = campaigns.filter(c => c.status === CampaignStatus.DRAFT).length;
    const scheduledCampaigns = campaigns.filter(c => c.status === CampaignStatus.SCHEDULED).length;
    const completedCampaigns = campaigns.filter(c => c.status === CampaignStatus.COMPLETED).length;

    const totalReach = campaigns.reduce((sum, c) => sum + (c.performance?.reach || 0), 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + (c.performance?.clicks || 0), 0);
    const totalConversions = campaigns.reduce((sum, c) => sum + (c.performance?.conversions || 0), 0);
    const totalRevenue = campaigns.reduce((sum, c) => sum + (c.performance?.revenue || 0), 0);
    const averageCTR = totalReach > 0 ? (totalClicks / totalReach) * 100 : 0;

    return {
      totalCampaigns,
      liveCampaigns,
      draftCampaigns,
      scheduledCampaigns,
      completedCampaigns,
      totalReach,
      totalClicks,
      totalConversions,
      totalRevenue,
      averageCTR,
    };
  }

  /**
   * Send campaign to channels
   */
  static async sendCampaign(id: string, organizationId: string, recipients: {
    sms?: string[];
    email?: string[];
    whatsapp?: string[];
  }): Promise<{ sent: number; failed: number }> {
    const campaign = await Campaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (campaign.status !== CampaignStatus.LIVE) {
      throw new Error('Campaign must be live to send');
    }

    let sent = 0;
    let failed = 0;

    // Send SMS
    if (campaign.channels.sms && recipients.sms && campaign.messaging.sms) {
      for (const phone of recipients.sms) {
        try {
          await sendSMS(phone, campaign.messaging.sms.copy);
          sent++;
        } catch (error) {
          console.error('SMS send failed:', error);
          failed++;
        }
      }
    }

    // Send Email
    if (campaign.channels.email && recipients.email && campaign.messaging.email) {
      for (const email of recipients.email) {
        try {
          await emailService.sendEmail({
            to: email,
            subject: campaign.messaging.email.subject,
            html: campaign.messaging.email.preheader
          });
          sent++;
        } catch (error) {
          console.error('Email send failed:', error);
          failed++;
        }
      }
    }

    // Send WhatsApp
    if (campaign.channels.whatsapp && recipients.whatsapp && campaign.messaging.whatsapp) {
      for (const phone of recipients.whatsapp) {
        try {
          await sendWhatsApp(phone, campaign.messaging.whatsapp.copy);
          sent++;
        } catch (error) {
          console.error('WhatsApp send failed:', error);
          failed++;
        }
      }
    }

    return { sent, failed };
  }

  /**
   * Convert MM/DD/YYYY to ISO date
   */
  private static convertDateFormat(dateString: string): string {
    const [month, day, year] = dateString.split('/');
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toISOString();
  }

  /**
   * Convert ISO date to MM/DD/YYYY
   */
  private static convertISOToDisplay(isoDate: string): string {
    const date = new Date(isoDate);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  /**
   * Generate campaign URLs
   */
  private static async generateCampaignUrls(messaging: any, organizationId: string): Promise<any> {
    const updatedMessaging = { ...messaging };

    // Generate SMS URL
    if (updatedMessaging.sms?.link?.mode === 'reelo') {
      updatedMessaging.sms.link.url = await generateShortUrl(organizationId);
    }

    // Generate WhatsApp URL
    if (updatedMessaging.whatsapp?.link?.mode === 'reelo') {
      updatedMessaging.whatsapp.link.url = await generateShortUrl(organizationId);
    }

    return updatedMessaging;
  }

  /**
   * Validate campaign data
   */
  private static async validateCampaignData(data: CreateCampaignData): Promise<void> {
    // Validate reward configuration
    if (data.reward.type === RewardType.PERCENT_OFF) {
      if (!data.reward.value_percent || data.reward.value_percent < 1 || data.reward.value_percent > 100) {
        throw new Error('Invalid percentage value. Must be between 1 and 100.');
      }
    }

    if (data.reward.type === RewardType.AMOUNT_OFF) {
      if (!data.reward.value_amount || data.reward.value_amount <= 0) {
        throw new Error('Invalid amount value. Must be greater than 0.');
      }
      if (data.reward.min_purchase_amount && data.reward.min_purchase_amount < data.reward.value_amount) {
        throw new Error('Minimum purchase amount must be greater than or equal to discount amount.');
      }
    }

    if (data.reward.type === RewardType.FREE_ITEM) {
      if (!data.reward.item_label || data.reward.item_label.trim() === '') {
        throw new Error('Free item label is required.');
      }
    }

    // Validate expiry date
    const expiryDate = new Date(this.convertDateFormat(data.terms.expiry_date));
    if (expiryDate < new Date()) {
      throw new Error('Expiry date must be in the future.');
    }

    // Validate messaging
    if (data.channels.sms && (!data.messaging.sms || !data.messaging.sms.copy.trim())) {
      throw new Error('SMS copy is required when SMS channel is enabled.');
    }

    if (data.channels.email && (!data.messaging.email || !data.messaging.email.subject.trim())) {
      throw new Error('Email subject is required when email channel is enabled.');
    }

    if (data.channels.whatsapp && (!data.messaging.whatsapp || !data.messaging.whatsapp.copy.trim())) {
      throw new Error('WhatsApp copy is required when WhatsApp channel is enabled.');
    }

    // Validate SMS length
    if (data.messaging.sms && data.messaging.sms.copy.length > 1600) {
      throw new Error('SMS copy is too long. Maximum 1600 characters allowed.');
    }
  }
}

export default CampaignService;

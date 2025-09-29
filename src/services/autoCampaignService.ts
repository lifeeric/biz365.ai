import AutoCampaign, { 
  AutoCampaignAttributes, 
  AutoCampaignCreationAttributes, 
  AutoCampaignTrigger, 
  AutoCampaignStatus, 
  AutoCampaignCategory 
} from '../models/AutoCampaign';
import { sendSMS } from './smsService';
import emailService from './emailService';
import { sendWhatsApp } from './whatsappService';

export interface CreateAutoCampaignData {
  organizationId: string;
  name: string;
  description?: string;
  category: AutoCampaignCategory;
  templateId: string;
  templateName: string;
  trigger: AutoCampaignTrigger;
  conditions: any;
  audience: any;
  messageContent: any;
  schedule: any;
  channels: string[];
  status?: AutoCampaignStatus;
  isTemplate?: boolean;
}

export interface UpdateAutoCampaignData extends Partial<CreateAutoCampaignData> {
  status?: AutoCampaignStatus;
  performanceMetrics?: any;
}

export interface AutoCampaignFilters {
  organizationId: string;
  status?: AutoCampaignStatus;
  category?: AutoCampaignCategory;
  trigger?: AutoCampaignTrigger;
  isTemplate?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface AutoCampaignPerformance {
  totalCampaigns: number;
  activeCampaigns: number;
  inactiveCampaigns: number;
  draftCampaigns: number;
  totalSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalClicked: number;
  totalConverted: number;
  totalRevenue: number;
  averageDeliveryRate: number;
  averageOpenRate: number;
  averageClickRate: number;
  averageConversionRate: number;
}

export interface AutoCampaignTemplate {
  id: string;
  name: string;
  description: string;
  category: AutoCampaignCategory;
  trigger: AutoCampaignTrigger;
  reward: string;
  condition: string;
  channels: string[];
  estimatedReach: string;
  messageContent: {
    sms?: {
      message: string;
    };
    email?: {
      subject: string;
      htmlContent: string;
    };
    whatsapp?: {
      message: string;
    };
  };
  conditions: any;
  audience: any;
  schedule: any;
}

export class AutoCampaignService {
  /**
   * Create a new auto campaign
   */
  static async createAutoCampaign(data: CreateAutoCampaignData): Promise<AutoCampaignAttributes> {
    // Validate campaign data
    await this.validateAutoCampaignData(data);
    
    // Process message content for personalization
    const processedMessageContent = await this.processMessageContent(data.messageContent, data.conditions);
    
    const campaignData: AutoCampaignCreationAttributes = {
      ...data,
      messageContent: processedMessageContent,
      status: data.status || AutoCampaignStatus.DRAFT,
      isTemplate: data.isTemplate || false,
    };
    
    const campaign = await AutoCampaign.create(campaignData);
    return campaign;
  }

  /**
   * Update an existing auto campaign
   */
  static async updateAutoCampaign(id: string, organizationId: string, data: UpdateAutoCampaignData): Promise<AutoCampaignAttributes> {
    const campaign = await AutoCampaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    if (!AutoCampaign.canBeEdited(campaign)) {
      throw new Error('Auto campaign cannot be edited in current status');
    }

    // Process message content if updated
    if (data.messageContent) {
      data.messageContent = await this.processMessageContent(data.messageContent, data.conditions || campaign.conditions);
    }

    const updatedCampaign = await AutoCampaign.update(data, { id, organizationId });
    
    if (!updatedCampaign) {
      throw new Error('Auto campaign not found');
    }
    
    return updatedCampaign;
  }

  /**
   * Get auto campaigns with filters
   */
  static async getAutoCampaigns(filters: AutoCampaignFilters): Promise<{ campaigns: AutoCampaignAttributes[]; total: number }> {
    const { count, rows } = await AutoCampaign.findAndCountAll(filters, {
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
   * Get auto campaign by ID
   */
  static async getAutoCampaignById(id: string, organizationId: string): Promise<AutoCampaignAttributes | null> {
    return await AutoCampaign.findOne({ id, organizationId });
  }

  /**
   * Delete auto campaign
   */
  static async deleteAutoCampaign(id: string, organizationId: string): Promise<boolean> {
    const campaign = await AutoCampaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    if (!AutoCampaign.canBeDeleted(campaign)) {
      throw new Error('Auto campaign cannot be deleted in current status');
    }

    const deleted = await AutoCampaign.destroy({ id, organizationId });
    return deleted;
  }

  /**
   * Activate auto campaign
   */
  static async activateAutoCampaign(id: string, organizationId: string): Promise<AutoCampaignAttributes> {
    const campaign = await AutoCampaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    if (!AutoCampaign.canBeActivated(campaign)) {
      throw new Error('Auto campaign cannot be activated in current status');
    }

    // Validate campaign configuration before activation
    await this.validateCampaignForActivation(campaign);

    const updatedCampaign = await AutoCampaign.update(
      { status: AutoCampaignStatus.ACTIVE },
      { id, organizationId }
    );
    
    if (!updatedCampaign) {
      throw new Error('Auto campaign not found');
    }
    
    return updatedCampaign;
  }

  /**
   * Deactivate auto campaign
   */
  static async deactivateAutoCampaign(id: string, organizationId: string): Promise<AutoCampaignAttributes> {
    const campaign = await AutoCampaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    if (!AutoCampaign.canBeDeactivated(campaign)) {
      throw new Error('Auto campaign cannot be deactivated in current status');
    }

    const updatedCampaign = await AutoCampaign.update(
      { status: AutoCampaignStatus.INACTIVE },
      { id, organizationId }
    );
    
    if (!updatedCampaign) {
      throw new Error('Auto campaign not found');
    }
    
    return updatedCampaign;
  }

  /**
   * Get auto campaign templates
   */
  static async getAutoCampaignTemplates(category?: AutoCampaignCategory): Promise<AutoCampaignTemplate[]> {
    const where: any = { isTemplate: true };
    
    if (category) {
      where.category = category;
    }

    const templates = await AutoCampaign.findAll(where, {
      order: 'name ASC',
    });

    return templates.map(template => ({
      id: template.id,
      name: template.templateName,
      description: template.description || '',
      category: template.category,
      trigger: template.trigger,
      reward: this.extractRewardFromConditions(template.conditions),
      condition: this.getTriggerCondition(template.trigger),
      channels: template.channels,
      estimatedReach: this.getEstimatedReach(template.trigger),
      messageContent: template.messageContent,
      conditions: template.conditions,
      audience: template.audience,
      schedule: template.schedule,
    }));
  }

  /**
   * Create auto campaign from template
   */
  static async createFromTemplate(templateId: string, organizationId: string, customizations?: Partial<CreateAutoCampaignData>): Promise<AutoCampaignAttributes> {
    const template = await AutoCampaign.findOne({ id: templateId, isTemplate: true });

    if (!template) {
      throw new Error('Template not found');
    }

    // Convert template to campaign data
    const campaignData: CreateAutoCampaignData = {
      organizationId,
      name: template.templateName,
      description: template.description,
      category: template.category,
      templateId: template.id,
      templateName: template.templateName,
      trigger: template.trigger,
      conditions: template.conditions,
      audience: template.audience,
      messageContent: template.messageContent,
      schedule: template.schedule,
      channels: template.channels,
      ...customizations,
    };

    return await this.createAutoCampaign(campaignData);
  }

  /**
   * Update auto campaign performance metrics
   */
  static async updatePerformanceMetrics(id: string, organizationId: string, metrics: {
    sent?: number;
    delivered?: number;
    opened?: number;
    clicked?: number;
    converted?: number;
    revenue?: number;
  }): Promise<AutoCampaignAttributes> {
    const campaign = await AutoCampaign.findOne({ id, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    const currentMetrics = campaign.performanceMetrics;
    const updatedMetrics = {
      ...currentMetrics,
      ...metrics,
    };

    const updatedCampaign = await AutoCampaign.update(
      { performanceMetrics: updatedMetrics },
      { id, organizationId }
    );
    
    if (!updatedCampaign) {
      throw new Error('Auto campaign not found');
    }
    
    return updatedCampaign;
  }

  /**
   * Get auto campaign performance summary
   */
  static async getAutoCampaignPerformance(organizationId: string): Promise<AutoCampaignPerformance> {
    const campaigns = await AutoCampaign.findAll({ organizationId });

    const totalCampaigns = campaigns.length;
    const activeCampaigns = campaigns.filter(c => c.status === AutoCampaignStatus.ACTIVE).length;
    const inactiveCampaigns = campaigns.filter(c => c.status === AutoCampaignStatus.INACTIVE).length;
    const draftCampaigns = campaigns.filter(c => c.status === AutoCampaignStatus.DRAFT).length;

    const totalSent = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.sent || 0), 0);
    const totalDelivered = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.delivered || 0), 0);
    const totalOpened = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.opened || 0), 0);
    const totalClicked = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.clicked || 0), 0);
    const totalConverted = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.converted || 0), 0);
    const totalRevenue = campaigns.reduce((sum, c) => sum + (c.performanceMetrics?.revenue || 0), 0);

    const averageDeliveryRate = totalSent > 0 ? (totalDelivered / totalSent) * 100 : 0;
    const averageOpenRate = totalDelivered > 0 ? (totalOpened / totalDelivered) * 100 : 0;
    const averageClickRate = totalOpened > 0 ? (totalClicked / totalOpened) * 100 : 0;
    const averageConversionRate = totalClicked > 0 ? (totalConverted / totalClicked) * 100 : 0;

    return {
      totalCampaigns,
      activeCampaigns,
      inactiveCampaigns,
      draftCampaigns,
      totalSent,
      totalDelivered,
      totalOpened,
      totalClicked,
      totalConverted,
      totalRevenue,
      averageDeliveryRate,
      averageOpenRate,
      averageClickRate,
      averageConversionRate,
    };
  }

  /**
   * Execute auto campaign for a specific trigger
   */
  static async executeAutoCampaign(campaignId: string, organizationId: string, customerData: any): Promise<{ sent: number; failed: number }> {
    const campaign = await AutoCampaign.findOne({ id: campaignId, organizationId });

    if (!campaign) {
      throw new Error('Auto campaign not found');
    }

    if (campaign.status !== AutoCampaignStatus.ACTIVE) {
      throw new Error('Auto campaign is not active');
    }

    let sent = 0;
    let failed = 0;

    // Personalize message content
    const personalizedContent = await this.personalizeMessageContent(campaign.messageContent, customerData);

    // Send messages through enabled channels
    if (campaign.channels.includes('sms') && personalizedContent.sms) {
      try {
        await sendSMS(customerData.phone, personalizedContent.sms.message);
        sent++;
      } catch (error) {
        console.error('SMS send failed:', error);
        failed++;
      }
    }

    if (campaign.channels.includes('email') && personalizedContent.email) {
      try {
        await emailService.sendEmail({
          to: customerData.email,
          subject: personalizedContent.email.subject,
          html: personalizedContent.email.htmlContent
        });
        sent++;
      } catch (error) {
        console.error('Email send failed:', error);
        failed++;
      }
    }

    if (campaign.channels.includes('whatsapp') && personalizedContent.whatsapp) {
      try {
        await sendWhatsApp(customerData.phone, personalizedContent.whatsapp.message);
        sent++;
      } catch (error) {
        console.error('WhatsApp send failed:', error);
        failed++;
      }
    }

    // Update performance metrics
    if (sent > 0) {
      await this.updatePerformanceMetrics(campaignId, organizationId, {
        sent: (campaign.performanceMetrics?.sent || 0) + sent,
        delivered: (campaign.performanceMetrics?.delivered || 0) + sent,
      });
    }

    return { sent, failed };
  }

  /**
   * Validate auto campaign data
   */
  private static async validateAutoCampaignData(data: CreateAutoCampaignData): Promise<void> {
    // Validate required fields
    if (!data.name?.trim()) {
      throw new Error('Campaign name is required');
    }

    if (!data.trigger) {
      throw new Error('Trigger is required');
    }

    if (!data.channels || data.channels.length === 0) {
      throw new Error('At least one channel must be selected');
    }

    // Validate message content for selected channels
    if (data.channels.includes('sms') && (!data.messageContent?.sms?.message?.trim())) {
      throw new Error('SMS message content is required when SMS channel is enabled');
    }

    if (data.channels.includes('email') && (!data.messageContent?.email?.subject?.trim())) {
      throw new Error('Email subject is required when email channel is enabled');
    }

    if (data.channels.includes('whatsapp') && (!data.messageContent?.whatsapp?.message?.trim())) {
      throw new Error('WhatsApp message content is required when WhatsApp channel is enabled');
    }

    // Validate trigger-specific conditions
    await this.validateTriggerConditions(data.trigger, data.conditions);
  }

  /**
   * Validate trigger conditions
   */
  private static async validateTriggerConditions(trigger: AutoCampaignTrigger, conditions: any): Promise<void> {
    switch (trigger) {
      case AutoCampaignTrigger.INACTIVE_CUSTOMER:
        if (!conditions?.inactiveCustomer?.inactiveDays || conditions.inactiveCustomer.inactiveDays < 1) {
          throw new Error('Inactive days must be at least 1');
        }
        break;
      
      case AutoCampaignTrigger.CHURNED_CUSTOMER:
        if (!conditions?.churnedCustomer?.churnDays || conditions.churnedCustomer.churnDays < 1) {
          throw new Error('Churn days must be at least 1');
        }
        break;
      
      case AutoCampaignTrigger.LOYALTY_MILESTONE:
        if (!conditions?.loyaltyMilestone?.milestoneValue || conditions.loyaltyMilestone.milestoneValue < 1) {
          throw new Error('Milestone value must be at least 1');
        }
        break;
    }
  }

  /**
   * Validate campaign for activation
   */
  private static async validateCampaignForActivation(campaign: AutoCampaignAttributes): Promise<void> {
    // Check if campaign has valid configuration
    if (!campaign.schedule?.enabled && campaign.trigger !== AutoCampaignTrigger.FIRST_TIME_PURCHASE) {
      throw new Error('Campaign must have scheduling enabled for activation');
    }

    // Check if message content is valid for all enabled channels
    if (campaign.channels.includes('sms') && !campaign.messageContent?.sms?.message?.trim()) {
      throw new Error('SMS message content is missing');
    }

    if (campaign.channels.includes('email') && !campaign.messageContent?.email?.subject?.trim()) {
      throw new Error('Email subject is missing');
    }

    if (campaign.channels.includes('whatsapp') && !campaign.messageContent?.whatsapp?.message?.trim()) {
      throw new Error('WhatsApp message content is missing');
    }
  }

  /**
   * Process message content for personalization
   */
  private static async processMessageContent(messageContent: any, conditions: any): Promise<any> {
    // Add personalization placeholders and process content
    const processed = { ...messageContent };

    // Add trigger-specific personalization
    if (messageContent.sms?.message) {
      processed.sms.message = this.addPersonalizationPlaceholders(messageContent.sms.message);
    }

    if (messageContent.email?.htmlContent) {
      processed.email.htmlContent = this.addPersonalizationPlaceholders(messageContent.email.htmlContent);
    }

    if (messageContent.whatsapp?.message) {
      processed.whatsapp.message = this.addPersonalizationPlaceholders(messageContent.whatsapp.message);
    }

    return processed;
  }

  /**
   * Add personalization placeholders to message content
   */
  private static addPersonalizationPlaceholders(content: string): string {
    // Add common personalization placeholders
    return content
      .replace(/\{customer_name\}/g, '{{customer_name}}')
      .replace(/\{business_name\}/g, '{{business_name}}')
      .replace(/\{discount_amount\}/g, '{{discount_amount}}')
      .replace(/\{expiry_date\}/g, '{{expiry_date}}');
  }

  /**
   * Personalize message content for specific customer
   */
  private static async personalizeMessageContent(messageContent: any, customerData: any): Promise<any> {
    const personalized = { ...messageContent };

    if (personalized.sms?.message) {
      personalized.sms.message = this.replacePersonalizationPlaceholders(personalized.sms.message, customerData);
    }

    if (personalized.email?.htmlContent) {
      personalized.email.htmlContent = this.replacePersonalizationPlaceholders(personalized.email.htmlContent, customerData);
    }

    if (personalized.whatsapp?.message) {
      personalized.whatsapp.message = this.replacePersonalizationPlaceholders(personalized.whatsapp.message, customerData);
    }

    return personalized;
  }

  /**
   * Replace personalization placeholders with actual values
   */
  private static replacePersonalizationPlaceholders(content: string, customerData: any): string {
    return content
      .replace(/\{\{customer_name\}\}/g, customerData.name || 'Valued Customer')
      .replace(/\{\{business_name\}\}/g, customerData.businessName || 'Our Business')
      .replace(/\{\{discount_amount\}\}/g, customerData.discountAmount || '20%')
      .replace(/\{\{expiry_date\}\}/g, customerData.expiryDate || '30 days');
  }

  /**
   * Extract reward from conditions
   */
  private static extractRewardFromConditions(conditions: any): string {
    if (conditions?.discount) {
      return `${conditions.discount.value}${conditions.discount.type === 'percentage' ? '%' : '$'} OFF`;
    }
    if (conditions?.freeItem) {
      return `Free ${conditions.freeItem.name}`;
    }
    return 'Special Offer';
  }

  /**
   * Get trigger condition description
   */
  private static getTriggerCondition(trigger: AutoCampaignTrigger): string {
    switch (trigger) {
      case AutoCampaignTrigger.FIRST_TIME_PURCHASE:
        return 'First-time customer';
      case AutoCampaignTrigger.BIRTHDAY:
        return 'Birthday date';
      case AutoCampaignTrigger.ANNIVERSARY:
        return 'Anniversary date';
      case AutoCampaignTrigger.INACTIVE_CUSTOMER:
        return 'Haven\'t visited in 30+ days';
      case AutoCampaignTrigger.CHURNED_CUSTOMER:
        return 'No activity for 90+ days';
      case AutoCampaignTrigger.LOYALTY_MILESTONE:
        return 'Loyalty milestone reached';
      default:
        return 'Unknown condition';
    }
  }

  /**
   * Get estimated reach for trigger
   */
  private static getEstimatedReach(trigger: AutoCampaignTrigger): string {
    switch (trigger) {
      case AutoCampaignTrigger.FIRST_TIME_PURCHASE:
        return 'New customers';
      case AutoCampaignTrigger.BIRTHDAY:
        return 'Birthday customers';
      case AutoCampaignTrigger.ANNIVERSARY:
        return 'Anniversary customers';
      case AutoCampaignTrigger.INACTIVE_CUSTOMER:
        return 'Inactive customers';
      case AutoCampaignTrigger.CHURNED_CUSTOMER:
        return 'Churned customers';
      case AutoCampaignTrigger.LOYALTY_MILESTONE:
        return 'Loyalty members';
      default:
        return 'Targeted customers';
    }
  }
}

export default AutoCampaignService;

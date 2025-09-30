import { pool } from '../db/database';

// Campaign reward types
export enum RewardType {
  PERCENT_OFF = 'PERCENT_OFF',
  AMOUNT_OFF = 'AMOUNT_OFF',
  FREE_ITEM = 'FREE_ITEM',
  NONE = 'NONE'
}

// Campaign status types
export enum CampaignStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

// Channel types
export enum ChannelType {
  SMS = 'SMS',
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL'
}

// Redemption types
export enum RedemptionType {
  ONCE = 'ONCE',
  MULTIPLE = 'MULTIPLE'
}

// Interface for campaign attributes
export interface CampaignAttributes {
  id: string;
  organizationId: string;
  userId?: string;
  name: string;
  description?: string;
  
  // Channels
  channels: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
  };
  
  // Reward configuration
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
  
  // Campaign titles
  titles: {
    headline: string;
    subheadline: string;
  };
  
  // Terms and conditions
  terms: {
    expiry_date: string; // MM/DD/YYYY format
    expiry_date_iso: string; // ISO format for database
    redemption_per_customer: RedemptionType;
    clauses: string[];
    custom_text?: string;
    contact_number?: string;
  };
  
  // Creative assets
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
  
  // Messaging
  messaging: {
    sms?: {
      copy: string;
      link: {
        mode: 'biz365' | 'custom';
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
        mode: 'biz365' | 'custom';
        url: string;
      };
    };
  };
  
  // Campaign settings
  status: CampaignStatus;
  isTemplate: boolean;
  templateCategory?: string;
  
  // Additional fields for new campaign system
  campaignId?: string;
  campaignName?: string;
  campaignTitle?: string;
  campaignDescription?: string;
  campaignLink?: string;
  smsContent?: string;
  creditsUsed?: {
    sms: number;
    email: number;
    whatsapp: number;
  };
  publishedAt?: Date;
  
  // Performance metrics
  performance?: {
    reach: number;
    clicks: number;
    conversions: number;
    revenue: number;
    ctr?: number;
  };
  
  
  // Scheduling
  scheduledAt?: Date;
  
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
  
  // Sequelize model methods
  update?(values: Partial<CampaignAttributes>): Promise<void>;
  destroy?(): Promise<void>;
  toJSON?(): CampaignAttributes;
}

// Interface for campaign query parameters
export interface CampaignQueryParams {
  organizationId?: string;
  userId?: string;
  status?: CampaignStatus;
  isTemplate?: boolean;
  templateCategory?: string;
  rewardType?: RewardType;
  channels?: string[];
  search?: string;
  limit?: number;
  offset?: number;
  order?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

// Interface for campaign creation (optional fields)
export interface CampaignCreationAttributes {
  id?: string;
  organizationId: string;
  userId?: string;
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
    expiry_date: string;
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
        mode: 'biz365' | 'custom';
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
        mode: 'biz365' | 'custom';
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

export class Campaign {
  // Instance methods for campaign objects
  public toJSON(): CampaignAttributes {
    return {
      id: this.id,
      organizationId: this.organizationId,
      name: this.name,
      description: this.description,
      channels: this.channels,
      reward: this.reward,
      titles: this.titles,
      terms: this.terms,
      creative: this.creative,
      messaging: this.messaging,
      status: this.status,
      isTemplate: this.isTemplate,
      templateCategory: this.templateCategory,
      campaignId: this.campaignId,
      campaignName: this.campaignName,
      campaignTitle: this.campaignTitle,
      campaignDescription: this.campaignDescription,
      campaignLink: this.campaignLink,
      smsContent: this.smsContent,
      creditsUsed: this.creditsUsed,
      publishedAt: this.publishedAt,
      performance: this.performance,
      scheduledAt: this.scheduledAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  public async update(data: Partial<CampaignAttributes>): Promise<CampaignAttributes | null> {
    if (!this.organizationId) return null;
    return Campaign.update(data, { id: this.id, organizationId: this.organizationId });
  }

  public async destroy(): Promise<boolean> {
    if (!this.organizationId) return false;
    return Campaign.destroy({ id: this.id, organizationId: this.organizationId });
  }

  // Instance properties (these will be set when creating instances)
  public id!: string;
  public organizationId!: string;
  public name!: string;
  public description?: string;
  public channels!: any;
  public reward!: any;
  public titles!: any;
  public terms!: any;
  public creative!: any;
  public messaging!: any;
  public status!: CampaignStatus;
  public isTemplate!: boolean;
  public templateCategory?: string;
  public campaignId?: string;
  public campaignName?: string;
  public campaignTitle?: string;
  public campaignDescription?: string;
  public campaignLink?: string;
  public smsContent?: string;
  public creditsUsed?: {
    sms: number;
    email: number;
    whatsapp: number;
  };
  public publishedAt?: Date;
  public performance?: any;
  public scheduledAt?: Date;
  public createdAt!: Date;
  public updatedAt!: Date;
  // Create a new campaign
  static async create(data: CampaignCreationAttributes): Promise<CampaignAttributes> {
    const query = `
      INSERT INTO campaigns (
        id, organization_id, name, description, channels, reward, titles, terms, 
        creative, messaging, status, is_template, template_category, performance, 
        scheduled_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW()
      ) RETURNING *
    `;
    
    const values = [
      data.id || crypto.randomUUID(),
      data.organizationId,
      data.name,
      data.description,
      JSON.stringify(data.channels),
      JSON.stringify(data.reward),
      JSON.stringify(data.titles),
      JSON.stringify(data.terms),
      JSON.stringify(data.creative),
      JSON.stringify(data.messaging),
      data.status,
      data.isTemplate,
      data.templateCategory,
      JSON.stringify(data.performance || { reach: 0, clicks: 0, conversions: 0, revenue: 0 }),
      data.scheduledAt
    ];
    
    const result = await pool.query(query, values);
    return this.mapRowToCampaign(result.rows[0]);
  }

  // Find campaign by primary key (alias for findOne)
  static async findByPk(id: string, options?: { organizationId?: string; isTemplate?: boolean }): Promise<CampaignAttributes | null> {
    return this.findOne({ id, ...options });
  }

  // Find campaign by ID and organization
  static async findOne(where: { id: string; organizationId?: string; isTemplate?: boolean }): Promise<CampaignAttributes | null> {
    let query = `SELECT * FROM campaigns WHERE id = $1`;
    const values: any[] = [where.id];
    let paramCount = 1;

    if (where.organizationId) {
      paramCount++;
      query += ` AND organization_id = $${paramCount}`;
      values.push(where.organizationId);
    }

    if (where.isTemplate !== undefined) {
      paramCount++;
      query += ` AND is_template = $${paramCount}`;
      values.push(where.isTemplate);
    }
    
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToCampaign(result.rows[0]);
  }

  // Find all campaigns with filters
  static async findAll(where: any, options: any = {}): Promise<CampaignAttributes[]> {
    let query = 'SELECT * FROM campaigns WHERE 1=1';
    const values: any[] = [];
    let paramCount = 0;

    if (where.organizationId) {
      paramCount++;
      query += ` AND organization_id = $${paramCount}`;
      values.push(where.organizationId);
    }

    if (where.status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      values.push(where.status);
    }

    if (where.isTemplate !== undefined) {
      paramCount++;
      query += ` AND is_template = $${paramCount}`;
      values.push(where.isTemplate);
    }

    if (where.templateCategory) {
      paramCount++;
      query += ` AND template_category = $${paramCount}`;
      values.push(where.templateCategory);
    }

    if (where.rewardType) {
      paramCount++;
      query += ` AND reward->>'type' = $${paramCount}`;
      values.push(where.rewardType);
    }

    if (where.search) {
      paramCount++;
      query += ` AND (
        name ILIKE $${paramCount} OR 
        description ILIKE $${paramCount} OR 
        titles->>'headline' ILIKE $${paramCount} OR 
        titles->>'subheadline' ILIKE $${paramCount}
      )`;
      values.push(`%${where.search}%`);
    }

    if (options.order) {
      query += ` ORDER BY ${options.order}`;
    }

    if (options.limit) {
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      values.push(options.limit);
    }

    if (options.offset) {
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      values.push(options.offset);
    }

    const result = await pool.query(query, values);
    return result.rows.map(row => this.mapRowToCampaign(row));
  }

  // Find and count campaigns
  static async findAndCountAll(where: any, options: any = {}): Promise<{ rows: CampaignAttributes[]; count: number }> {
    const campaigns = await this.findAll(where, options);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM campaigns WHERE 1=1';
    const countValues: any[] = [];
    let paramCount = 0;

    if (where.organizationId) {
      paramCount++;
      countQuery += ` AND organization_id = $${paramCount}`;
      countValues.push(where.organizationId);
    }

    if (where.status) {
      paramCount++;
      countQuery += ` AND status = $${paramCount}`;
      countValues.push(where.status);
    }

    if (where.isTemplate !== undefined) {
      paramCount++;
      countQuery += ` AND is_template = $${paramCount}`;
      countValues.push(where.isTemplate);
    }

    if (where.templateCategory) {
      paramCount++;
      countQuery += ` AND template_category = $${paramCount}`;
      countValues.push(where.templateCategory);
    }

    if (where.rewardType) {
      paramCount++;
      countQuery += ` AND reward->>'type' = $${paramCount}`;
      countValues.push(where.rewardType);
    }

    if (where.search) {
      paramCount++;
      countQuery += ` AND (
        name ILIKE $${paramCount} OR 
        description ILIKE $${paramCount} OR 
        titles->>'headline' ILIKE $${paramCount} OR 
        titles->>'subheadline' ILIKE $${paramCount}
      )`;
      countValues.push(`%${where.search}%`);
    }

    const countResult = await pool.query(countQuery, countValues);
    const count = parseInt(countResult.rows[0].count);

    return { rows: campaigns, count };
  }

  // Update campaign
  static async update(data: Partial<CampaignAttributes>, where: { id: string; organizationId: string }): Promise<CampaignAttributes | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && key !== 'id') {
        paramCount++;
        const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        fields.push(`${dbKey} = $${paramCount}`);
        
        if (typeof value === 'object' && value !== null) {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
      }
    });

    if (fields.length === 0) {
      return await this.findOne(where);
    }

    paramCount++;
    fields.push(`updated_at = NOW()`);
    
    paramCount++;
    const whereClause = `id = $${paramCount}`;
    values.push(where.id);
    
    paramCount++;
    const organizationClause = `organization_id = $${paramCount}`;
    values.push(where.organizationId);

    const query = `
      UPDATE campaigns 
      SET ${fields.join(', ')}
      WHERE ${whereClause} AND ${organizationClause}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToCampaign(result.rows[0]);
  }

  // Delete campaign
  static async destroy(where: { id: string; organizationId: string }): Promise<boolean> {
    const query = `
      DELETE FROM campaigns 
      WHERE id = $1 AND organization_id = $2
    `;
    
    const result = await pool.query(query, [where.id, where.organizationId]);
    return (result.rowCount || 0) > 0;
  }

  // Map database row to campaign object
  private static mapRowToCampaign(row: any): CampaignAttributes {
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      channels: row.channels,
      reward: row.reward,
      titles: row.titles,
      terms: row.terms,
      creative: row.creative,
      messaging: row.messaging,
      status: row.status,
      isTemplate: row.is_template,
      templateCategory: row.template_category,
      performance: row.performance,
      scheduledAt: row.scheduled_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Static helper methods
  static getRewardText(campaign: CampaignAttributes): string {
    switch (campaign.reward?.type) {
      case RewardType.PERCENT_OFF:
        return `${campaign.reward.value_percent}% OFF`;
      case RewardType.AMOUNT_OFF:
        return `$${campaign.reward.value_amount?.toFixed(2)} OFF`;
      case RewardType.FREE_ITEM:
        return `Free ${campaign.reward.item_label}`;
      case RewardType.NONE:
        return 'No Discount';
      default:
        return 'No Discount';
    }
  }

  static getRewardDescription(campaign: CampaignAttributes): string {
    if (!campaign.reward) return '';
    
    if (campaign.reward.type === RewardType.AMOUNT_OFF && campaign.reward.min_purchase_amount) {
      return `Min $${campaign.reward.min_purchase_amount.toFixed(2)} purchase`;
    }
    if (campaign.reward.type === RewardType.FREE_ITEM && campaign.reward.min_purchase_amount) {
      return `Min $${campaign.reward.min_purchase_amount.toFixed(2)} purchase`;
    }
    return '';
  }

  static isExpired(campaign: CampaignAttributes): boolean {
    if (!campaign.terms?.expiry_date_iso) return false;
    const expiryDate = new Date(campaign.terms.expiry_date_iso);
    return expiryDate < new Date();
  }

  static canBeEdited(campaign: CampaignAttributes): boolean {
    return campaign.status === CampaignStatus.DRAFT || campaign.status === CampaignStatus.SCHEDULED;
  }

  static canBeDeleted(campaign: CampaignAttributes): boolean {
    return campaign.status === CampaignStatus.DRAFT;
  }
}

export default Campaign;
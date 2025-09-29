import { pool } from '../db/database';

// Auto campaign trigger types
export enum AutoCampaignTrigger {
  FIRST_TIME_PURCHASE = 'first_time_purchase',
  BIRTHDAY = 'birthday',
  ANNIVERSARY = 'anniversary',
  INACTIVE_CUSTOMER = 'inactive_customer',
  CHURNED_CUSTOMER = 'churned_customer',
  LOYALTY_MILESTONE = 'loyalty_milestone'
}

// Auto campaign status types
export enum AutoCampaignStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  DRAFT = 'draft',
  FAILED = 'failed'
}

// Auto campaign template categories
export enum AutoCampaignCategory {
  WELCOME_FIRST_TIME = 'welcome_first_time',
  BRING_BACK = 'bring_back',
  WIN_BACK = 'win_back',
  BIRTHDAY = 'birthday',
  ANNIVERSARY = 'anniversary'
}

// Interface for auto campaign attributes
export interface AutoCampaignAttributes {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  category: AutoCampaignCategory;
  templateId: string;
  templateName: string;
  
  // Trigger configuration
  trigger: AutoCampaignTrigger;
  conditions: {
    // First time purchase conditions
    firstPurchase?: {
      minOrderValue?: number;
      excludeExistingCustomers?: boolean;
    };
    
    // Birthday conditions
    birthday?: {
      sendOnBirthday?: boolean;
      sendBeforeBirthday?: number; // days before
      timeOfDay?: string; // HH:MM format
    };
    
    // Anniversary conditions
    anniversary?: {
      anniversaryType?: 'first_purchase' | 'registration' | 'custom';
      customDate?: string; // ISO date
      sendBeforeAnniversary?: number; // days before
    };
    
    // Inactive customer conditions
    inactiveCustomer?: {
      inactiveDays: number;
      minOrderValue?: number;
      lastOrderValue?: number;
    };
    
    // Churned customer conditions
    churnedCustomer?: {
      churnDays: number;
      minOrderCount?: number;
      minLifetimeValue?: number;
    };
    
    // Loyalty milestone conditions
    loyaltyMilestone?: {
      milestoneType: 'points' | 'orders' | 'spending';
      milestoneValue: number;
      timeframe?: number; // days
    };
  };
  
  // Audience configuration
  audience: {
    segments?: string[];
    excludeSegments?: string[];
    minAge?: number;
    maxAge?: number;
    gender?: 'male' | 'female' | 'all';
    location?: {
      country?: string;
      state?: string;
      city?: string;
      radius?: number; // km
    };
    customFilters?: Record<string, any>;
  };
  
  // Message content
  messageContent: {
    sms?: {
      message: string;
      includePersonalization?: boolean;
    };
    email?: {
      subject: string;
      htmlContent: string;
      textContent: string;
      includePersonalization?: boolean;
    };
    whatsapp?: {
      message: string;
      includePersonalization?: boolean;
      templateId?: string; // WhatsApp Business template ID
    };
  };
  
  // Schedule configuration
  schedule: {
    enabled: boolean;
    timezone?: string;
    sendTime?: string; // HH:MM format
    daysOfWeek?: number[]; // 0-6 (Sunday-Saturday)
    frequency?: 'once' | 'daily' | 'weekly' | 'monthly';
    endDate?: string; // ISO date
    maxSendsPerCustomer?: number;
    cooldownPeriod?: number; // hours between sends to same customer
  };
  
  // Campaign settings
  status: AutoCampaignStatus;
  isTemplate: boolean;
  channels: string[]; // ['sms', 'email', 'whatsapp']
  
  // Performance metrics
  performanceMetrics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    converted: number;
    revenue: number;
    lastSent?: Date;
    nextScheduledRun?: Date;
  };
  
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
}

// Interface for auto campaign creation
export interface AutoCampaignCreationAttributes {
  id?: string;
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
  status?: AutoCampaignStatus;
  isTemplate?: boolean;
  channels: string[];
  performanceMetrics?: any;
}

export class AutoCampaign {
  // Create a new auto campaign
  static async create(data: AutoCampaignCreationAttributes): Promise<AutoCampaignAttributes> {
    const query = `
      INSERT INTO auto_campaigns (
        id, organization_id, name, description, category, template_id, template_name,
        trigger_type, conditions, audience, message_content, schedule, status,
        is_template, channels, performance_metrics, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW()
      ) RETURNING *
    `;
    
    const values = [
      data.id || crypto.randomUUID(),
      data.organizationId,
      data.name,
      data.description,
      data.category,
      data.templateId,
      data.templateName,
      data.trigger,
      JSON.stringify(data.conditions),
      JSON.stringify(data.audience),
      JSON.stringify(data.messageContent),
      JSON.stringify(data.schedule),
      data.status || AutoCampaignStatus.DRAFT,
      data.isTemplate || false,
      JSON.stringify(data.channels),
      JSON.stringify(data.performanceMetrics || {
        sent: 0,
        delivered: 0,
        opened: 0,
        clicked: 0,
        converted: 0,
        revenue: 0
      })
    ];
    
    const result = await pool.query(query, values);
    return this.mapRowToAutoCampaign(result.rows[0]);
  }

  // Find auto campaign by ID and organization
  static async findOne(where: { id: string; organizationId?: string; isTemplate?: boolean }): Promise<AutoCampaignAttributes | null> {
    let query = `SELECT * FROM auto_campaigns WHERE id = $1`;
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
    
    return this.mapRowToAutoCampaign(result.rows[0]);
  }

  // Find all auto campaigns with filters
  static async findAll(where: any, options: any = {}): Promise<AutoCampaignAttributes[]> {
    let query = 'SELECT * FROM auto_campaigns WHERE 1=1';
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

    if (where.category) {
      paramCount++;
      query += ` AND category = $${paramCount}`;
      values.push(where.category);
    }

    if (where.trigger) {
      paramCount++;
      query += ` AND trigger_type = $${paramCount}`;
      values.push(where.trigger);
    }

    if (where.search) {
      paramCount++;
      query += ` AND (
        name ILIKE $${paramCount} OR 
        description ILIKE $${paramCount} OR 
        template_name ILIKE $${paramCount}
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
    return result.rows.map(row => this.mapRowToAutoCampaign(row));
  }

  // Find and count auto campaigns
  static async findAndCountAll(where: any, options: any = {}): Promise<{ rows: AutoCampaignAttributes[]; count: number }> {
    const autoCampaigns = await this.findAll(where, options);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM auto_campaigns WHERE 1=1';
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

    if (where.category) {
      paramCount++;
      countQuery += ` AND category = $${paramCount}`;
      countValues.push(where.category);
    }

    if (where.trigger) {
      paramCount++;
      countQuery += ` AND trigger_type = $${paramCount}`;
      countValues.push(where.trigger);
    }

    if (where.search) {
      paramCount++;
      countQuery += ` AND (
        name ILIKE $${paramCount} OR 
        description ILIKE $${paramCount} OR 
        template_name ILIKE $${paramCount}
      )`;
      countValues.push(`%${where.search}%`);
    }

    const countResult = await pool.query(countQuery, countValues);
    const count = parseInt(countResult.rows[0].count);

    return { rows: autoCampaigns, count };
  }

  // Update auto campaign
  static async update(data: Partial<AutoCampaignAttributes>, where: { id: string; organizationId: string }): Promise<AutoCampaignAttributes | null> {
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
      UPDATE auto_campaigns 
      SET ${fields.join(', ')}
      WHERE ${whereClause} AND ${organizationClause}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToAutoCampaign(result.rows[0]);
  }

  // Delete auto campaign
  static async destroy(where: { id: string; organizationId: string }): Promise<boolean> {
    const query = `
      DELETE FROM auto_campaigns 
      WHERE id = $1 AND organization_id = $2
    `;
    
    const result = await pool.query(query, [where.id, where.organizationId]);
    return (result.rowCount || 0) > 0;
  }

  // Map database row to auto campaign object
  private static mapRowToAutoCampaign(row: any): AutoCampaignAttributes {
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      category: row.category,
      templateId: row.template_id,
      templateName: row.template_name,
      trigger: row.trigger_type,
      conditions: row.conditions,
      audience: row.audience,
      messageContent: row.message_content,
      schedule: row.schedule,
      status: row.status,
      isTemplate: row.is_template,
      channels: row.channels,
      performanceMetrics: row.performance_metrics,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Static helper methods
  static canBeActivated(autoCampaign: AutoCampaignAttributes): boolean {
    return autoCampaign.status === AutoCampaignStatus.DRAFT || autoCampaign.status === AutoCampaignStatus.INACTIVE;
  }

  static canBeDeactivated(autoCampaign: AutoCampaignAttributes): boolean {
    return autoCampaign.status === AutoCampaignStatus.ACTIVE;
  }

  static canBeEdited(autoCampaign: AutoCampaignAttributes): boolean {
    return autoCampaign.status === AutoCampaignStatus.DRAFT || autoCampaign.status === AutoCampaignStatus.INACTIVE;
  }

  static canBeDeleted(autoCampaign: AutoCampaignAttributes): boolean {
    return autoCampaign.status === AutoCampaignStatus.DRAFT;
  }

  static getTriggerDescription(trigger: AutoCampaignTrigger): string {
    switch (trigger) {
      case AutoCampaignTrigger.FIRST_TIME_PURCHASE:
        return 'First-time customer makes a purchase';
      case AutoCampaignTrigger.BIRTHDAY:
        return 'Customer\'s birthday';
      case AutoCampaignTrigger.ANNIVERSARY:
        return 'Customer anniversary date';
      case AutoCampaignTrigger.INACTIVE_CUSTOMER:
        return 'Customer hasn\'t visited in specified days';
      case AutoCampaignTrigger.CHURNED_CUSTOMER:
        return 'Customer has churned';
      case AutoCampaignTrigger.LOYALTY_MILESTONE:
        return 'Customer reaches loyalty milestone';
      default:
        return 'Unknown trigger';
    }
  }
}

export default AutoCampaign;

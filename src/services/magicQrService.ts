/**
 * Magic QR Service
 * Handles smart QR codes for customer acquisition, campaigns, and tracking
 */

import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';
import crypto from 'crypto';

interface QRCode {
  id?: string;
  organizationId: string;
  storeId?: string;
  name: string;
  slug?: string;
  objective: string;
  targetType: string;
  targetValue: string;
  collectionMethod?: string;
  formFields?: any;
  rewardEnabled?: boolean;
  rewardType?: string;
  rewardValue?: any;
  rewardExpiryDays?: number;
  communicationChannels?: string[];
  autoMessageEnabled?: boolean;
  autoMessageTemplateId?: string;
  themeColor?: string;
  logoUrl?: string;
  customMessage?: string;
  status?: string;
  expiresAt?: Date;
  createdBy?: string;
}

interface QRScan {
  organizationId: string;
  qrCodeId: string;
  customerId?: string;
  ipAddress?: string;
  userAgent?: string;
  deviceType?: string;
  browser?: string;
  os?: string;
  country?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  sessionId: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

export class MagicQrService {
  /**
   * Generate unique slug for QR code
   */
  private static generateSlug(name: string): string {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    return `${baseSlug}-${randomSuffix}`;
  }

  /**
   * Create a new QR code (enhanced integration with existing table structure)
   */
  static async createQRCode(qrCode: QRCode): Promise<any> {
    // Generate a unique identifier for the QR code
    const uniqueId = crypto.randomUUID().substring(0, 8);
    const qrUrl = `${runtimeEnv.appUrl}/q/${uniqueId}`;

    // Enhanced settings with campaign integration
    const settings = {
      // Magic QR specific settings
      objective: qrCode.objective,
      targetType: qrCode.targetType,
      collectionMethod: qrCode.collectionMethod,
      formFields: qrCode.formFields,
      rewardEnabled: qrCode.rewardEnabled || false,
      rewardType: qrCode.rewardType,
      rewardValue: qrCode.rewardValue,
      rewardExpiryDays: qrCode.rewardExpiryDays,
      communicationChannels: qrCode.communicationChannels || ['whatsapp'],
      autoMessageEnabled: qrCode.autoMessageEnabled || false,
      autoMessageTemplateId: qrCode.autoMessageTemplateId,
      themeColor: qrCode.themeColor || '#000000',
      customMessage: qrCode.customMessage,
      status: qrCode.status || 'draft',
      createdBy: qrCode.createdBy,
      
      // Campaign integration
      campaignIntegration: {
        enabled: false,
        campaignId: null,
        campaignLinkId: null,
        autoCreateCampaignLink: true
      },
      
      // Analytics integration
      analyticsIntegration: {
        trackScans: true,
        trackConversions: true,
        trackDeviceInfo: true,
        trackLocation: true,
        autoCreateAnalytics: true
      },
      
      // Membership integration
      membershipIntegration: {
        enabled: false,
        membershipPlanId: null,
        autoEnroll: false,
        rewardOnConversion: false
      }
    };

    const query = `
      INSERT INTO app.qr_codes (
        organization_id, store_id, name, type, data, target_url,
        qr_image_url, short_url, settings, scan_count,
        is_active, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;

    const values = [
      qrCode.organizationId,
      qrCode.storeId || null, // Support for store-specific QR codes
      qrCode.name,
      qrCode.objective, // Use objective as type
      qrCode.targetValue, // Store target value in data field
      qrUrl, // Use generated URL as target_url
      `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(qrUrl)}`, // QR image URL
      qrUrl, // Use same URL as short_url
      JSON.stringify(settings), // Store all new data in settings
      0, // scan_count
      qrCode.status !== 'inactive', // is_active based on status
      qrCode.expiresAt || null
    ];

    const result = await pool.query(query, values);
    const qr = result.rows[0];
    
    // Auto-create campaign link if enabled
    if (settings.campaignIntegration.autoCreateCampaignLink) {
      await this.createCampaignLink(qr.id, qrCode.organizationId, qrUrl);
    }

    // Auto-create analytics entry if enabled
    if (settings.analyticsIntegration.autoCreateAnalytics) {
      await this.createAnalyticsEntry(qr.id, qrCode.organizationId);
    }
    
    // Add the unique ID and enhanced data to the response
    return { 
      ...qr, 
      slug: uniqueId,
      qr_image_url: `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(qrUrl)}`,
      settings: JSON.parse(qr.settings),
      campaignIntegration: settings.campaignIntegration,
      analyticsIntegration: settings.analyticsIntegration,
      membershipIntegration: settings.membershipIntegration
    };
  }

  /**
   * Get all QR codes for an organization (compatible with existing table structure)
   */
  static async getQRCodes(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        qc.*,
        COUNT(DISTINCT qs.id) as total_scans,
        COUNT(DISTINCT qs.session_id) as unique_scans,
        COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END) as conversions,
        CASE 
          WHEN COUNT(DISTINCT qs.session_id) > 0 
          THEN ROUND(COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END)::DECIMAL / COUNT(DISTINCT qs.session_id) * 100, 2)
          ELSE 0 
        END as conversion_rate
      FROM app.qr_codes qc
      LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
      WHERE qc.organization_id = $1 AND qc.deleted_at IS NULL
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      if (filters.status === 'active') {
        query += ` AND qc.is_active = true`;
      } else if (filters.status === 'inactive') {
        query += ` AND qc.is_active = false`;
      } else {
        // Check in settings JSONB field
        query += ` AND qc.settings->>'status' = $${values.length + 1}`;
        values.push(filters.status);
      }
    }

    if (filters?.objective) {
      query += ` AND qc.type = $${values.length + 1}`;
      values.push(filters.objective);
    }

    query += `
      GROUP BY qc.id
      ORDER BY qc.created_at DESC
    `;

    if (filters?.limit) {
      query += ` LIMIT $${values.length + 1}`;
      values.push(filters.limit);
    }

    const result = await pool.query(query, values);
    
    // Transform the results to include the new structure
    return result.rows.map(row => {
      const settings = row.settings ? JSON.parse(row.settings) : {};
      return {
        ...row,
        slug: row.short_url ? row.short_url.split('/').pop() : row.id.substring(0, 8),
        objective: row.type || settings.objective,
        targetType: settings.targetType || 'url',
        targetValue: row.data || row.target_url,
        collectionMethod: settings.collectionMethod,
        formFields: settings.formFields,
        rewardEnabled: settings.rewardEnabled || false,
        rewardType: settings.rewardType,
        rewardValue: settings.rewardValue,
        rewardExpiryDays: settings.rewardExpiryDays,
        communicationChannels: settings.communicationChannels || ['whatsapp'],
        autoMessageEnabled: settings.autoMessageEnabled || false,
        autoMessageTemplateId: settings.autoMessageTemplateId,
        themeColor: settings.themeColor || '#000000',
        customMessage: settings.customMessage,
        status: row.is_active ? (settings.status || 'active') : 'inactive',
        unique_scan_count: row.unique_scans || 0,
        conversion_count: row.conversions || 0,
        settings: settings
      };
    });
  }

  /**
   * Get QR code by ID or slug
   */
  static async getQRCode(identifier: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        qc.*,
        COUNT(DISTINCT qs.id) as total_scans,
        COUNT(DISTINCT qs.session_id) as unique_scans,
        COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END) as conversions
      FROM app.qr_codes qc
      LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
      WHERE (qc.id = $1 OR qc.slug = $1) AND qc.organization_id = $2
      GROUP BY qc.id
    `;

    const result = await pool.query(query, [identifier, organizationId]);
    return result.rows[0];
  }

  /**
   * Get QR code by slug (public access for scanning)
   */
  static async getQRCodeBySlug(slug: string): Promise<any> {
    const result = await pool.query(
      'SELECT * FROM app.qr_codes WHERE slug = $1 AND status = $2',
      [slug, 'active']
    );
    return result.rows[0];
  }

  /**
   * Update QR code
   */
  static async updateQRCode(
    qrCodeId: string,
    organizationId: string,
    updates: Partial<QRCode>
  ): Promise<any> {
    const allowedFields = [
      'name', 'target_value', 'collection_method', 'form_fields',
      'reward_enabled', 'reward_type', 'reward_value', 'reward_expiry_days',
      'communication_channels', 'auto_message_enabled', 'auto_message_template_id',
      'theme_color', 'logo_url', 'custom_message', 'status', 'expires_at'
    ];

    const setClause: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.entries(updates).forEach(([key, value]) => {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(snakeKey)) {
        if (['form_fields', 'reward_value'].includes(snakeKey) && value) {
          setClause.push(`${snakeKey} = $${paramCount}`);
          values.push(JSON.stringify(value));
        } else {
          setClause.push(`${snakeKey} = $${paramCount}`);
          values.push(value);
        }
        paramCount++;
      }
    });

    if (setClause.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(qrCodeId, organizationId);

    const query = `
      UPDATE app.qr_codes
      SET ${setClause.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount} AND organization_id = $${paramCount + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Activate QR code
   */
  static async activateQRCode(qrCodeId: string, organizationId: string): Promise<any> {
    const query = `
      UPDATE app.qr_codes
      SET status = 'active', activated_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;

    const result = await pool.query(query, [qrCodeId, organizationId]);
    return result.rows[0];
  }

  /**
   * Delete QR code
   */
  static async deleteQRCode(qrCodeId: string, organizationId: string): Promise<void> {
    await pool.query(
      'DELETE FROM app.qr_codes WHERE id = $1 AND organization_id = $2',
      [qrCodeId, organizationId]
    );
  }

  /**
   * Record a QR scan
   */
  static async recordScan(scan: QRScan): Promise<any> {
    const query = `
      INSERT INTO app.qr_scans (
        organization_id, qr_code_id, customer_id, ip_address,
        user_agent, device_type, browser, os, country, city,
        latitude, longitude, session_id, referrer, utm_source,
        utm_medium, utm_campaign
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING *
    `;

    const values = [
      scan.organizationId,
      scan.qrCodeId,
      scan.customerId || null,
      scan.ipAddress || null,
      scan.userAgent || null,
      scan.deviceType || null,
      scan.browser || null,
      scan.os || null,
      scan.country || null,
      scan.city || null,
      scan.latitude || null,
      scan.longitude || null,
      scan.sessionId,
      scan.referrer || null,
      scan.utmSource || null,
      scan.utmMedium || null,
      scan.utmCampaign || null
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Mark scan as converted
   */
  static async markScanConverted(
    scanId: string,
    customerId: string,
    conversionValue?: number
  ): Promise<any> {
    const query = `
      UPDATE app.qr_scans
      SET converted = true,
          converted_at = NOW(),
          customer_id = $2,
          conversion_value = $3
      WHERE id = $1
      RETURNING *
    `;

    const result = await pool.query(query, [scanId, customerId, conversionValue || null]);
    return result.rows[0];
  }

  /**
   * Get scans for a QR code
   */
  static async getScans(qrCodeId: string, organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        qs.*,
        c.first_name,
        c.last_name,
        c.email,
        c.phone
      FROM app.qr_scans qs
      LEFT JOIN app.customers c ON qs.customer_id = c.id
      WHERE qs.qr_code_id = $1 AND qs.organization_id = $2
    `;

    const values: any[] = [qrCodeId, organizationId];

    if (filters?.converted !== undefined) {
      query += ` AND qs.converted = $${values.length + 1}`;
      values.push(filters.converted);
    }

    if (filters?.dateFrom) {
      query += ` AND qs.scanned_at >= $${values.length + 1}`;
      values.push(filters.dateFrom);
    }

    if (filters?.dateTo) {
      query += ` AND qs.scanned_at <= $${values.length + 1}`;
      values.push(filters.dateTo);
    }

    query += ` ORDER BY qs.scanned_at DESC`;

    if (filters?.limit) {
      query += ` LIMIT $${values.length + 1}`;
      values.push(filters.limit);
    }

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Get QR analytics
   */
  static async getAnalytics(organizationId: string, filters?: any): Promise<any> {
    let query = `
      SELECT 
        COUNT(DISTINCT qc.id) as total_qr_codes,
        COUNT(DISTINCT CASE WHEN qc.status = 'active' THEN qc.id END) as active_qr_codes,
        COUNT(DISTINCT qs.id) as total_scans,
        COUNT(DISTINCT qs.session_id) as unique_visitors,
        COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.customer_id END) as customers_acquired,
        CASE 
          WHEN COUNT(DISTINCT qs.session_id) > 0 
          THEN ROUND(COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.customer_id END)::DECIMAL / COUNT(DISTINCT qs.session_id) * 100, 2)
          ELSE 0 
        END as avg_conversion_rate,
        COALESCE(SUM(qs.conversion_value), 0) as total_revenue
      FROM app.qr_codes qc
      LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
      WHERE qc.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (filters?.dateFrom) {
      query += ` AND qs.scanned_at >= $${values.length + 1}`;
      values.push(filters.dateFrom);
    }

    if (filters?.dateTo) {
      query += ` AND qs.scanned_at <= $${values.length + 1}`;
      values.push(filters.dateTo);
    }

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Get analytics by QR code
   */
  static async getQRCodeAnalytics(qrCodeId: string, organizationId: string, period: 'day' | 'week' | 'month' = 'day'): Promise<any[]> {
    const dateFormat = period === 'day' ? 'YYYY-MM-DD' : period === 'week' ? 'IYYY-IW' : 'YYYY-MM';
    
    const query = `
      SELECT 
        TO_CHAR(scanned_at, $1) as period,
        COUNT(*) as total_scans,
        COUNT(DISTINCT session_id) as unique_scans,
        COUNT(CASE WHEN converted = true THEN 1 END) as conversions,
        COUNT(DISTINCT device_type) as device_types,
        COUNT(DISTINCT CASE WHEN device_type = 'mobile' THEN session_id END) as mobile_scans,
        COUNT(DISTINCT CASE WHEN device_type = 'desktop' THEN session_id END) as desktop_scans,
        COUNT(DISTINCT CASE WHEN device_type = 'tablet' THEN session_id END) as tablet_scans
      FROM app.qr_scans
      WHERE qr_code_id = $2 AND organization_id = $3
      GROUP BY period
      ORDER BY period DESC
      LIMIT 30
    `;

    const result = await pool.query(query, [dateFormat, qrCodeId, organizationId]);
    return result.rows;
  }

  /**
   * Get top performing QR codes
   */
  static async getTopPerformers(organizationId: string, limit = 10): Promise<any[]> {
    const query = `
      SELECT 
        qc.id,
        qc.name,
        qc.objective,
        qc.status,
        COUNT(DISTINCT qs.id) as total_scans,
        COUNT(DISTINCT qs.session_id) as unique_scans,
        COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END) as conversions,
        CASE 
          WHEN COUNT(DISTINCT qs.session_id) > 0 
          THEN ROUND(COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END)::DECIMAL / COUNT(DISTINCT qs.session_id) * 100, 2)
          ELSE 0 
        END as conversion_rate
      FROM app.qr_codes qc
      LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
      WHERE qc.organization_id = $1 AND qc.status = 'active'
      GROUP BY qc.id
      ORDER BY total_scans DESC, conversion_rate DESC
      LIMIT $2
    `;

    const result = await pool.query(query, [organizationId, limit]);
    return result.rows;
  }

  /**
   * Export QR code data
   */
  static async exportQRData(qrCodeId: string, organizationId: string): Promise<any> {
    const qrCode = await this.getQRCode(qrCodeId, organizationId);
    const scans = await this.getScans(qrCodeId, organizationId, { limit: 10000 });
    
    return {
      qr_code: qrCode,
      scans: scans,
      summary: {
        total_scans: scans.length,
        unique_scans: new Set(scans.map(s => s.session_id)).size,
        conversions: scans.filter(s => s.converted).length,
        conversion_rate: scans.length > 0 
          ? ((scans.filter(s => s.converted).length / scans.length) * 100).toFixed(2) + '%'
          : '0%'
      }
    };
  }

  /**
   * Create campaign link for QR code integration
   */
  static async createCampaignLink(qrCodeId: string, organizationId: string, qrUrl: string): Promise<any> {
    const linkCode = crypto.randomUUID().substring(0, 10);
    
    const query = `
      INSERT INTO app.campaign_links (
        campaign_id, link_code, full_url, qr_code_url
      ) VALUES ($1, $2, $3, $4)
      RETURNING *
    `;

    const result = await pool.query(query, [
      null, // No specific campaign ID - QR code can be used across campaigns
      linkCode,
      qrUrl,
      qrUrl
    ]);

    return result.rows[0];
  }

  /**
   * Create analytics entry for QR code tracking
   */
  static async createAnalyticsEntry(qrCodeId: string, organizationId: string): Promise<any> {
    const query = `
      INSERT INTO app.qr_analytics (
        organization_id, qr_code_id, date,
        total_scans, unique_scans, conversions
      ) VALUES ($1, $2, CURRENT_DATE, 0, 0, 0)
      ON CONFLICT (organization_id, qr_code_id, date) 
      DO NOTHING
      RETURNING *
    `;

    const result = await pool.query(query, [organizationId, qrCodeId]);
    return result.rows[0];
  }

  /**
   * Link QR code to campaign
   */
  static async linkToCampaign(qrCodeId: string, campaignId: string, organizationId: string): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Update QR code settings to include campaign integration
      await client.query(`
        UPDATE app.qr_codes
        SET settings = jsonb_set(
          COALESCE(settings, '{}'::jsonb),
          '{campaignIntegration,enabled}',
          'true'::jsonb
        ) || jsonb_build_object(
          'campaignIntegration',
          COALESCE(settings->'campaignIntegration', '{}'::jsonb) || 
          jsonb_build_object('campaignId', $1, 'enabled', true)
        )
        WHERE id = $2 AND organization_id = $3
      `, [campaignId, qrCodeId, organizationId]);

      // Create campaign link if not exists
      const existingLink = await client.query(`
        SELECT id FROM app.campaign_links 
        WHERE full_url = (
          SELECT target_url FROM app.qr_codes WHERE id = $1
        )
      `, [qrCodeId]);

      if (existingLink.rows.length === 0) {
        const qrCode = await client.query('SELECT target_url FROM app.qr_codes WHERE id = $1', [qrCodeId]);
        const linkCode = crypto.randomUUID().substring(0, 10);
        
        await client.query(`
          INSERT INTO app.campaign_links (
            campaign_id, link_code, full_url, qr_code_url
          ) VALUES ($1, $2, $3, $4)
        `, [campaignId, linkCode, qrCode.rows[0].target_url, qrCode.rows[0].target_url]);
      }

      await client.query('COMMIT');
      return { success: true, message: 'QR code linked to campaign successfully' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get QR codes with campaign integration
   */
  static async getQRCodesWithCampaigns(organizationId: string, filters?: any): Promise<any[]> {
    const query = `
      SELECT 
        qc.*,
        cl.campaign_id,
        cl.link_code,
        cl.click_count as campaign_clicks,
        c.campaign_name,
        c.campaign_title,
        c.status as campaign_status,
        COUNT(DISTINCT qs.id) as total_scans,
        COUNT(DISTINCT qs.session_id) as unique_scans,
        COUNT(DISTINCT CASE WHEN qs.converted = true THEN qs.id END) as conversions
      FROM app.qr_codes qc
      LEFT JOIN app.campaign_links cl ON qc.target_url = cl.full_url
      LEFT JOIN app.campaigns c ON cl.campaign_id = c.id
      LEFT JOIN app.qr_scans qs ON qc.id = qs.qr_code_id
      WHERE qc.organization_id = $1 AND qc.deleted_at IS NULL
      GROUP BY qc.id, cl.campaign_id, cl.link_code, cl.click_count, 
               c.campaign_name, c.campaign_title, c.status
      ORDER BY qc.created_at DESC
    `;

    const result = await pool.query(query, [organizationId]);
    
    return result.rows.map(row => {
      const settings = row.settings ? JSON.parse(row.settings) : {};
      return {
        ...row,
        slug: row.short_url ? row.short_url.split('/').pop() : row.id.substring(0, 8),
        objective: row.type || settings.objective,
        targetType: settings.targetType || 'url',
        targetValue: row.data || row.target_url,
        settings: settings,
        campaignIntegration: settings.campaignIntegration || {},
        analyticsIntegration: settings.analyticsIntegration || {},
        membershipIntegration: settings.membershipIntegration || {}
      };
    });
  }
}

export default MagicQrService;


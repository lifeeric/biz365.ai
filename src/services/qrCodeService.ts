/**
 * QR Code Service
 * Handles QR code generation, management, and analytics using raw PostgreSQL queries
 */

import { Pool, PoolClient } from 'pg';
import { pool } from '../db/pg';
import { v4 as uuidv4 } from 'uuid';

// QR Code interfaces
export interface QRCode {
  id: string;
  organization_id: string;
  name: string;
  title: string;
  description?: string;
  qr_code_data: string;
  qr_code_url: string;
  reward_type: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  reward_value?: number;
  reward_description?: string;
  target_segments?: string[];
  terms_conditions?: string;
  redemption_limit?: number;
  per_customer_limit?: number;
  applicable_stores?: string[];
  expiry_date?: Date;
  reminder_settings?: any;
  landing_page_design?: any;
  status: 'draft' | 'active' | 'paused' | 'expired' | 'archived';
  scan_count: number;
  redemption_count: number;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

export interface QRScan {
  id: string;
  qr_code_id: string;
  organization_id: string;
  customer_id?: string;
  scan_ip?: string;
  user_agent?: string;
  referrer?: string;
  device_info?: any;
  location_data?: any;
  is_redeemed: boolean;
  scan_timestamp: Date;
  created_at: Date;
  updated_at: Date;
}

export interface QRRedemption {
  id: string;
  scan_id: string;
  qr_code_id: string;
  organization_id: string;
  customer_email?: string;
  customer_phone?: string;
  customer_name?: string;
  store_id?: string;
  notes?: string;
  reward_type: string;
  reward_value: number;
  redemption_code: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  redemption_date: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateQRCodeData {
  organization_id: string;
  name: string;
  title: string;
  description?: string;
  reward_type: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  reward_value?: number;
  reward_description?: string;
  target_segments?: string[];
  terms_conditions?: string;
  redemption_limit?: number;
  per_customer_limit?: number;
  applicable_stores?: string[];
  expiry_date?: Date;
  reminder_settings?: any;
  landing_page_design?: any;
  created_by?: string;
  status?: 'draft' | 'active' | 'paused' | 'expired' | 'archived';
}

export interface QRCodeAnalytics {
  total_scans: number;
  total_redemptions: number;
  conversion_rate: number;
  scans_by_date: Array<{ date: string; count: number }>;
  redemptions_by_date: Array<{ date: string; count: number }>;
  device_breakdown: Array<{ device: string; count: number }>;
  location_breakdown: Array<{ location: string; count: number }>;
}

class QRCodeService {
  private pool: Pool;

  constructor() {
    this.pool = pool;
  }

  /**
   * Create a new QR code
   */
  async createQRCode(data: CreateQRCodeData): Promise<QRCode> {
    const client = await this.pool.connect();
    try {
      const id = uuidv4();
      const qrCodeUrl = this.generateQRCodeUrl();
      const qrCodeData = JSON.stringify({
        type: 'biz365_qr',
        id: id,
        url: qrCodeUrl,
        timestamp: new Date().toISOString()
      });

      const query = `
        INSERT INTO qr_codes (
          id, organization_id, name, title, description, qr_code_data, qr_code_url,
          reward_type, reward_value, reward_description, target_segments, terms_conditions,
          redemption_limit, per_customer_limit, applicable_stores, expiry_date,
          reminder_settings, landing_page_design, created_by, status, scan_count, redemption_count
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, 'draft', 0, 0
        )
        RETURNING *
      `;

      const values = [
        id,
        data.organization_id,
        data.name,
        data.title,
        data.description || null,
        qrCodeData,
        qrCodeUrl,
        data.reward_type,
        data.reward_value || null,
        data.reward_description || null,
        JSON.stringify(data.target_segments || ['new', 'existing']),
        data.terms_conditions || null,
        data.redemption_limit || null,
        data.per_customer_limit || 1,
        data.applicable_stores ? JSON.stringify(data.applicable_stores) : null,
        data.expiry_date || null,
        data.reminder_settings ? JSON.stringify(data.reminder_settings) : null,
        data.landing_page_design ? JSON.stringify(data.landing_page_design) : null,
        data.created_by || null
      ];

      const result = await client.query(query, values);
      return this.mapQRCodeFromDb(result.rows[0]);
    } finally {
      client.release();
    }
  }

  /**
   * Get QR codes by organization
   */
  async getQRCodesByOrganization(organizationId: string, limit: number = 50, offset: number = 0): Promise<QRCode[]> {
    const client = await this.pool.connect();
    try {
      const query = `
        SELECT * FROM qr_codes 
        WHERE organization_id = $1 
        ORDER BY created_at DESC 
        LIMIT $2 OFFSET $3
      `;
      const result = await client.query(query, [organizationId, limit, offset]);
      return result.rows.map(row => this.mapQRCodeFromDb(row));
    } finally {
      client.release();
    }
  }

  /**
   * Get QR code by ID
   */
  async getQRCodeById(id: string): Promise<QRCode | null> {
    const client = await this.pool.connect();
    try {
      const query = 'SELECT * FROM qr_codes WHERE id = $1';
      const result = await client.query(query, [id]);
      return result.rows.length > 0 ? this.mapQRCodeFromDb(result.rows[0]) : null;
    } finally {
      client.release();
    }
  }

  /**
   * Get QR code by URL
   */
  async getQRCodeByUrl(qrCodeUrl: string): Promise<QRCode | null> {
    const client = await this.pool.connect();
    try {
      const query = 'SELECT * FROM qr_codes WHERE qr_code_url = $1';
      const result = await client.query(query, [qrCodeUrl]);
      return result.rows.length > 0 ? this.mapQRCodeFromDb(result.rows[0]) : null;
    } finally {
      client.release();
    }
  }

  /**
   * Update QR code
   */
  async updateQRCode(id: string, updates: Partial<CreateQRCodeData>): Promise<QRCode | null> {
    const client = await this.pool.connect();
    try {
      const setClause = [];
      const values = [];
      let paramCount = 1;

      // Build dynamic update query
      Object.entries(updates).forEach(([key, value]) => {
        if (value !== undefined) {
          if (key === 'target_segments' || key === 'applicable_stores') {
            setClause.push(`${key} = $${paramCount}`);
            values.push(JSON.stringify(value));
          } else if (key === 'reminder_settings' || key === 'landing_page_design') {
            setClause.push(`${key} = $${paramCount}`);
            values.push(JSON.stringify(value));
          } else {
            setClause.push(`${key} = $${paramCount}`);
            values.push(value);
          }
          paramCount++;
        }
      });

      if (setClause.length === 0) {
        return await this.getQRCodeById(id);
      }

      setClause.push(`updated_at = NOW()`);
      values.push(id);

      const query = `
        UPDATE qr_codes 
        SET ${setClause.join(', ')}
        WHERE id = $${paramCount}
        RETURNING *
      `;

      const result = await client.query(query, values);
      return result.rows.length > 0 ? this.mapQRCodeFromDb(result.rows[0]) : null;
    } finally {
      client.release();
    }
  }

  /**
   * Delete QR code
   */
  async deleteQRCode(id: string): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      const query = 'DELETE FROM qr_codes WHERE id = $1';
      const result = await client.query(query, [id]);
      return (result.rowCount || 0) > 0;
    } finally {
      client.release();
    }
  }

  /**
   * Record QR code scan
   */
  async recordScan(qrCodeId: string, scanData: {
    organization_id: string;
    customer_id?: string;
    scan_ip?: string;
    user_agent?: string;
    referrer?: string;
    device_info?: any;
    location_data?: any;
  }): Promise<QRScan> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Create scan record
      const scanId = uuidv4();
      const scanQuery = `
        INSERT INTO qr_scans (
          id, qr_code_id, organization_id, customer_id, scan_ip, user_agent, referrer,
          device_info, location_data, is_redeemed, scan_timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        RETURNING *
      `;

      const scanValues = [
        scanId,
        qrCodeId,
        scanData.organization_id,
        scanData.customer_id || null,
        scanData.scan_ip || null,
        scanData.user_agent || null,
        scanData.referrer || null,
        scanData.device_info ? JSON.stringify(scanData.device_info) : null,
        scanData.location_data ? JSON.stringify(scanData.location_data) : null,
        false
      ];

      const scanResult = await client.query(scanQuery, scanValues);

      // Update scan count on QR code
      await client.query(
        'UPDATE qr_codes SET scan_count = scan_count + 1, updated_at = NOW() WHERE id = $1',
        [qrCodeId]
      );

      await client.query('COMMIT');
      return this.mapQRScanFromDb(scanResult.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Process redemption
   */
  async processRedemption(scanId: string, redemptionData: {
    qr_code_id: string;
    organization_id: string;
    customer_email?: string;
    customer_phone?: string;
    customer_name?: string;
    store_id?: string;
    notes?: string;
    reward_type: string;
    reward_value: number;
  }): Promise<QRRedemption> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Create redemption record
      const redemptionId = uuidv4();
      const redemptionCode = this.generateRedemptionCode();
      
      const redemptionQuery = `
        INSERT INTO qr_redemptions (
          id, scan_id, qr_code_id, organization_id, customer_email, customer_phone,
          customer_name, store_id, notes, reward_type, reward_value, redemption_code,
          status, redemption_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'completed', NOW())
        RETURNING *
      `;

      const redemptionValues = [
        redemptionId,
        scanId,
        redemptionData.qr_code_id,
        redemptionData.organization_id,
        redemptionData.customer_email || null,
        redemptionData.customer_phone || null,
        redemptionData.customer_name || null,
        redemptionData.store_id || null,
        redemptionData.notes || null,
        redemptionData.reward_type,
        redemptionData.reward_value,
        redemptionCode
      ];

      const redemptionResult = await client.query(redemptionQuery, redemptionValues);

      // Update scan as redeemed
      await client.query(
        'UPDATE qr_scans SET is_redeemed = true, updated_at = NOW() WHERE id = $1',
        [scanId]
      );

      // Update redemption count on QR code
      await client.query(
        'UPDATE qr_codes SET redemption_count = redemption_count + 1, updated_at = NOW() WHERE id = $1',
        [redemptionData.qr_code_id]
      );

      await client.query('COMMIT');
      return this.mapQRRedemptionFromDb(redemptionResult.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get QR code analytics
   */
  async getQRCodeAnalytics(qrCodeId: string): Promise<QRCodeAnalytics> {
    const client = await this.pool.connect();
    try {
      // Get basic stats
      const statsQuery = `
        SELECT 
          (SELECT COUNT(*) FROM qr_scans WHERE qr_code_id = $1) as total_scans,
          (SELECT COUNT(*) FROM qr_redemptions WHERE qr_code_id = $1) as total_redemptions
      `;
      const statsResult = await client.query(statsQuery, [qrCodeId]);
      const stats = statsResult.rows[0];

      const conversionRate = stats.total_scans > 0 
        ? (stats.total_redemptions / stats.total_scans) * 100 
        : 0;

      // Get scans by date (last 30 days)
      const scansByDateQuery = `
        SELECT DATE(scan_timestamp) as date, COUNT(*) as count
        FROM qr_scans 
        WHERE qr_code_id = $1 
        AND scan_timestamp >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(scan_timestamp)
        ORDER BY date
      `;
      const scansByDateResult = await client.query(scansByDateQuery, [qrCodeId]);

      // Get redemptions by date (last 30 days)
      const redemptionsByDateQuery = `
        SELECT DATE(redemption_date) as date, COUNT(*) as count
        FROM qr_redemptions 
        WHERE qr_code_id = $1 
        AND redemption_date >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(redemption_date)
        ORDER BY date
      `;
      const redemptionsByDateResult = await client.query(redemptionsByDateQuery, [qrCodeId]);

      // Get device breakdown
      const deviceBreakdownQuery = `
        SELECT 
          CASE 
            WHEN device_info->>'os' IS NOT NULL THEN device_info->>'os'
            ELSE 'Unknown'
          END as device,
          COUNT(*) as count
        FROM qr_scans 
        WHERE qr_code_id = $1 
        GROUP BY device_info->>'os'
        ORDER BY count DESC
      `;
      const deviceBreakdownResult = await client.query(deviceBreakdownQuery, [qrCodeId]);

      return {
        total_scans: parseInt(stats.total_scans),
        total_redemptions: parseInt(stats.total_redemptions),
        conversion_rate: Math.round(conversionRate * 100) / 100,
        scans_by_date: scansByDateResult.rows,
        redemptions_by_date: redemptionsByDateResult.rows,
        device_breakdown: deviceBreakdownResult.rows,
        location_breakdown: [] // TODO: Implement location analytics
      };
    } finally {
      client.release();
    }
  }

  /**
   * Generate unique QR code URL
   */
  private generateQRCodeUrl(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Generate redemption code
   */
  private generateRedemptionCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Map database row to QRCode interface
   */
  private mapQRCodeFromDb(row: any): QRCode {
    return {
      id: row.id,
      organization_id: row.organization_id,
      name: row.name,
      title: row.title,
      description: row.description,
      qr_code_data: row.qr_code_data,
      qr_code_url: row.qr_code_url,
      reward_type: row.reward_type,
      reward_value: row.reward_value ? parseFloat(row.reward_value) : undefined,
      reward_description: row.reward_description,
      target_segments: row.target_segments ? JSON.parse(row.target_segments) : undefined,
      terms_conditions: row.terms_conditions,
      redemption_limit: row.redemption_limit,
      per_customer_limit: row.per_customer_limit,
      applicable_stores: row.applicable_stores ? JSON.parse(row.applicable_stores) : undefined,
      expiry_date: row.expiry_date,
      reminder_settings: row.reminder_settings ? JSON.parse(row.reminder_settings) : undefined,
      landing_page_design: row.landing_page_design ? JSON.parse(row.landing_page_design) : undefined,
      status: row.status,
      scan_count: row.scan_count,
      redemption_count: row.redemption_count,
      created_by: row.created_by,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }

  /**
   * Map database row to QRScan interface
   */
  private mapQRScanFromDb(row: any): QRScan {
    return {
      id: row.id,
      qr_code_id: row.qr_code_id,
      organization_id: row.organization_id,
      customer_id: row.customer_id,
      scan_ip: row.scan_ip,
      user_agent: row.user_agent,
      referrer: row.referrer,
      device_info: row.device_info ? JSON.parse(row.device_info) : undefined,
      location_data: row.location_data ? JSON.parse(row.location_data) : undefined,
      is_redeemed: row.is_redeemed,
      scan_timestamp: row.scan_timestamp,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }

  /**
   * Map database row to QRRedemption interface
   */
  private mapQRRedemptionFromDb(row: any): QRRedemption {
    return {
      id: row.id,
      scan_id: row.scan_id,
      qr_code_id: row.qr_code_id,
      organization_id: row.organization_id,
      customer_email: row.customer_email,
      customer_phone: row.customer_phone,
      customer_name: row.customer_name,
      store_id: row.store_id,
      notes: row.notes,
      reward_type: row.reward_type,
      reward_value: parseFloat(row.reward_value),
      redemption_code: row.redemption_code,
      status: row.status,
      redemption_date: row.redemption_date,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }
}

export default new QRCodeService();

/**
 * Loyalty Engine Service
 * POS-Driven, Mobile-Number Keyed Loyalty System
 */

import { pool } from '../db/pg';
import { normalizeToE164, isValidE164 } from '../utils/phoneUtils';
import crypto from 'crypto';

interface LoyaltyRule {
  id?: string;
  organizationId: string;
  vendorId?: string;
  ruleType?: string;
  ratioSpend: number;
  ratioPoints: number;
  currency?: string;
  activeFrom?: Date;
  activeUntil?: Date;
  version?: number;
  description?: string;
  createdBy?: string;
}

interface POSSale {
  organizationId: string;
  vendorId?: string;
  receiptId: string;
  customerMobile: string;
  amount: number;
  currency: string;
  posVendor?: string;
  posTimestamp?: Date;
  metadata?: any;
}

interface LedgerEntry {
  organizationId: string;
  vendorId?: string;
  customerId: string;
  customerMobile: string;
  transactionType: string;
  points: number;
  source: string;
  receiptId?: string;
  posVendor?: string;
  amount?: number;
  currency?: string;
  ruleId?: string;
  ruleVersion?: number;
  ruleSnapshot?: any;
  notes?: string;
  relatedTransactionId?: string;
  metadata?: any;
  transactionDate?: Date;
}

export class LoyaltyService {
  
  /**
   * Process POS sale and award loyalty points
   * Core POS → Loyalty pipeline
   */
  static async processPOSSale(saleData: POSSale): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      console.log('[Loyalty] Processing POS sale:', {
        receiptId: saleData.receiptId,
        mobile: saleData.customerMobile.substring(0, 6) + '...',
        amount: saleData.amount
      });

      // 1. Normalize mobile number to E.164
      const e164Mobile = normalizeToE164(saleData.customerMobile);
      if (!e164Mobile) {
        throw new Error(`Invalid mobile number format: ${saleData.customerMobile}`);
      }

      // 2. Check idempotency - has this receipt already been processed?
      const existingEntry = await client.query(`
        SELECT id FROM app.loyalty_ledger
        WHERE organization_id = $1 AND receipt_id = $2 AND vendor_id = $3
      `, [saleData.organizationId, saleData.receiptId, saleData.vendorId || null]);

      if (existingEntry.rows.length > 0) {
        console.log('[Loyalty] Receipt already processed (idempotent):', saleData.receiptId);
        await client.query('COMMIT');
        return {
          success: true,
          message: 'Receipt already processed',
          duplicate: true,
          ledgerEntryId: existingEntry.rows[0].id
        };
      }

      // 3. Match mobile to customer
      const customerResult = await client.query(`
        SELECT id, firstname, lastname, organization_id
        FROM app.customers
        WHERE organization_id = $1 
        AND (phone = $2 OR whatsapp_number = $2)
        AND deleted_at IS NULL
        LIMIT 1
      `, [saleData.organizationId, e164Mobile]);

      let customerId: string;
      
      if (customerResult.rows.length === 0) {
        // Unknown customer - create stub or queue for manual matching
        console.warn('[Loyalty] Unknown customer mobile:', e164Mobile);
        
        // Queue for manual matching
        await client.query(`
          INSERT INTO app.loyalty_pos_queue (
            organization_id, vendor_id, receipt_id, customer_mobile,
            amount, currency, pos_vendor, pos_timestamp, status, raw_data
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'unknown_customer', $9)
        `, [
          saleData.organizationId,
          saleData.vendorId || null,
          saleData.receiptId,
          e164Mobile,
          saleData.amount,
          saleData.currency,
          saleData.posVendor || 'unknown',
          saleData.posTimestamp || new Date(),
          JSON.stringify(saleData)
        ]);

        await client.query('COMMIT');
        return {
          success: false,
          message: 'Customer not found - queued for manual matching',
          queued: true,
          mobile: e164Mobile
        };
      }

      customerId = customerResult.rows[0].id;
      console.log('[Loyalty] Customer matched:', { customerId, mobile: e164Mobile });

      // 4. Get active earning rule
      const rule = await this.getActiveRule(saleData.organizationId, saleData.vendorId);
      if (!rule) {
        throw new Error('No active loyalty rule found');
      }

      // 5. Compute points
      const points = this.computePoints(saleData.amount, rule);
      console.log('[Loyalty] Points computed:', { amount: saleData.amount, points, rule: rule.description });

      // 6. Create ledger entry
      const ledgerEntry: LedgerEntry = {
        organizationId: saleData.organizationId,
        vendorId: saleData.vendorId,
        customerId,
        customerMobile: e164Mobile,
        transactionType: 'earn',
        points,
        source: 'pos',
        receiptId: saleData.receiptId,
        posVendor: saleData.posVendor,
        amount: saleData.amount,
        currency: saleData.currency,
        ruleId: rule.id,
        ruleVersion: rule.version,
        ruleSnapshot: {
          ratioSpend: rule.ratio_spend,
          ratioPoints: rule.ratio_points,
          currency: rule.currency,
          description: rule.description
        },
        transactionDate: saleData.posTimestamp || new Date(),
        metadata: saleData.metadata
      };

      const ledgerResult = await this.createLedgerEntry(ledgerEntry);

      // 7. Update customer balance
      await this.updateBalance(
        customerId,
        saleData.organizationId,
        saleData.vendorId,
        e164Mobile,
        points,
        'earn'
      );

      // 8. Mark POS queue entry as completed (if exists)
      await client.query(`
        UPDATE app.loyalty_pos_queue
        SET status = 'completed', processed_at = NOW()
        WHERE organization_id = $1 AND receipt_id = $2
      `, [saleData.organizationId, saleData.receiptId]);

      await client.query('COMMIT');

      console.log('[Loyalty] POS sale processed successfully:', {
        receiptId: saleData.receiptId,
        customerId,
        points,
        ledgerEntryId: ledgerResult.id
      });

      return {
        success: true,
        message: 'Loyalty points awarded',
        ledgerEntryId: ledgerResult.id,
        customerId,
        points,
        balance: await this.getBalance(customerId, saleData.organizationId, saleData.vendorId)
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('[Loyalty] Error processing POS sale:', error);
      
      // Queue for retry
      try {
        await client.query(`
          INSERT INTO app.loyalty_pos_queue (
            organization_id, vendor_id, receipt_id, customer_mobile,
            amount, currency, pos_vendor, pos_timestamp, status, last_error, raw_data
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'failed', $9, $10)
          ON CONFLICT (organization_id, receipt_id, vendor_id) 
          DO UPDATE SET 
            status = 'failed',
            last_error = $9,
            retry_count = app.loyalty_pos_queue.retry_count + 1
        `, [
          saleData.organizationId,
          saleData.vendorId || null,
          saleData.receiptId,
          saleData.customerMobile,
          saleData.amount,
          saleData.currency,
          saleData.posVendor || 'unknown',
          saleData.posTimestamp || new Date(),
          error instanceof Error ? error.message : String(error),
          JSON.stringify(saleData)
        ]);
      } catch (queueError) {
        console.error('[Loyalty] Failed to queue error:', queueError);
      }

      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get active loyalty rule for organization/vendor
   */
  static async getActiveRule(organizationId: string, vendorId?: string): Promise<any> {
    // First try vendor-specific rule, then fall back to organization default
    const query = `
      SELECT *
      FROM app.loyalty_rules
      WHERE organization_id = $1
      AND (vendor_id = $2 OR (vendor_id IS NULL AND $2 IS NULL))
      AND is_active = TRUE
      AND active_from <= NOW()
      AND (active_until IS NULL OR active_until > NOW())
      ORDER BY vendor_id NULLS LAST, version DESC
      LIMIT 1
    `;

    const result = await pool.query(query, [organizationId, vendorId || null]);
    
    if (result.rows.length === 0 && vendorId) {
      // Fall back to global rule
      return this.getActiveRule(organizationId, undefined);
    }

    return result.rows[0] || null;
  }

  /**
   * Compute points based on amount and rule
   */
  static computePoints(amount: number, rule: any): number {
    const pointsEarned = (amount / rule.ratio_spend) * rule.ratio_points;
    return Math.floor(pointsEarned * 100) / 100; // Round to 2 decimals
  }

  /**
   * Create ledger entry
   */
  static async createLedgerEntry(entry: LedgerEntry): Promise<any> {
    const query = `
      INSERT INTO app.loyalty_ledger (
        organization_id, vendor_id, customer_id, customer_mobile,
        transaction_type, points, source, receipt_id, pos_vendor,
        amount, currency, rule_id, rule_version, rule_snapshot,
        notes, related_transaction_id, metadata, transaction_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *
    `;

    const values = [
      entry.organizationId,
      entry.vendorId || null,
      entry.customerId,
      entry.customerMobile,
      entry.transactionType,
      entry.points,
      entry.source,
      entry.receiptId || null,
      entry.posVendor || null,
      entry.amount || null,
      entry.currency || null,
      entry.ruleId || null,
      entry.ruleVersion || null,
      entry.ruleSnapshot ? JSON.stringify(entry.ruleSnapshot) : null,
      entry.notes || null,
      entry.relatedTransactionId || null,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.transactionDate || new Date()
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Update customer balance
   */
  static async updateBalance(
    customerId: string,
    organizationId: string,
    vendorId: string | undefined,
    customerMobile: string,
    points: number,
    transactionType: 'earn' | 'redeem'
  ): Promise<void> {
    const client = await pool.connect();
    
    try {
      // Ensure balance record exists
      await client.query(`
        INSERT INTO app.loyalty_balances (
          organization_id, vendor_id, customer_id, customer_mobile,
          current_points, lifetime_points_earned, lifetime_points_redeemed,
          first_earn_at, last_earn_at
        ) VALUES ($1, $2, $3, $4, 0, 0, 0, NOW(), NOW())
        ON CONFLICT (organization_id, customer_id, vendor_id) DO NOTHING
      `, [organizationId, vendorId || null, customerId, customerMobile]);

      // Update balance
      if (transactionType === 'earn') {
        await client.query(`
          UPDATE app.loyalty_balances
          SET 
            current_points = current_points + $1,
            lifetime_points_earned = lifetime_points_earned + $1,
            last_earn_at = NOW(),
            total_transactions = total_transactions + 1,
            updated_at = NOW()
          WHERE organization_id = $2 AND customer_id = $3 AND vendor_id = $4
        `, [points, organizationId, customerId, vendorId || null]);
      } else if (transactionType === 'redeem') {
        await client.query(`
          UPDATE app.loyalty_balances
          SET 
            current_points = current_points + $1,
            lifetime_points_redeemed = lifetime_points_redeemed + ABS($1),
            last_redeem_at = NOW(),
            total_transactions = total_transactions + 1,
            updated_at = NOW()
          WHERE organization_id = $2 AND customer_id = $3 AND vendor_id = $4
        `, [points, organizationId, customerId, vendorId || null]); // points will be negative for redeem
      }
    } finally {
      client.release();
    }
  }

  /**
   * Get customer balance
   */
  static async getBalance(
    customerId: string,
    organizationId: string,
    vendorId?: string
  ): Promise<any> {
    const query = `
      SELECT *
      FROM app.loyalty_balances
      WHERE organization_id = $1 AND customer_id = $2 AND vendor_id = $3
    `;

    const result = await pool.query(query, [organizationId, customerId, vendorId || null]);
    return result.rows[0] || null;
  }

  /**
   * Get customer balance by mobile
   */
  static async getBalanceByMobile(
    mobile: string,
    organizationId: string,
    vendorId?: string
  ): Promise<any> {
    const e164Mobile = normalizeToE164(mobile);
    if (!e164Mobile) {
      throw new Error('Invalid mobile number format');
    }

    const query = `
      SELECT lb.*, c.firstname, c.lastname, c.email
      FROM app.loyalty_balances lb
      JOIN app.customers c ON lb.customer_id = c.id
      WHERE lb.organization_id = $1 
      AND lb.customer_mobile = $2 
      AND lb.vendor_id = $3
    `;

    const result = await pool.query(query, [organizationId, e164Mobile, vendorId || null]);
    return result.rows[0] || null;
  }

  /**
   * Get loyalty ledger for customer
   */
  static async getLedger(
    customerId: string,
    organizationId: string,
    options?: {
      vendorId?: string;
      from?: Date;
      to?: Date;
      limit?: number;
      offset?: number;
    }
  ): Promise<any[]> {
    let query = `
      SELECT *
      FROM app.loyalty_ledger
      WHERE organization_id = $1 AND customer_id = $2
    `;

    const values: any[] = [organizationId, customerId];
    let paramIndex = 3;

    if (options?.vendorId) {
      query += ` AND vendor_id = $${paramIndex}`;
      values.push(options.vendorId);
      paramIndex++;
    }

    if (options?.from) {
      query += ` AND transaction_date >= $${paramIndex}`;
      values.push(options.from);
      paramIndex++;
    }

    if (options?.to) {
      query += ` AND transaction_date <= $${paramIndex}`;
      values.push(options.to);
      paramIndex++;
    }

    query += ` ORDER BY transaction_date DESC`;

    if (options?.limit) {
      query += ` LIMIT $${paramIndex}`;
      values.push(options.limit);
      paramIndex++;
    }

    if (options?.offset) {
      query += ` OFFSET $${paramIndex}`;
      values.push(options.offset);
    }

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Create or update loyalty rule (Admin)
   */
  static async createOrUpdateRule(rule: LoyaltyRule): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Deactivate old rules for this vendor/organization
      await client.query(`
        UPDATE app.loyalty_rules
        SET is_active = FALSE, active_until = NOW()
        WHERE organization_id = $1 
        AND (vendor_id = $2 OR (vendor_id IS NULL AND $2 IS NULL))
        AND is_active = TRUE
      `, [rule.organizationId, rule.vendorId || null]);

      // Get next version number
      const versionResult = await client.query(`
        SELECT COALESCE(MAX(version), 0) + 1 as next_version
        FROM app.loyalty_rules
        WHERE organization_id = $1 AND (vendor_id = $2 OR (vendor_id IS NULL AND $2 IS NULL))
      `, [rule.organizationId, rule.vendorId || null]);

      const version = versionResult.rows[0].next_version;

      // Create new rule
      const insertQuery = `
        INSERT INTO app.loyalty_rules (
          organization_id, vendor_id, rule_type, ratio_spend, ratio_points,
          currency, active_from, version, description, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `;

      const result = await client.query(insertQuery, [
        rule.organizationId,
        rule.vendorId || null,
        rule.ruleType || 'spend_to_points',
        rule.ratioSpend,
        rule.ratioPoints,
        rule.currency || 'USD',
        rule.activeFrom || new Date(),
        version,
        rule.description || `$${rule.ratioSpend} = ${rule.ratioPoints} points`,
        rule.createdBy || null
      ]);

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Process refund - revoke points proportionally
   */
  static async processRefund(
    organizationId: string,
    originalReceiptId: string,
    refundAmount: number,
    refundReceiptId: string
  ): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Find original transaction
      const originalTx = await client.query(`
        SELECT * FROM app.loyalty_ledger
        WHERE organization_id = $1 AND receipt_id = $2 AND transaction_type = 'earn'
      `, [organizationId, originalReceiptId]);

      if (originalTx.rows.length === 0) {
        throw new Error('Original transaction not found');
      }

      const original = originalTx.rows[0];
      
      // Calculate points to revoke (proportional to refund amount)
      const pointsToRevoke = (refundAmount / original.amount) * original.points;

      // Create refund ledger entry
      const refundEntry: LedgerEntry = {
        organizationId,
        vendorId: original.vendor_id,
        customerId: original.customer_id,
        customerMobile: original.customer_mobile,
        transactionType: 'refund',
        points: -pointsToRevoke,
        source: 'pos',
        receiptId: refundReceiptId,
        amount: refundAmount,
        currency: original.currency,
        relatedTransactionId: original.id,
        notes: `Refund for receipt ${originalReceiptId}`
      };

      const ledgerResult = await this.createLedgerEntry(refundEntry);

      // Update balance
      await this.updateBalance(
        original.customer_id,
        organizationId,
        original.vendor_id,
        original.customer_mobile,
        -pointsToRevoke,
        'redeem'
      );

      await client.query('COMMIT');

      return {
        success: true,
        message: 'Points revoked for refund',
        ledgerEntryId: ledgerResult.id,
        pointsRevoked: pointsToRevoke
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get loyalty analytics for organization/vendor
   */
  static async getAnalytics(
    organizationId: string,
    vendorId?: string,
    from?: Date,
    to?: Date
  ): Promise<any> {
    let query = `
      SELECT 
        COUNT(DISTINCT customer_id) as unique_customers,
        COUNT(*) as total_transactions,
        SUM(CASE WHEN transaction_type = 'earn' THEN points ELSE 0 END) as total_points_issued,
        SUM(CASE WHEN transaction_type = 'redeem' THEN ABS(points) ELSE 0 END) as total_points_redeemed,
        SUM(CASE WHEN transaction_type = 'earn' THEN amount ELSE 0 END) as total_spend,
        AVG(CASE WHEN transaction_type = 'earn' THEN points ELSE NULL END) as avg_points_per_transaction,
        AVG(CASE WHEN transaction_type = 'earn' THEN amount ELSE NULL END) as avg_transaction_amount
      FROM app.loyalty_ledger
      WHERE organization_id = $1
    `;

    const values: any[] = [organizationId];
    let paramIndex = 2;

    if (vendorId) {
      query += ` AND vendor_id = $${paramIndex}`;
      values.push(vendorId);
      paramIndex++;
    }

    if (from) {
      query += ` AND transaction_date >= $${paramIndex}`;
      values.push(from);
      paramIndex++;
    }

    if (to) {
      query += ` AND transaction_date <= $${paramIndex}`;
      values.push(to);
    }

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Get top customers by points
   */
  static async getTopCustomers(
    organizationId: string,
    vendorId?: string,
    limit: number = 10
  ): Promise<any[]> {
    const query = `
      SELECT 
        lb.*,
        c.firstname,
        c.lastname,
        c.email,
        c.customer_tier
      FROM app.loyalty_balances lb
      JOIN app.customers c ON lb.customer_id = c.id
      WHERE lb.organization_id = $1
      AND (lb.vendor_id = $2 OR $2 IS NULL)
      ORDER BY lb.lifetime_points_earned DESC
      LIMIT $3
    `;

    const result = await pool.query(query, [organizationId, vendorId || null, limit]);
    return result.rows;
  }
}

export default LoyaltyService;
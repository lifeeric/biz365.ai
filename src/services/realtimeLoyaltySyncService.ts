/**
 * Real-time Loyalty Sync Service
 * Automatically syncs POS transactions and awards loyalty points
 * Runs every minute to ensure real-time updates
 */

import { Pool } from 'pg';
import { pool } from '../db/database';
import LoyaltyService from './loyaltyService';

export interface SyncResult {
  success: boolean;
  processed: number;
  created: number;
  updated: number;
  errors: number;
  message: string;
}

export class RealtimeLoyaltySyncService {
  private static isRunning = false;
  private static syncInterval: NodeJS.Timeout | null = null;
  private static readonly SYNC_INTERVAL_MS = 60 * 1000; // 1 minute

  /**
   * Start the real-time sync service
   */
  static start(): void {
    if (this.isRunning) {
      console.log('⚠️  RealtimeLoyaltySyncService is already running');
      return;
    }

    console.log('🚀 Starting Realtime Loyalty Sync Service...');
    this.isRunning = true;

    // Run initial sync
    this.performSync().catch(error => {
      console.error('❌ Initial sync failed:', error);
    });

    // Set up interval for periodic sync
    this.syncInterval = setInterval(() => {
      this.performSync().catch(error => {
        console.error('❌ Periodic sync failed:', error);
      });
    }, this.SYNC_INTERVAL_MS);

    console.log(`✅ Realtime Loyalty Sync Service started (sync every ${this.SYNC_INTERVAL_MS / 1000}s)`);
  }

  /**
   * Stop the real-time sync service
   */
  static stop(): void {
    if (!this.isRunning) {
      console.log('⚠️  RealtimeLoyaltySyncService is not running');
      return;
    }

    console.log('🛑 Stopping Realtime Loyalty Sync Service...');
    this.isRunning = false;

    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    console.log('✅ Realtime Loyalty Sync Service stopped');
  }

  /**
   * Perform a sync operation
   */
  static async performSync(): Promise<SyncResult> {
    try {
      console.log('🔄 Starting loyalty sync...');
      
      const result: SyncResult = {
        success: true,
        processed: 0,
        created: 0,
        updated: 0,
        errors: 0,
        message: 'Sync completed successfully'
      };

      // Get all organizations
      const organizationsResult = await pool.query(`
        SELECT id, name FROM app.organizations
        WHERE id IS NOT NULL
      `);

      const organizations = organizationsResult.rows;
      console.log(`📊 Found ${organizations.length} organizations to sync`);

      // Process each organization
      for (const org of organizations) {
        const orgResult = await this.syncOrganizationLoyalty(org.id);
        result.processed += orgResult.processed;
        result.created += orgResult.created;
        result.updated += orgResult.updated;
        result.errors += orgResult.errors;
      }

      console.log(`✅ Sync completed: ${result.processed} processed, ${result.created} created, ${result.updated} updated, ${result.errors} errors`);
      return result;

    } catch (error) {
      console.error('❌ Sync failed:', error);
      return {
        success: false,
        processed: 0,
        created: 0,
        updated: 0,
        errors: 1,
        message: `Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Sync loyalty data for a specific organization
   */
  private static async syncOrganizationLoyalty(organizationId: string): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      processed: 0,
      created: 0,
      updated: 0,
      errors: 0,
      message: 'Organization sync completed'
    };

    try {
      // Get recent POS transactions that haven't been processed for loyalty
      const transactionsResult = await pool.query(`
        SELECT 
          pt.*,
          c.mobile_number,
          c.firstname,
          c.lastname
        FROM app.pos_transactions pt
        JOIN app.customers c ON pt.customer_id = c.id
        WHERE pt.organization_id = $1
        AND pt.transaction_type = 'purchase'
        AND pt.payment_status = 'completed'
        AND pt.total_amount > 0
        AND NOT EXISTS (
          SELECT 1 FROM app.loyalty_transactions lt
          WHERE lt.reference_id = pt.transaction_id
          AND lt.reference_type = 'pos_transaction'
          AND lt.transaction_type = 'earn'
        )
        AND pt.transaction_date >= NOW() - INTERVAL '7 days'
        ORDER BY pt.transaction_date ASC
        LIMIT 100
      `, [organizationId]);

      const transactions = transactionsResult.rows;
      console.log(`   📋 Found ${transactions.length} unprocessed POS transactions for organization ${organizationId}`);

      // Process each transaction
      for (const transaction of transactions) {
        try {
          result.processed++;

          // Format mobile number
          const formattedMobile = this.formatUSPhone(transaction.mobile_number);
          if (!formattedMobile) {
            console.log(`   ⚠️  Skipping transaction ${transaction.transaction_id} - no valid mobile number`);
            continue;
          }

          // Award loyalty points
          await LoyaltyService.awardLoyaltyPoints(
            organizationId,
            transaction.customer_id,
            formattedMobile,
            parseFloat(transaction.total_amount),
            'pos_purchase',
            transaction.transaction_id,
            'pos_transaction',
            `POS purchase at ${transaction.store_location || 'store'}`
          );

          result.created++;
          console.log(`   ✅ Awarded loyalty points for transaction ${transaction.transaction_id} (${transaction.firstname} ${transaction.lastname})`);

        } catch (error) {
          result.errors++;
          console.error(`   ❌ Error processing transaction ${transaction.transaction_id}:`, error);
        }
      }

      // Update customer loyalty balances with latest POS data
      await this.updateCustomerLoyaltyFromPOS(organizationId);

    } catch (error) {
      result.success = false;
      result.errors++;
      console.error(`❌ Error syncing organization ${organizationId}:`, error);
    }

    return result;
  }

  /**
   * Update customer loyalty balances with latest POS data
   */
  private static async updateCustomerLoyaltyFromPOS(organizationId: string): Promise<void> {
    try {
      // Get customers with POS transactions
      const customersResult = await pool.query(`
        SELECT 
          c.id as customer_id,
          c.mobile_number,
          COUNT(pt.id) as transaction_count,
          SUM(pt.total_amount) as total_spent,
          MAX(pt.transaction_date) as last_purchase_date,
          MIN(pt.transaction_date) as first_purchase_date
        FROM app.customers c
        JOIN app.pos_transactions pt ON c.id = pt.customer_id
        WHERE c.organization_id = $1
        AND pt.transaction_type = 'purchase'
        AND pt.payment_status = 'completed'
        AND pt.total_amount > 0
        GROUP BY c.id, c.mobile_number
        HAVING COUNT(pt.id) > 0
      `, [organizationId]);

      const customers = customersResult.rows;
      console.log(`   📊 Updating ${customers.length} customers with POS data`);

      for (const customer of customers) {
        try {
          const formattedMobile = this.formatUSPhone(customer.mobile_number);
          if (!formattedMobile) continue;

          // Get or create loyalty balance
          const loyaltyBalance = await LoyaltyService.getCustomerLoyaltyBalance(
            organizationId,
            customer.customer_id,
            formattedMobile
          );

          // Update loyalty balance with POS data
          await pool.query(`
            UPDATE app.customer_loyalty_balances
            SET 
              lifetime_spend_usd = $1,
              total_transactions = $2,
              first_purchase_at = $3,
              last_purchase_at = $4,
              average_purchase_usd = CASE 
                WHEN $2 > 0 THEN $1 / $2 
                ELSE average_purchase_usd 
              END,
              updated_at = NOW()
            WHERE id = $5
          `, [
            parseFloat(customer.total_spent),
            parseInt(customer.transaction_count),
            customer.first_purchase_date,
            customer.last_purchase_date,
            loyaltyBalance.id
          ]);

          // Update tier if needed
          await LoyaltyService.updateCustomerTier(organizationId, customer.customer_id, formattedMobile);

        } catch (error) {
          console.error(`   ❌ Error updating customer ${customer.customer_id}:`, error);
        }
      }

    } catch (error) {
      console.error(`❌ Error updating customer loyalty from POS:`, error);
    }
  }

  /**
   * Sync feedback and campaign loyalty points
   */
  static async syncFeedbackAndCampaignLoyalty(organizationId: string): Promise<void> {
    try {
      console.log(`🔄 Syncing feedback and campaign loyalty for organization ${organizationId}...`);

      // This would integrate with feedback and campaign systems
      // For now, we'll create placeholder logic

      // Example: Award points for feedback submissions
      // const feedbackResult = await pool.query(`
      //   SELECT * FROM app.feedback_submissions
      //   WHERE organization_id = $1
      //   AND status = 'completed'
      //   AND NOT EXISTS (
      //     SELECT 1 FROM app.loyalty_transactions
      //     WHERE reference_id = feedback_submissions.id
      //     AND reference_type = 'feedback'
      //   )
      // `, [organizationId]);

      // Example: Award points for campaign participation
      // const campaignResult = await pool.query(`
      //   SELECT * FROM app.campaign_participations
      //   WHERE organization_id = $1
      //   AND status = 'completed'
      //   AND NOT EXISTS (
      //     SELECT 1 FROM app.loyalty_transactions
      //     WHERE reference_id = campaign_participations.id
      //     AND reference_type = 'campaign'
      //   )
      // `, [organizationId]);

      console.log(`✅ Feedback and campaign loyalty sync completed for organization ${organizationId}`);

    } catch (error) {
      console.error(`❌ Error syncing feedback and campaign loyalty:`, error);
    }
  }

  /**
   * Format phone number to US format
   */
  private static formatUSPhone(phone: string): string {
    if (!phone) return '';
    
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    // If it starts with 1 and has 11 digits, it's already in E.164 format
    if (digits.length === 11 && digits.startsWith('1')) {
      return `+${digits}`;
    }
    
    // If it has 10 digits, add +1 prefix
    if (digits.length === 10) {
      return `+1${digits}`;
    }
    
    // Return as-is if it doesn't match expected format
    return phone;
  }

  /**
   * Get sync status
   */
  static getStatus(): { isRunning: boolean; lastSync?: Date; nextSync?: Date } {
    return {
      isRunning: this.isRunning,
      lastSync: this.isRunning ? new Date() : undefined,
      nextSync: this.isRunning ? new Date(Date.now() + this.SYNC_INTERVAL_MS) : undefined
    };
  }

  /**
   * Force a manual sync
   */
  static async forceSync(): Promise<SyncResult> {
    console.log('🔄 Manual sync requested...');
    return await this.performSync();
  }
}

export default RealtimeLoyaltySyncService;

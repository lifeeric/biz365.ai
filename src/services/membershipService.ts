/**
 * Membership Service
 * Handles customer membership programs (like Zomato Gold, Amazon Prime)
 */

import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';

interface MembershipPlan {
  id?: string;
  organizationId: string;
  name: string;
  description?: string;
  type: 'bundle' | 'wallet';
  price: number;
  currency?: string;
  durationDays: number;
  benefits?: any[];
  terms?: string;
  canClubWithLoyalty?: boolean;
  activationDelayHours?: number;
  redeemableLocations?: string;
  status?: string;
  themeColor?: string;
  logoUrl?: string;
  createdBy?: string;
}

interface Membership {
  id?: string;
  organizationId: string;
  planId: string;
  customerId: string;
  status?: string;
  startDate?: Date;
  endDate: Date;
  autoRenew?: boolean;
  amountPaid: number;
  currency?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  transactionId?: string;
}

export class MembershipService {
  /**
   * Create a new membership plan
   */
  static async createPlan(plan: MembershipPlan): Promise<any> {
    const query = `
      INSERT INTO app.membership_plans (
        organization_id, name, description, type, price, currency,
        duration_days, benefits, terms, can_club_with_loyalty,
        activation_delay_hours, redeemable_locations, status,
        theme_color, logo_url, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `;

    const values = [
      plan.organizationId,
      plan.name,
      plan.description || null,
      plan.type,
      plan.price,
      plan.currency || 'INR',
      plan.durationDays,
      JSON.stringify(plan.benefits || []),
      plan.terms || null,
      plan.canClubWithLoyalty || false,
      plan.activationDelayHours || 0,
      plan.redeemableLocations || 'in_store',
      plan.status || 'draft',
      plan.themeColor || null,
      plan.logoUrl || null,
      plan.createdBy || null
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Get all plans for an organization
   */
  static async getPlans(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        mp.*,
        COUNT(m.id) as member_count,
        COALESCE(SUM(m.amount_paid), 0) as total_revenue
      FROM app.membership_plans mp
      LEFT JOIN app.memberships m ON mp.id = m.plan_id AND m.status = 'active'
      WHERE mp.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      query += ` AND mp.status = $${values.length + 1}`;
      values.push(filters.status);
    }

    if (filters?.type) {
      query += ` AND mp.type = $${values.length + 1}`;
      values.push(filters.type);
    }

    query += `
      GROUP BY mp.id
      ORDER BY mp.created_at DESC
    `;

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Get a single plan by ID
   */
  static async getPlanById(planId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        mp.*,
        COUNT(m.id) as member_count,
        COALESCE(SUM(m.amount_paid), 0) as total_revenue
      FROM app.membership_plans mp
      LEFT JOIN app.memberships m ON mp.id = m.plan_id AND m.status = 'active'
      WHERE mp.id = $1 AND mp.organization_id = $2
      GROUP BY mp.id
    `;

    const result = await pool.query(query, [planId, organizationId]);
    return result.rows[0];
  }

  /**
   * Update a membership plan
   */
  static async updatePlan(planId: string, organizationId: string, updates: Partial<MembershipPlan>): Promise<any> {
    const allowedFields = [
      'name', 'description', 'price', 'duration_days', 'benefits',
      'terms', 'can_club_with_loyalty', 'activation_delay_hours',
      'redeemable_locations', 'status', 'theme_color', 'logo_url'
    ];

    const setClause: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    Object.entries(updates).forEach(([key, value]) => {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(snakeKey)) {
        setClause.push(`${snakeKey} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    });

    if (setClause.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(planId, organizationId);

    const query = `
      UPDATE app.membership_plans
      SET ${setClause.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount} AND organization_id = $${paramCount + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Activate a membership plan
   */
  static async activatePlan(planId: string, organizationId: string): Promise<any> {
    const query = `
      UPDATE app.membership_plans
      SET status = 'active', activated_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *
    `;

    const result = await pool.query(query, [planId, organizationId]);
    return result.rows[0];
  }

  /**
   * Create a new membership (customer purchases a plan)
   */
  static async createMembership(membership: Membership): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get plan details
      const planResult = await client.query(
        'SELECT * FROM app.membership_plans WHERE id = $1 AND organization_id = $2',
        [membership.planId, membership.organizationId]
      );

      if (planResult.rows.length === 0) {
        throw new Error('Membership plan not found');
      }

      const plan = planResult.rows[0];

      // Calculate end date
      const startDate = membership.startDate || new Date();
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + plan.duration_days);

      // Create membership
      const insertQuery = `
        INSERT INTO app.memberships (
          organization_id, plan_id, customer_id, status,
          start_date, end_date, auto_renew, amount_paid,
          currency, payment_method, payment_status, transaction_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;

      const membershipResult = await client.query(insertQuery, [
        membership.organizationId,
        membership.planId,
        membership.customerId,
        membership.status || 'active',
        startDate,
        endDate,
        membership.autoRenew || false,
        membership.amountPaid,
        membership.currency || 'INR',
        membership.paymentMethod || null,
        membership.paymentStatus || 'completed',
        membership.transactionId || null
      ]);

      // Create transaction record
      await client.query(`
        INSERT INTO app.membership_transactions (
          organization_id, membership_id, type, amount, currency,
          payment_method, payment_status, transaction_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        membership.organizationId,
        membershipResult.rows[0].id,
        'purchase',
        membership.amountPaid,
        membership.currency || 'INR',
        membership.paymentMethod || null,
        membership.paymentStatus || 'completed',
        membership.transactionId || null
      ]);

      await client.query('COMMIT');
      return membershipResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get memberships for an organization
   */
  static async getMemberships(organizationId: string, filters?: any): Promise<any[]> {
    let query = `
      SELECT 
        m.*,
        mp.name as plan_name,
        mp.type as plan_type,
        c.first_name,
        c.last_name,
        c.email,
        c.phone
      FROM app.memberships m
      JOIN app.membership_plans mp ON m.plan_id = mp.id
      JOIN app.customers c ON m.customer_id = c.id
      WHERE m.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (filters?.status) {
      query += ` AND m.status = $${values.length + 1}`;
      values.push(filters.status);
    }

    if (filters?.planId) {
      query += ` AND m.plan_id = $${values.length + 1}`;
      values.push(filters.planId);
    }

    if (filters?.customerId) {
      query += ` AND m.customer_id = $${values.length + 1}`;
      values.push(filters.customerId);
    }

    query += ` ORDER BY m.created_at DESC`;

    if (filters?.limit) {
      query += ` LIMIT $${values.length + 1}`;
      values.push(filters.limit);
    }

    const result = await pool.query(query, values);
    return result.rows;
  }

  /**
   * Get membership by ID
   */
  static async getMembershipById(membershipId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT 
        m.*,
        mp.name as plan_name,
        mp.type as plan_type,
        mp.benefits,
        c.first_name,
        c.last_name,
        c.email,
        c.phone
      FROM app.memberships m
      JOIN app.membership_plans mp ON m.plan_id = mp.id
      JOIN app.customers c ON m.customer_id = c.id
      WHERE m.id = $1 AND m.organization_id = $2
    `;

    const result = await pool.query(query, [membershipId, organizationId]);
    return result.rows[0];
  }

  /**
   * Redeem a benefit (enhanced integration with campaign performance)
   */
  static async redeemBenefit(
    membershipId: string,
    organizationId: string,
    benefitData: {
      benefitType: string;
      benefitDescription: string;
      discountAmount?: number;
      orderId?: string;
      location?: string;
      redeemedBy?: string;
      campaignId?: string;
      qrCodeId?: string;
      trackCampaignPerformance?: boolean;
    }
  ): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Create redemption record
      const redemptionQuery = `
        INSERT INTO app.membership_redemptions (
          organization_id, membership_id, benefit_type,
          benefit_description, discount_amount, order_id,
          location, redeemed_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;

      const redemptionResult = await client.query(redemptionQuery, [
        organizationId,
        membershipId,
        benefitData.benefitType,
        benefitData.benefitDescription,
        benefitData.discountAmount || null,
        benefitData.orderId || null,
        benefitData.location || null,
        benefitData.redeemedBy || null
      ]);

      // Update membership total_savings
      if (benefitData.discountAmount) {
        await client.query(`
          UPDATE app.memberships
          SET total_savings = total_savings + $1,
              updated_at = NOW()
          WHERE id = $2
        `, [benefitData.discountAmount, membershipId]);
      }

      // Track campaign performance if enabled
      if (benefitData.trackCampaignPerformance && benefitData.campaignId) {
        await this.trackCampaignPerformance(
          benefitData.campaignId,
          organizationId,
          benefitData.discountAmount || 0,
          benefitData.qrCodeId
        );
      }

      await client.query('COMMIT');
      return redemptionResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Track campaign performance for membership rewards
   */
  static async trackCampaignPerformance(
    campaignId: string,
    organizationId: string,
    conversionValue: number,
    qrCodeId?: string
  ): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get or create campaign performance record for today
      const today = new Date().toISOString().split('T')[0];
      
      const existingPerformance = await client.query(`
        SELECT id FROM app.campaign_performance
        WHERE campaign_id = $1 AND performance_date = $2
      `, [campaignId, today]);

      if (existingPerformance.rows.length > 0) {
        // Update existing performance record
        await client.query(`
          UPDATE app.campaign_performance
          SET converted_count = converted_count + 1
          WHERE campaign_id = $1 AND performance_date = $2
        `, [campaignId, today]);
      } else {
        // Create new performance record
        await client.query(`
          INSERT INTO app.campaign_performance (
            campaign_id, performance_date, channel,
            sent_count, delivered_count, opened_count, 
            clicked_count, converted_count
          ) VALUES ($1, $2, 'membership', 0, 0, 0, 0, 1)
        `, [campaignId, today]);
      }

      // Track campaign analytics event
      await client.query(`
        INSERT INTO app.campaign_analytics (
          campaign_id, event_type, event_data, organization_id
        ) VALUES ($1, $2, $3, $4)
      `, [
        campaignId,
        'membership_redemption',
        JSON.stringify({
          conversionValue,
          qrCodeId,
          timestamp: new Date(),
          type: 'membership_reward_redemption'
        }),
        organizationId
      ]);

      await client.query('COMMIT');
      return { success: true, message: 'Campaign performance tracked' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get membership analytics with campaign performance
   */
  static async getMembershipAnalyticsWithCampaigns(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    const query = `
      SELECT 
        -- Membership analytics
        COUNT(DISTINCT m.id) as total_members,
        COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END) as active_members,
        COUNT(DISTINCT mp.id) as total_plans,
        COALESCE(SUM(m.amount_paid), 0) as total_revenue,
        COALESCE(AVG(m.amount_paid), 0) as avg_lifetime_value,
        COALESCE(SUM(m.total_savings), 0) as total_savings_provided,
        COUNT(DISTINCT mr.id) as total_redemptions,
        
        -- Campaign performance integration
        COUNT(DISTINCT cp.campaign_id) as campaigns_with_membership_tracking,
        COALESCE(SUM(cp.converted_count), 0) as campaign_conversions,
        COALESCE(AVG(cp.converted_count), 0) as avg_conversions_per_campaign,
        
        -- QR code integration
        COUNT(DISTINCT qr.id) as qr_codes_with_membership,
        COUNT(DISTINCT qs.id) as qr_scans_from_members,
        
        -- Renewal rate calculation
        ROUND(
          COUNT(DISTINCT CASE WHEN m.status = 'active' AND m.end_date < NOW() + INTERVAL '14 days' THEN m.id END)::DECIMAL /
          NULLIF(COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END), 0) * 100,
          2
        ) as renewal_rate
      FROM app.membership_plans mp
      LEFT JOIN app.memberships m ON mp.id = m.plan_id
      LEFT JOIN app.membership_redemptions mr ON m.id = mr.membership_id
      LEFT JOIN app.campaign_performance cp ON cp.campaign_id IN (
        SELECT id FROM app.campaigns WHERE organization_id = $1
      )
      LEFT JOIN app.qr_codes qr ON qr.organization_id = $1 
        AND qr.settings->'membershipIntegration'->>'enabled' = 'true'
      LEFT JOIN app.qr_scans qs ON qr.id = qs.qr_code_id
      WHERE mp.organization_id = $1
    `;

    const result = await pool.query(query, [organizationId]);
    return result.rows[0];
  }

  /**
   * Create membership plan with campaign integration
   */
  static async createPlanWithCampaign(plan: MembershipPlan & { campaignId?: string; qrCodeId?: string }): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Create the membership plan
      const planResult = await this.createPlan(plan);

      // Link to campaign if provided
      if (plan.campaignId) {
        await client.query(`
          INSERT INTO app.campaign_analytics (
            campaign_id, event_type, event_data, organization_id
          ) VALUES ($1, $2, $3, $4)
        `, [
          plan.campaignId,
          'membership_plan_created',
          JSON.stringify({
            planId: planResult.id,
            planName: plan.name,
            planType: plan.type,
            price: plan.price,
            qrCodeId: plan.qrCodeId,
            timestamp: new Date()
          }),
          plan.organizationId
        ]);
      }

      // Link to QR code if provided
      if (plan.qrCodeId) {
        await client.query(`
          UPDATE app.qr_codes
          SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            '{membershipIntegration,enabled}',
            'true'::jsonb
          ) || jsonb_build_object(
            'membershipIntegration',
            COALESCE(settings->'membershipIntegration', '{}'::jsonb) || 
            jsonb_build_object('membershipPlanId', $1, 'enabled', true)
          )
          WHERE id = $2 AND organization_id = $3
        `, [planResult.id, plan.qrCodeId, plan.organizationId]);
      }

      await client.query('COMMIT');
      return planResult;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get analytics for membership program
   */
  static async getAnalytics(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    const query = `
      SELECT 
        COUNT(DISTINCT m.id) as total_members,
        COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END) as active_members,
        COUNT(DISTINCT mp.id) as total_plans,
        COALESCE(SUM(m.amount_paid), 0) as total_revenue,
        COALESCE(AVG(m.amount_paid), 0) as avg_lifetime_value,
        COALESCE(SUM(m.total_savings), 0) as total_savings_provided,
        COUNT(DISTINCT mr.id) as total_redemptions,
        ROUND(
          COUNT(DISTINCT CASE WHEN m.status = 'active' AND m.end_date < NOW() + INTERVAL '14 days' THEN m.id END)::DECIMAL /
          NULLIF(COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END), 0) * 100,
          2
        ) as renewal_rate
      FROM app.membership_plans mp
      LEFT JOIN app.memberships m ON mp.id = m.plan_id
      LEFT JOIN app.membership_redemptions mr ON m.id = mr.membership_id
      WHERE mp.organization_id = $1
    `;

    const values: any[] = [organizationId];

    if (dateRange) {
      // Add date filters if needed
    }

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  /**
   * Cancel a membership
   */
  static async cancelMembership(
    membershipId: string,
    organizationId: string,
    reason?: string
  ): Promise<any> {
    const query = `
      UPDATE app.memberships
      SET status = 'cancelled',
          cancelled_at = NOW(),
          cancellation_reason = $1,
          updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *
    `;

    const result = await pool.query(query, [reason || null, membershipId, organizationId]);
    return result.rows[0];
  }

  /**
   * Renew a membership
   */
  static async renewMembership(
    membershipId: string,
    organizationId: string,
    paymentData: {
      amountPaid: number;
      paymentMethod?: string;
      transactionId?: string;
    }
  ): Promise<any> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get current membership
      const membershipResult = await client.query(
        'SELECT * FROM app.memberships WHERE id = $1 AND organization_id = $2',
        [membershipId, organizationId]
      );

      if (membershipResult.rows.length === 0) {
        throw new Error('Membership not found');
      }

      const membership = membershipResult.rows[0];

      // Get plan details
      const planResult = await client.query(
        'SELECT * FROM app.membership_plans WHERE id = $1',
        [membership.plan_id]
      );

      const plan = planResult.rows[0];

      // Calculate new end date
      const newEndDate = new Date(membership.end_date);
      newEndDate.setDate(newEndDate.getDate() + plan.duration_days);

      // Update membership
      await client.query(`
        UPDATE app.memberships
        SET end_date = $1,
            status = 'active',
            amount_paid = amount_paid + $2,
            updated_at = NOW()
        WHERE id = $3
      `, [newEndDate, paymentData.amountPaid, membershipId]);

      // Create transaction record
      await client.query(`
        INSERT INTO app.membership_transactions (
          organization_id, membership_id, type, amount,
          payment_method, payment_status, transaction_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        organizationId,
        membershipId,
        'renewal',
        paymentData.amountPaid,
        paymentData.paymentMethod || null,
        'completed',
        paymentData.transactionId || null
      ]);

      await client.query('COMMIT');

      // Return updated membership
      const updatedResult = await pool.query(
        'SELECT * FROM app.memberships WHERE id = $1',
        [membershipId]
      );

      return updatedResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

export default MembershipService;


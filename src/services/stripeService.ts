import Stripe from 'stripe';
import { pool } from '../db/pg';

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-11-20.acacia',
});

export interface CreateCheckoutSessionParams {
  organizationId: string;
  userId: string;
  planId: string;
  billingCycle: 'monthly' | 'yearly';
  successUrl: string;
  cancelUrl: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  features: string[];
  limits: {
    customers?: number;
    campaigns?: number;
    smsPerMonth?: number;
    emailPerMonth?: number;
    whatsappPerMonth?: number;
  };
  stripePriceIdMonthly?: string;
  stripePriceIdYearly?: string;
}

export class StripeService {
  /**
   * Get all available subscription plans
   */
  static async getPlans(): Promise<SubscriptionPlan[]> {
    const result = await pool.query(`
      SELECT 
        id,
        name,
        description,
        price_monthly,
        price_yearly,
        max_users,
        max_nfc_tags,
        max_customers,
        features,
        is_active
      FROM app.billing_plans
      WHERE is_active = true
      ORDER BY price_monthly ASC
    `);

    return result.rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      monthlyPrice: parseFloat(row.price_monthly),
      yearlyPrice: parseFloat(row.price_yearly),
      currency: 'USD',
      features: row.features ? Object.keys(row.features).filter(k => row.features[k] === true) : [],
      limits: {
        customers: row.max_customers,
        users: row.max_users,
        nfcTags: row.max_nfc_tags,
      },
      stripePriceIdMonthly: row.stripe_price_id_monthly,
      stripePriceIdYearly: row.stripe_price_id_yearly,
    }));
  }

  /**
   * Create Stripe checkout session
   */
  static async createCheckoutSession(params: CreateCheckoutSessionParams): Promise<Stripe.Checkout.Session> {
    const { organizationId, userId, planId, billingCycle, successUrl, cancelUrl } = params;

    // Get plan details
    const planResult = await pool.query(`
      SELECT 
        id,
        name,
        description,
        price_monthly,
        price_yearly
      FROM app.billing_plans
      WHERE id = $1 AND is_active = true
    `, [planId]);

    if (planResult.rows.length === 0) {
      throw new Error('Plan not found');
    }

    const plan = planResult.rows[0];
    
    // For now, we'll create a one-time payment since Stripe price IDs aren't configured yet
    // TODO: Configure Stripe price IDs in the database for recurring subscriptions
    const amount = billingCycle === 'monthly' 
      ? parseFloat(plan.price_monthly) 
      : parseFloat(plan.price_yearly);

    // Get or create Stripe customer
    const stripeCustomerId = await this.getOrCreateStripeCustomer(organizationId, userId);

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${plan.name} - ${billingCycle === 'monthly' ? 'Monthly' : 'Yearly'} Plan`,
              description: plan.description,
            },
            unit_amount: Math.round(amount * 100), // Convert to cents
          },
          quantity: 1,
        },
      ],
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl,
      metadata: {
        organizationId,
        userId,
        planId,
        billingCycle,
      },
    });

    // Save session to database
    await pool.query(`
      INSERT INTO app.payments (
        organization_id,
        user_id,
        stripe_session_id,
        stripe_customer_id,
        amount,
        currency,
        status,
        transaction_type,
        metadata,
        description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [
      organizationId,
      userId,
      session.id,
      stripeCustomerId,
      amount,
      'USD',
      'pending',
      'subscription',
      JSON.stringify({ planId, billingCycle }),
      `Subscription to ${plan.name} (${billingCycle})`,
    ]);

    return session;
  }

  /**
   * Get or create Stripe customer for organization
   */
  private static async getOrCreateStripeCustomer(organizationId: string, userId: string): Promise<string> {
    // Check if customer already exists
    const existingResult = await pool.query(`
      SELECT stripe_customer_id
      FROM app.payments
      WHERE organization_id = $1 AND stripe_customer_id IS NOT NULL
      ORDER BY created_at DESC
      LIMIT 1
    `, [organizationId]);

    if (existingResult.rows.length > 0 && existingResult.rows[0].stripe_customer_id) {
      return existingResult.rows[0].stripe_customer_id;
    }

    // Get organization and user details
    const orgResult = await pool.query(`
      SELECT o.name, o.email, u.email as user_email, u.name as user_name
      FROM app.organizations o
      LEFT JOIN app.users u ON u.id = $2
      WHERE o.id = $1
    `, [organizationId, userId]);

    if (orgResult.rows.length === 0) {
      throw new Error('Organization not found');
    }

    const org = orgResult.rows[0];

    // Create Stripe customer
    const customer = await stripe.customers.create({
      email: org.email || org.user_email,
      name: org.name || org.user_name,
      metadata: {
        organizationId,
        userId,
      },
    });

    return customer.id;
  }

  /**
   * Handle successful checkout
   */
  static async handleCheckoutSuccess(sessionId: string): Promise<void> {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent', 'customer'],
    });

    if (!session.metadata?.organizationId || !session.metadata?.planId) {
      throw new Error('Invalid session metadata');
    }

    const { organizationId, userId, planId, billingCycle } = session.metadata;

    // Update payment record
    await pool.query(`
      UPDATE app.payments
      SET 
        status = 'completed',
        stripe_payment_intent_id = $1,
        payment_method = 'card',
        updated_at = NOW()
      WHERE stripe_session_id = $2
    `, [session.payment_intent, sessionId]);

    // Calculate subscription period
    const currentPeriodStart = new Date();
    const currentPeriodEnd = new Date();
    if (billingCycle === 'monthly') {
      currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
    } else {
      currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1);
    }

    // Create or update subscription
    await pool.query(`
      INSERT INTO app.subscriptions (
        organization_id,
        plan_id,
        status,
        billing_cycle,
        current_period_start,
        current_period_end,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      ON CONFLICT (organization_id)
      DO UPDATE SET
        plan_id = EXCLUDED.plan_id,
        status = EXCLUDED.status,
        billing_cycle = EXCLUDED.billing_cycle,
        current_period_start = EXCLUDED.current_period_start,
        current_period_end = EXCLUDED.current_period_end,
        updated_at = NOW()
    `, [
      organizationId,
      planId,
      'active',
      billingCycle,
      currentPeriodStart,
      currentPeriodEnd,
    ]);
  }

  /**
   * Handle webhook events
   */
  static async handleWebhook(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutSuccess((event.data.object as Stripe.Checkout.Session).id);
        break;

      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.payment_succeeded':
        await this.handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_failed':
        await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  }

  /**
   * Handle subscription updated
   */
  private static async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    const currentPeriodEnd = new Date(subscription.current_period_end * 1000);
    const currentPeriodStart = new Date(subscription.current_period_start * 1000);

    await pool.query(`
      UPDATE app.subscriptions
      SET 
        status = $1,
        current_period_start = $2,
        current_period_end = $3,
        updated_at = NOW()
      WHERE stripe_subscription_id = $4
    `, [subscription.status, currentPeriodStart, currentPeriodEnd, subscription.id]);
  }

  /**
   * Handle subscription deleted/canceled
   */
  private static async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    await pool.query(`
      UPDATE app.subscriptions
      SET 
        status = 'canceled',
        canceled_at = NOW(),
        updated_at = NOW()
      WHERE stripe_subscription_id = $1
    `, [subscription.id]);
  }

  /**
   * Handle invoice payment succeeded
   */
  private static async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    if (!invoice.subscription) return;

    await pool.query(`
      INSERT INTO app.payment_transactions (
        payment_id,
        stripe_payment_intent_id,
        stripe_charge_id,
        amount,
        currency,
        status,
        metadata,
        created_at
      )
      SELECT 
        p.id,
        $1,
        $2,
        $3,
        $4,
        'succeeded',
        $5,
        NOW()
      FROM app.payments p
      WHERE p.stripe_subscription_id = $6
      LIMIT 1
    `, [
      invoice.payment_intent,
      invoice.charge,
      invoice.amount_paid / 100,
      invoice.currency,
      JSON.stringify({ invoiceId: invoice.id }),
      invoice.subscription,
    ]);
  }

  /**
   * Handle invoice payment failed
   */
  private static async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    if (!invoice.subscription) return;

    await pool.query(`
      INSERT INTO app.payment_transactions (
        payment_id,
        stripe_payment_intent_id,
        amount,
        currency,
        status,
        failure_code,
        failure_message,
        metadata,
        created_at
      )
      SELECT 
        p.id,
        $1,
        $2,
        $3,
        'failed',
        $4,
        $5,
        $6,
        NOW()
      FROM app.payments p
      WHERE p.stripe_subscription_id = $7
      LIMIT 1
    `, [
      invoice.payment_intent,
      invoice.amount_due / 100,
      invoice.currency,
      'payment_failed',
      'Payment failed',
      JSON.stringify({ invoiceId: invoice.id }),
      invoice.subscription,
    ]);

    // Update subscription status
    await pool.query(`
      UPDATE app.subscriptions
      SET status = 'past_due', updated_at = NOW()
      WHERE stripe_subscription_id = $1
    `, [invoice.subscription]);
  }

  /**
   * Cancel subscription
   */
  static async cancelSubscription(organizationId: string): Promise<void> {
    // Get subscription
    const result = await pool.query(`
      SELECT id, status
      FROM app.subscriptions
      WHERE organization_id = $1 AND status = 'active'
    `, [organizationId]);

    if (result.rows.length === 0) {
      throw new Error('No active subscription found');
    }

    // Update in database (mark as canceled)
    await pool.query(`
      UPDATE app.subscriptions
      SET 
        status = 'canceled',
        cancelled_at = NOW(),
        updated_at = NOW()
      WHERE organization_id = $1
    `, [organizationId]);
  }

  /**
   * Get subscription details
   */
  static async getSubscription(organizationId: string): Promise<any> {
    const result = await pool.query(`
      SELECT 
        s.*,
        bp.name as plan_name,
        bp.description as plan_description,
        bp.price_monthly,
        bp.price_yearly,
        bp.features as plan_features,
        bp.max_users,
        bp.max_customers,
        bp.max_nfc_tags
      FROM app.subscriptions s
      LEFT JOIN app.billing_plans bp ON s.plan_id = bp.id
      WHERE s.organization_id = $1
      ORDER BY s.created_at DESC
      LIMIT 1
    `, [organizationId]);

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  /**
   * Construct webhook event from request
   */
  static constructWebhookEvent(payload: string | Buffer, signature: string): Stripe.Event {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error('Stripe webhook secret not configured');
    }

    return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  }
}


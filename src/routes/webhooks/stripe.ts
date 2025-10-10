/**
 * Stripe Payment Webhook Handler
 */

import { Router, Request, Response } from 'express';
import { pool } from '../../db/pg';
import Stripe from 'stripe';

const router = Router();

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16'
});

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

/**
 * POST /webhooks/stripe - Handle Stripe webhook events
 */
router.post('/', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string;

  let event: Stripe.Event;

  try {
    // Verify webhook signature
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      webhookSecret
    );
  } catch (err) {
    console.error('⚠️ Stripe webhook signature verification failed:', err);
    return res.status(400).send(`Webhook Error: ${err instanceof Error ? err.message : 'Invalid signature'}`);
  }

  console.log('✅ Stripe webhook received:', event.type);

  try {
    // Handle different event types
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      case 'payment_intent.succeeded':
        await handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.paid':
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_failed':
        await handleInvoiceFailed(event.data.object as Stripe.Invoice);
        break;

      case 'charge.refunded':
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Error processing Stripe webhook:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// =============================================
// WEBHOOK EVENT HANDLERS
// =============================================

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  console.log('💳 Checkout completed:', session.id);

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    // Create payment record
    await client.query(`
      INSERT INTO app.payments (
        stripe_session_id, stripe_customer_id, organization_id,
        amount, currency, status, payment_method, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (stripe_session_id) DO UPDATE
      SET status = 'completed', updated_at = NOW()
    `, [
      session.id,
      session.customer,
      session.metadata?.organizationId || null,
      session.amount_total ? session.amount_total / 100 : 0,
      session.currency,
      'completed',
      session.payment_method_types?.[0] || 'card',
      JSON.stringify(session.metadata || {})
    ]);

    // If subscription, update organization
    if (session.subscription) {
      await client.query(`
        UPDATE app.organizations
        SET subscription_status = 'active',
            subscription_tier = $1,
            updated_at = NOW()
        WHERE id = $2
      `, [
        session.metadata?.plan || 'pro',
        session.metadata?.organizationId
      ]);
    }

    await client.query('COMMIT');
    console.log('✅ Checkout processed successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error handling checkout completed:', error);
    throw error;
  } finally {
    client.release();
  }
}

async function handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  console.log('✅ Payment succeeded:', paymentIntent.id);

  await pool.query(`
    INSERT INTO app.payment_transactions (
      stripe_payment_intent_id, amount, currency, status, created_at
    ) VALUES ($1, $2, $3, 'succeeded', NOW())
    ON CONFLICT (stripe_payment_intent_id) DO UPDATE
    SET status = 'succeeded', updated_at = NOW()
  `, [
    paymentIntent.id,
    paymentIntent.amount / 100,
    paymentIntent.currency
  ]);
}

async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
  console.log('❌ Payment failed:', paymentIntent.id);

  await pool.query(`
    INSERT INTO app.payment_transactions (
      stripe_payment_intent_id, amount, currency, status, error_message, created_at
    ) VALUES ($1, $2, $3, 'failed', $4, NOW())
    ON CONFLICT (stripe_payment_intent_id) DO UPDATE
    SET status = 'failed', error_message = $4, updated_at = NOW()
  `, [
    paymentIntent.id,
    paymentIntent.amount / 100,
    paymentIntent.currency,
    paymentIntent.last_payment_error?.message || 'Payment failed'
  ]);
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  console.log('🔄 Subscription updated:', subscription.id);

  await pool.query(`
    UPDATE app.organizations
    SET subscription_status = $1,
        subscription_tier = $2,
        trial_ends_at = $3,
        updated_at = NOW()
    WHERE id = $4
  `, [
    subscription.status,
    subscription.metadata?.plan || 'pro',
    subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
    subscription.metadata?.organizationId
  ]);
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  console.log('🚫 Subscription cancelled:', subscription.id);

  await pool.query(`
    UPDATE app.organizations
    SET subscription_status = 'cancelled',
        updated_at = NOW()
    WHERE id = $1
  `, [subscription.metadata?.organizationId]);
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  console.log('💰 Invoice paid:', invoice.id);

  await pool.query(`
    INSERT INTO app.invoices (
      stripe_invoice_id, organization_id, amount, currency,
      status, paid_at, created_at
    ) VALUES ($1, $2, $3, $4, 'paid', NOW(), NOW())
    ON CONFLICT (stripe_invoice_id) DO UPDATE
    SET status = 'paid', paid_at = NOW(), updated_at = NOW()
  `, [
    invoice.id,
    invoice.metadata?.organizationId || null,
    invoice.amount_paid ? invoice.amount_paid / 100 : 0,
    invoice.currency
  ]);
}

async function handleInvoiceFailed(invoice: Stripe.Invoice) {
  console.log('❌ Invoice payment failed:', invoice.id);

  await pool.query(`
    INSERT INTO app.invoices (
      stripe_invoice_id, organization_id, amount, currency,
      status, created_at
    ) VALUES ($1, $2, $3, $4, 'failed', NOW())
    ON CONFLICT (stripe_invoice_id) DO UPDATE
    SET status = 'failed', updated_at = NOW()
  `, [
    invoice.id,
    invoice.metadata?.organizationId || null,
    invoice.amount_due ? invoice.amount_due / 100 : 0,
    invoice.currency
  ]);
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  console.log('↩️ Charge refunded:', charge.id);

  await pool.query(`
    INSERT INTO app.refunds (
      stripe_charge_id, amount, currency, reason, created_at
    ) VALUES ($1, $2, $3, $4, NOW())
  `, [
    charge.id,
    charge.amount_refunded / 100,
    charge.currency,
    charge.refunds?.data?.[0]?.reason || 'requested_by_customer'
  ]);
}

export default router;

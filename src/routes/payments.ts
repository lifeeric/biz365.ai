import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { StripeService } from '../services/stripeService';
import { pool } from '../db/pg';
import express from 'express';

const router = Router();

/**
 * GET /payments/plans
 * Get all available subscription plans
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const plans = await StripeService.getPlans();
    
    res.json({
      ok: true,
      data: plans
    });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({
      error: 'Failed to get plans',
      code: 'GET_PLANS_ERROR'
    });
  }
});

/**
 * POST /payments/create-checkout-session
 * Create a Stripe checkout session
 */
router.post('/create-checkout-session', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { planId, billingCycle } = req.body;

    if (!planId) {
      return res.status(400).json({
        error: 'Plan ID is required',
        code: 'MISSING_PLAN_ID'
      });
    }

    if (!billingCycle || !['monthly', 'yearly'].includes(billingCycle)) {
      return res.status(400).json({
        error: 'Valid billing cycle is required (monthly or yearly)',
        code: 'INVALID_BILLING_CYCLE'
      });
    }

    // Get user's organization
    const userResult = await pool.query(`
      SELECT om.organization_id
      FROM app.organization_members om
      WHERE om.user_id = $1 AND om.status = 'active'
      LIMIT 1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Organization not found',
        code: 'ORGANIZATION_NOT_FOUND'
      });
    }

    const organizationId = userResult.rows[0].organization_id;

    // Create checkout session
    const session = await StripeService.createCheckoutSession({
      organizationId,
      userId,
      planId,
      billingCycle,
      successUrl: process.env.STRIPE_SUCCESS_REDIRECT_URL || 'https://app.biz365.ai/payment/success',
      cancelUrl: process.env.STRIPE_CANCEL_REDIRECT_URL || 'https://app.biz365.ai/payment/cancel',
    });

    res.json({
      ok: true,
      data: {
        sessionId: session.id,
        url: session.url
      }
    });
  } catch (error) {
    console.error('Create checkout session error:', error);
    res.status(500).json({
      error: 'Failed to create checkout session',
      code: 'CHECKOUT_SESSION_ERROR'
    });
  }
});

/**
 * GET /payments/subscription
 * Get current subscription for user's organization
 */
router.get('/subscription', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's organization
    const userResult = await pool.query(`
      SELECT om.organization_id
      FROM app.organization_members om
      WHERE om.user_id = $1 AND om.status = 'active'
      LIMIT 1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Organization not found',
        code: 'ORGANIZATION_NOT_FOUND'
      });
    }

    const organizationId = userResult.rows[0].organization_id;
    const subscription = await StripeService.getSubscription(organizationId);

    res.json({
      ok: true,
      data: subscription
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({
      error: 'Failed to get subscription',
      code: 'GET_SUBSCRIPTION_ERROR'
    });
  }
});

/**
 * POST /payments/cancel-subscription
 * Cancel current subscription
 */
router.post('/cancel-subscription', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's organization
    const userResult = await pool.query(`
      SELECT om.organization_id
      FROM app.organization_members om
      WHERE om.user_id = $1 AND om.status = 'active'
      LIMIT 1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Organization not found',
        code: 'ORGANIZATION_NOT_FOUND'
      });
    }

    const organizationId = userResult.rows[0].organization_id;
    await StripeService.cancelSubscription(organizationId);

    res.json({
      ok: true,
      message: 'Subscription canceled successfully'
    });
  } catch (error) {
    console.error('Cancel subscription error:', error);
    res.status(500).json({
      error: 'Failed to cancel subscription',
      code: 'CANCEL_SUBSCRIPTION_ERROR'
    });
  }
});

/**
 * GET /payments/history
 * Get payment history for user's organization
 */
router.get('/history', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's organization
    const userResult = await pool.query(`
      SELECT om.organization_id
      FROM app.organization_members om
      WHERE om.user_id = $1 AND om.status = 'active'
      LIMIT 1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Organization not found',
        code: 'ORGANIZATION_NOT_FOUND'
      });
    }

    const organizationId = userResult.rows[0].organization_id;

    // Get payment history
    const result = await pool.query(`
      SELECT 
        p.id,
        p.amount,
        p.currency,
        p.status,
        p.payment_method,
        p.transaction_type,
        p.description,
        p.created_at,
        p.metadata
      FROM app.payments p
      WHERE p.organization_id = $1
      ORDER BY p.created_at DESC
      LIMIT 50
    `, [organizationId]);

    res.json({
      ok: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({
      error: 'Failed to get payment history',
      code: 'PAYMENT_HISTORY_ERROR'
    });
  }
});

/**
 * POST /payments/webhook
 * Stripe webhook endpoint
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  try {
    const signature = req.headers['stripe-signature'] as string;
    
    if (!signature) {
      return res.status(400).json({
        error: 'Missing stripe-signature header'
      });
    }

    // Construct event from webhook
    const event = StripeService.constructWebhookEvent(req.body, signature);

    console.log(`Received Stripe webhook: ${event.type}`);

    // Handle the event
    await StripeService.handleWebhook(event);

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({
      error: 'Webhook processing failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /payments/checkout-success
 * Handle successful checkout redirect
 */
router.get('/checkout-success', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { session_id } = req.query;

    if (!session_id || typeof session_id !== 'string') {
      return res.status(400).json({
        error: 'Session ID is required',
        code: 'MISSING_SESSION_ID'
      });
    }

    // Process the successful checkout
    await StripeService.handleCheckoutSuccess(session_id);

    res.json({
      ok: true,
      message: 'Checkout completed successfully'
    });
  } catch (error) {
    console.error('Checkout success handler error:', error);
    res.status(500).json({
      error: 'Failed to process checkout success',
      code: 'CHECKOUT_SUCCESS_ERROR'
    });
  }
});

export default router;


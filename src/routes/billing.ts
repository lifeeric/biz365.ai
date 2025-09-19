import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { BillingService } from '../services/billingService';
import { pool } from '../db/pg';

const router = Router();

/**
 * GET /billing/status - Get subscription status for current user's organization
 */
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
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
    
    // Get subscription status
    const subscriptionStatus = await BillingService.getSubscriptionStatus(organizationId);
    const usageMetrics = await BillingService.getUsageMetrics(organizationId);
    const planLimits = await BillingService.checkPlanLimits(organizationId);

    res.json({
      ok: true,
      data: {
        subscription: subscriptionStatus,
        usage: usageMetrics,
        limits: planLimits.planLimits,
        isOverLimit: planLimits.isOverLimit,
        exceededLimits: planLimits.exceededLimits
      }
    });
  } catch (error) {
    console.error('Billing status error:', error);
    res.status(500).json({
      error: 'Failed to get billing status',
      code: 'BILLING_STATUS_ERROR'
    });
  }
});

/**
 * GET /billing/plans - Get all available billing plans
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const plans = await BillingService.getBillingPlans();
    
    res.json({
      ok: true,
      data: plans
    });
  } catch (error) {
    console.error('Get billing plans error:', error);
    res.status(500).json({
      error: 'Failed to get billing plans',
      code: 'BILLING_PLANS_ERROR'
    });
  }
});

/**
 * POST /billing/subscribe - Create a new subscription
 */
router.post('/subscribe', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { planId, billingCycle } = req.body;

    if (!planId) {
      return res.status(400).json({
        error: 'Plan ID is required',
        code: 'MISSING_PLAN_ID'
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
    
    // Create subscription
    const subscription = await BillingService.createSubscription(
      organizationId,
      planId,
      billingCycle || 'monthly'
    );

    res.json({
      ok: true,
      data: subscription
    });
  } catch (error) {
    console.error('Create subscription error:', error);
    res.status(500).json({
      error: 'Failed to create subscription',
      code: 'SUBSCRIPTION_CREATION_ERROR'
    });
  }
});

/**
 * GET /billing/usage - Get usage metrics for current user's organization
 */
router.get('/usage', authenticateToken, async (req: Request, res: Response) => {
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
    const usageMetrics = await BillingService.getUsageMetrics(organizationId);
    const planLimits = await BillingService.checkPlanLimits(organizationId);

    res.json({
      ok: true,
      data: {
        usage: usageMetrics,
        limits: planLimits.planLimits,
        isOverLimit: planLimits.isOverLimit,
        exceededLimits: planLimits.exceededLimits
      }
    });
  } catch (error) {
    console.error('Get usage error:', error);
    res.status(500).json({
      error: 'Failed to get usage metrics',
      code: 'USAGE_METRICS_ERROR'
    });
  }
});

/**
 * GET /billing/trial-status - Get trial status for current user's organization
 */
router.get('/trial-status', authenticateToken, async (req: Request, res: Response) => {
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
    const isInTrial = await BillingService.isInTrialPeriod(organizationId);
    const trialDaysRemaining = await BillingService.getTrialDaysRemaining(organizationId);

    res.json({
      ok: true,
      data: {
        isInTrial,
        trialDaysRemaining,
        trialExpired: isInTrial && trialDaysRemaining <= 0
      }
    });
  } catch (error) {
    console.error('Get trial status error:', error);
    res.status(500).json({
      error: 'Failed to get trial status',
      code: 'TRIAL_STATUS_ERROR'
    });
  }
});

/**
 * GET /billing/feature-access/:feature - Check if organization has access to a feature
 */
router.get('/feature-access/:feature', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { feature } = req.params;
    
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
    const hasAccess = await BillingService.hasFeatureAccess(organizationId, feature);

    res.json({
      ok: true,
      data: {
        feature,
        hasAccess
      }
    });
  } catch (error) {
    console.error('Check feature access error:', error);
    res.status(500).json({
      error: 'Failed to check feature access',
      code: 'FEATURE_ACCESS_ERROR'
    });
  }
});

export default router;

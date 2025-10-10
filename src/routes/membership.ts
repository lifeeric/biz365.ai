/**
 * Membership API Routes
 * Handles customer membership programs (like Zomato Gold, Amazon Prime)
 */

import { Router } from 'express';
import { MembershipService } from '../services/membershipService';

const router = Router();

// Middleware to extract organization ID from JWT token
const getOrganizationId = (req: any) => {
  return req.user?.organizationId || req.user?.organization_id;
};

/**
 * @route GET /api/membership/plans
 * @desc Get all membership plans for organization
 * @access Private
 */
router.get('/plans', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      status: req.query.status,
      type: req.query.type,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    const plans = await MembershipService.getPlans(organizationId, filters);
    res.json({ success: true, data: plans });
  } catch (error) {
    console.error('Error fetching membership plans:', error);
    res.status(500).json({ error: 'Failed to fetch membership plans' });
  }
});

/**
 * @route POST /api/membership/plans
 * @desc Create a new membership plan
 * @access Private
 */
router.post('/plans', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const planData = {
      ...req.body,
      organizationId,
      createdBy: req.user?.id
    };

    const plan = await MembershipService.createPlan(planData);
    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    console.error('Error creating membership plan:', error);
    res.status(500).json({ error: 'Failed to create membership plan' });
  }
});

/**
 * @route GET /api/membership/plans/:planId
 * @desc Get a specific membership plan
 * @access Private
 */
router.get('/plans/:planId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const plan = await MembershipService.getPlanById(req.params.planId, organizationId);
    if (!plan) {
      return res.status(404).json({ error: 'Membership plan not found' });
    }

    res.json({ success: true, data: plan });
  } catch (error) {
    console.error('Error fetching membership plan:', error);
    res.status(500).json({ error: 'Failed to fetch membership plan' });
  }
});

/**
 * @route PUT /api/membership/plans/:planId
 * @desc Update a membership plan
 * @access Private
 */
router.put('/plans/:planId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const plan = await MembershipService.updatePlan(req.params.planId, organizationId, req.body);
    if (!plan) {
      return res.status(404).json({ error: 'Membership plan not found' });
    }

    res.json({ success: true, data: plan });
  } catch (error) {
    console.error('Error updating membership plan:', error);
    res.status(500).json({ error: 'Failed to update membership plan' });
  }
});

/**
 * @route POST /api/membership/plans/:planId/activate
 * @desc Activate a membership plan
 * @access Private
 */
router.post('/plans/:planId/activate', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const plan = await MembershipService.activatePlan(req.params.planId, organizationId);
    if (!plan) {
      return res.status(404).json({ error: 'Membership plan not found' });
    }

    res.json({ success: true, data: plan });
  } catch (error) {
    console.error('Error activating membership plan:', error);
    res.status(500).json({ error: 'Failed to activate membership plan' });
  }
});

/**
 * @route GET /api/membership/members
 * @desc Get all memberships for organization
 * @access Private
 */
router.get('/members', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const filters = {
      status: req.query.status,
      planId: req.query.planId,
      customerId: req.query.customerId,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    const memberships = await MembershipService.getMemberships(organizationId, filters);
    res.json({ success: true, data: memberships });
  } catch (error) {
    console.error('Error fetching memberships:', error);
    res.status(500).json({ error: 'Failed to fetch memberships' });
  }
});

/**
 * @route POST /api/membership/members
 * @desc Create a new membership (customer purchases a plan)
 * @access Private
 */
router.post('/members', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const membershipData = {
      ...req.body,
      organizationId
    };

    const membership = await MembershipService.createMembership(membershipData);
    res.status(201).json({ success: true, data: membership });
  } catch (error) {
    console.error('Error creating membership:', error);
    res.status(500).json({ error: 'Failed to create membership' });
  }
});

/**
 * @route GET /api/membership/members/:membershipId
 * @desc Get a specific membership
 * @access Private
 */
router.get('/members/:membershipId', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const membership = await MembershipService.getMembershipById(req.params.membershipId, organizationId);
    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }

    res.json({ success: true, data: membership });
  } catch (error) {
    console.error('Error fetching membership:', error);
    res.status(500).json({ error: 'Failed to fetch membership' });
  }
});

/**
 * @route POST /api/membership/members/:membershipId/redeem
 * @desc Redeem a benefit from membership
 * @access Private
 */
router.post('/members/:membershipId/redeem', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const benefitData = {
      ...req.body,
      redeemedBy: req.user?.id
    };

    const redemption = await MembershipService.redeemBenefit(
      req.params.membershipId,
      organizationId,
      benefitData
    );

    res.json({ success: true, data: redemption });
  } catch (error) {
    console.error('Error redeeming benefit:', error);
    res.status(500).json({ error: 'Failed to redeem benefit' });
  }
});

/**
 * @route POST /api/membership/members/:membershipId/cancel
 * @desc Cancel a membership
 * @access Private
 */
router.post('/members/:membershipId/cancel', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const membership = await MembershipService.cancelMembership(
      req.params.membershipId,
      organizationId,
      req.body.reason
    );

    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }

    res.json({ success: true, data: membership });
  } catch (error) {
    console.error('Error cancelling membership:', error);
    res.status(500).json({ error: 'Failed to cancel membership' });
  }
});

/**
 * @route POST /api/membership/members/:membershipId/renew
 * @desc Renew a membership
 * @access Private
 */
router.post('/members/:membershipId/renew', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const paymentData = req.body;
    const membership = await MembershipService.renewMembership(
      req.params.membershipId,
      organizationId,
      paymentData
    );

    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }

    res.json({ success: true, data: membership });
  } catch (error) {
    console.error('Error renewing membership:', error);
    res.status(500).json({ error: 'Failed to renew membership' });
  }
});

/**
 * @route GET /api/membership/analytics
 * @desc Get membership analytics
 * @access Private
 */
router.get('/analytics', async (req: any, res: any) => {
  try {
    const organizationId = getOrganizationId(req);
    if (!organizationId) {
      return res.status(401).json({ error: 'Organization ID required' });
    }

    const dateRange = req.query.start && req.query.end ? {
      start: new Date(req.query.start),
      end: new Date(req.query.end)
    } : undefined;

    const analytics = await MembershipService.getAnalytics(organizationId, dateRange);
    res.json({ success: true, data: analytics });
  } catch (error) {
    console.error('Error fetching membership analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;

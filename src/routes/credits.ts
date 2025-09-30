import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import creditsService from '../services/creditsService';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// GET /api/credits - Get user credits
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const credits = await creditsService.getUserCredits(userId, organizationId);

    if (!credits) {
      // Initialize credits if not found
      const newCredits = await creditsService.initializeUserCredits(userId, organizationId);
      return res.json({
        success: true,
        data: newCredits
      });
    }

    res.json({
      success: true,
      data: credits
    });
  } catch (error) {
    console.error('Error in GET /api/credits:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user credits'
    });
  }
});

// GET /api/credits/summary - Get credits summary
router.get('/summary', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const summary = await creditsService.getCreditsSummary(userId, organizationId);

    if (!summary) {
      return res.status(404).json({
        success: false,
        error: 'Credits not found'
      });
    }

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Error in GET /api/credits/summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get credits summary'
    });
  }
});

// POST /api/credits/check - Check credits availability
router.post('/check', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const { requiredCredits } = req.body;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    if (!requiredCredits) {
      return res.status(400).json({
        success: false,
        error: 'Required credits not specified'
      });
    }

    const availability = await creditsService.checkCreditsAvailability(userId, organizationId, requiredCredits);

    res.json({
      success: true,
      data: availability
    });
  } catch (error) {
    console.error('Error in POST /api/credits/check:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check credits availability'
    });
  }
});

// POST /api/credits/deduct - Deduct credits
router.post('/deduct', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const { creditsToDeduct, campaignId, description } = req.body;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    if (!creditsToDeduct) {
      return res.status(400).json({
        success: false,
        error: 'Credits to deduct not specified'
      });
    }

    const balance = await creditsService.deductCredits(userId, organizationId, creditsToDeduct, campaignId, description);

    res.json({
      success: true,
      data: balance,
      message: 'Credits deducted successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/credits/deduct:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to deduct credits'
    });
  }
});

// POST /api/credits/refund - Refund credits
router.post('/refund', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const { creditsToRefund, campaignId, description } = req.body;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    if (!creditsToRefund) {
      return res.status(400).json({
        success: false,
        error: 'Credits to refund not specified'
      });
    }

    const balance = await creditsService.refundCredits(userId, organizationId, creditsToRefund, campaignId, description);

    res.json({
      success: true,
      data: balance,
      message: 'Credits refunded successfully'
    });
  } catch (error) {
    console.error('Error in POST /api/credits/refund:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to refund credits'
    });
  }
});

// GET /api/credits/transactions - Get transaction history
router.get('/transactions', async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!userId || !organizationId) {
      return res.status(401).json({
        success: false,
        error: 'User authentication required'
      });
    }

    const transactions = await creditsService.getTransactionHistory(userId, organizationId, limit, offset);

    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Error in GET /api/credits/transactions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get transaction history'
    });
  }
});

// POST /api/credits/calculate-sms - Calculate SMS credits
router.post('/calculate-sms', async (req: Request, res: Response) => {
  try {
    const { message, companyName } = req.body;

    if (!message || !companyName) {
      return res.status(400).json({
        success: false,
        error: 'Message and company name are required'
      });
    }

    const credits = creditsService.calculateSMSCredits(message, companyName);

    res.json({
      success: true,
      data: {
        message,
        companyName,
        creditsRequired: credits,
        characterCount: message.length + companyName.length + 'Dear Customer,'.length + 2 // +2 for newlines
      }
    });
  } catch (error) {
    console.error('Error in POST /api/credits/calculate-sms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate SMS credits'
    });
  }
});

// POST /api/credits/calculate-campaign - Calculate campaign credits
router.post('/calculate-campaign', async (req: Request, res: Response) => {
  try {
    const { campaignData } = req.body;

    if (!campaignData) {
      return res.status(400).json({
        success: false,
        error: 'Campaign data is required'
      });
    }

    const credits = creditsService.calculateCampaignCredits(campaignData);

    res.json({
      success: true,
      data: {
        campaignData,
        creditsRequired: credits,
        totalCredits: Object.values(credits).reduce((sum, credit) => sum + (credit || 0), 0)
      }
    });
  } catch (error) {
    console.error('Error in POST /api/credits/calculate-campaign:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate campaign credits'
    });
  }
});

export default router;

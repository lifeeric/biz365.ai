import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

// Get user's current plan
router.get('/current', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // TODO: Implement plan retrieval logic
    res.json({
      plan: 'free',
      price: 0,
      features: ['basic_campaigns', 'limited_credits']
    });
  } catch (error) {
    console.error('Error fetching current plan:', error);
    res.status(500).json({ error: 'Failed to fetch current plan' });
  }
});

// Get available plans
router.get('/available', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // TODO: Implement available plans logic
    res.json([
      {
        id: 'free',
        name: 'Free Plan',
        price: 0,
        features: ['basic_campaigns', 'limited_credits']
      },
      {
        id: 'pro',
        name: 'Pro Plan',
        price: 100,
        features: ['unlimited_campaigns', 'unlimited_credits', 'advanced_analytics']
      }
    ]);
  } catch (error) {
    console.error('Error fetching available plans:', error);
    res.status(500).json({ error: 'Failed to fetch available plans' });
  }
});

export default router;

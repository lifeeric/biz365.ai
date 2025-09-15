import { Router, Request, Response } from 'express';
import { authenticateToken } from '../lib/jwt';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Middleware to authenticate user
router.use(authenticateToken);

// POST /onboarding/step1 - Save company information
router.post('/step1', async (req: Request, res: Response) => {
  try {
    const { companyName, industry, subIndustry, numberOfBranches } = req.body;
    const userId = (req as any).user.userId;

    if (!companyName || !industry || !subIndustry) {
      return res.status(400).json({ 
        error: 'Company name, industry, and sub-industry are required' 
      });
    }

    // Update or create onboarding step data
    const stepData = {
      companyName,
      industry,
      subIndustry,
      numberOfBranches: numberOfBranches || 1,
      completed: true,
      route: '/onboarding/step1'
    };

    // Upsert the onboarding step
    await db.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step1_company_info', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
    `, [userId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Company information saved successfully',
      stepData
    });
  } catch (error) {
    console.error('Step 1 save error:', error);
    res.status(500).json({ error: 'Failed to save company information' });
  }
});

// POST /onboarding/step2 - Save business details
router.post('/step2', async (req: Request, res: Response) => {
  try {
    const { businessType, teamSize, annualRevenue, targetAudience } = req.body;
    const userId = (req as any).user.userId;

    if (!businessType || !teamSize) {
      return res.status(400).json({ 
        error: 'Business type and team size are required' 
      });
    }

    const stepData = {
      businessType,
      teamSize,
      annualRevenue: annualRevenue || null,
      targetAudience: targetAudience || null,
      completed: true,
      route: '/onboarding/step2'
    };

    await db.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step2_business_details', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
    `, [userId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business details saved successfully',
      stepData
    });
  } catch (error) {
    console.error('Step 2 save error:', error);
    res.status(500).json({ error: 'Failed to save business details' });
  }
});

// POST /onboarding/step3 - Save additional information
router.post('/step3', async (req: Request, res: Response) => {
  try {
    const { preferences, goals, marketingChannels } = req.body;
    const userId = (req as any).user.userId;

    const stepData = {
      preferences: preferences || {},
      goals: goals || [],
      marketingChannels: marketingChannels || [],
      completed: true,
      route: '/onboarding/step3'
    };

    await db.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step3_additional_info', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
    `, [userId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Additional information saved successfully',
      stepData
    });
  } catch (error) {
    console.error('Step 3 save error:', error);
    res.status(500).json({ error: 'Failed to save additional information' });
  }
});

// GET /onboarding/status - Get user's onboarding progress
router.get('/status', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    const result = await db.query(`
      SELECT step_name, completed, step_data, created_at, updated_at
      FROM app.user_onboarding_steps
      WHERE user_id = $1
      ORDER BY 
        CASE step_name 
          WHEN 'step1_company_info' THEN 1
          WHEN 'step2_business_details' THEN 2
          WHEN 'step3_additional_info' THEN 3
          ELSE 4
        END
    `, [userId]);

    const steps = result.rows.map((row: any) => ({
      stepName: row.step_name,
      completed: row.completed,
      stepData: row.step_data,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    const completedSteps = steps.filter((step: any) => step.completed).length;
    const totalSteps = 3;
    const progress = Math.round((completedSteps / totalSteps) * 100);

    res.json({
      success: true,
      progress,
      completedSteps,
      totalSteps,
      steps
    });
  } catch (error) {
    console.error('Onboarding status error:', error);
    res.status(500).json({ error: 'Failed to get onboarding status' });
  }
});

export default router;

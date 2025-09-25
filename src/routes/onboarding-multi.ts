import { Router, Request, Response } from 'express';
import { pool } from '../db/pg';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// POST /onboarding-multi/step1 - Save company information
router.post('/step1', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { companyName, industry, subIndustry, numberOfBranches, email } = req.body;
    const userId = (req as any).user?.id;

    if (!companyName || !industry || !subIndustry) {
      return res.status(400).json({ 
        error: 'Company name, industry, and sub-industry are required' 
      });
    }

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const stepData = {
      companyName,
      industry,
      subIndustry,
      numberOfBranches: numberOfBranches || 1,
      completed: true,
      route: '/onboarding/step1',
      timestamp: new Date().toISOString()
    };

    // Upsert the onboarding step
    await pool.query(`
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
      stepData,
      userId
    });
  } catch (error) {
    console.error('Step 1 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save company information', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-multi/step2 - Save business address
router.post('/step2', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { address, city, state, country, pincode } = req.body;
    const userId = (req as any).user?.id;

    if (!address || !city || !state || !country || !pincode) {
      return res.status(400).json({ 
        error: 'Address, city, state, country, and pincode are required' 
      });
    }

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const stepData = {
      address,
      city,
      state,
      country,
      pincode,
      completed: true,
      route: '/onboarding/step2',
      timestamp: new Date().toISOString()
    };

    await pool.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step2_business_address', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
    `, [userId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business address saved successfully',
      stepData,
      userId
    });
  } catch (error) {
    console.error('Step 2 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save business address', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-multi/step3 - Save business goals
router.post('/step3', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { businessAims, otherAim } = req.body;
    const userId = (req as any).user?.id;

    if (!businessAims || !Array.isArray(businessAims) || businessAims.length === 0) {
      return res.status(400).json({ 
        error: 'At least one business aim is required' 
      });
    }

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const stepData = {
      businessAims,
      otherAim: otherAim || null,
      completed: true,
      route: '/onboarding/step3',
      timestamp: new Date().toISOString()
    };

    await pool.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step3_business_goals', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
    `, [userId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business goals saved successfully',
      stepData,
      userId
    });
  } catch (error) {
    console.error('Step 3 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save business goals', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-multi/complete - Mark onboarding as completed
router.post('/complete', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Update user's onboarding_completed status
    await pool.query(`
      UPDATE app.users 
      SET onboarding_completed = TRUE, updated_at = NOW()
      WHERE id = $1
    `, [userId]);

    res.json({
      success: true,
      message: 'Onboarding completed successfully!',
      userId,
      onboardingCompleted: true
    });
  } catch (error) {
    console.error('Complete onboarding error:', error);
    res.status(500).json({ 
      error: 'Failed to complete onboarding', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// GET /onboarding-multi/status - Get user's onboarding progress
router.get('/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get user's onboarding progress using the function
    const result = await pool.query(`
      SELECT * FROM app.get_user_onboarding_progress($1)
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
      steps,
      userId,
      isCompleted: progress === 100
    });
  } catch (error) {
    console.error('Onboarding status error:', error);
    res.status(500).json({ 
      error: 'Failed to get onboarding status', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// GET /onboarding-multi/profile - Get user's profile with onboarding data
router.get('/profile', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get user info
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name, name, onboarding_completed, created_at
      FROM app.users 
      WHERE id = $1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Get onboarding data
    const onboardingResult = await pool.query(`
      SELECT step_name, completed, step_data, created_at, updated_at
      FROM app.user_onboarding_steps
      WHERE user_id = $1
      ORDER BY created_at
    `, [userId]);

    const onboardingData = onboardingResult.rows.map((row: any) => ({
      stepName: row.step_name,
      completed: row.completed,
      stepData: row.step_data,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        name: user.name,
        onboardingCompleted: user.onboarding_completed,
        createdAt: user.created_at
      },
      onboardingData
    });
  } catch (error) {
    console.error('Profile data error:', error);
    res.status(500).json({ 
      error: 'Failed to get profile data', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-multi/skip-step - Skip a specific onboarding step
router.post('/skip-step', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { stepNumber } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    if (!stepNumber || ![1, 2, 3].includes(stepNumber)) {
      return res.status(400).json({ error: 'Valid step number (1, 2, or 3) is required' });
    }

    const stepNames = {
      1: 'step1_company_info',
      2: 'step2_business_details', 
      3: 'step3_business_goals'
    };

    const stepName = stepNames[stepNumber as keyof typeof stepNames];
    const stepData = {
      skipped: true,
      skippedAt: new Date().toISOString(),
      completed: true,
      route: `/onboarding/step${stepNumber}`
    };

    await pool.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, $2, true, $3, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $3,
        updated_at = NOW()
    `, [userId, stepName, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: `Step ${stepNumber} skipped successfully`,
      stepData,
      userId
    });
  } catch (error) {
    console.error('Skip step error:', error);
    res.status(500).json({ 
      error: 'Failed to skip step', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-multi/skip-all - Skip all remaining onboarding steps
router.post('/skip-all', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const skipTimestamp = new Date().toISOString();
    const stepsToSkip = [
      { stepName: 'step1_company_info', route: '/onboarding/step1' },
      { stepName: 'step2_business_details', route: '/onboarding/step2' },
      { stepName: 'step3_business_goals', route: '/onboarding/step3' }
    ];

    // Skip all steps that aren't already completed
    for (const step of stepsToSkip) {
      const stepData = {
        skipped: true,
        skippedAt: skipTimestamp,
        completed: true,
        route: step.route,
        skipAll: true
      };

      await pool.query(`
        INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
        VALUES ($1, $2, true, $3, NOW(), NOW())
        ON CONFLICT (user_id, step_name) 
        DO UPDATE SET 
          completed = COALESCE(EXCLUDED.completed, true),
          step_data = $3,
          updated_at = NOW()
      `, [userId, step.stepName, JSON.stringify(stepData)]);
    }

    // Mark user as onboarding completed
    await pool.query(`
      UPDATE app.users 
      SET onboarding_completed = TRUE, updated_at = NOW()
      WHERE id = $1
    `, [userId]);

    res.json({
      success: true,
      message: 'All onboarding steps skipped successfully',
      skippedAt: skipTimestamp,
      userId
    });
  } catch (error) {
    console.error('Skip all steps error:', error);
    res.status(500).json({ 
      error: 'Failed to skip all steps', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

export default router;

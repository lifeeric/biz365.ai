import { Router, Request, Response } from 'express';
import { pool } from '../db/pg';

const router = Router();

// POST /onboarding-public/step1 - Save company information (NO AUTH REQUIRED)
router.post('/step1', async (req: Request, res: Response) => {
  try {
    const { companyName, industry, subIndustry, numberOfBranches, email } = req.body;

    if (!companyName || !industry || !subIndustry) {
      return res.status(400).json({ 
        error: 'Company name, industry, and sub-industry are required' 
      });
    }

    if (!email) {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

    // Get or create user based on email
    let targetUserId;
    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    
    if (userResult.rows.length > 0) {
      targetUserId = userResult.rows[0].id;
    } else {
      // Create new user
      const newUserResult = await pool.query(`
        INSERT INTO app.users (email, first_name, last_name, name, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id
      `, [email, 'User', 'Name', 'User Name']);
      targetUserId = newUserResult.rows[0].id;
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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Company information saved successfully',
      stepData,
      userId: targetUserId
    });
  } catch (error) {
    console.error('Step 1 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save company information', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-public/step2 - Save business address (NO AUTH REQUIRED)
router.post('/step2', async (req: Request, res: Response) => {
  try {
    const { address, city, state, country, pincode, email } = req.body;

    if (!address || !city || !state || !country || !pincode) {
      return res.status(400).json({ 
        error: 'Address, city, state, country, and pincode are required' 
      });
    }

    if (!email) {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
    }

    const targetUserId = userResult.rows[0].id;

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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business address saved successfully',
      stepData,
      userId: targetUserId
    });
  } catch (error) {
    console.error('Step 2 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save business address', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-public/step3 - Save business goals (NO AUTH REQUIRED)
router.post('/step3', async (req: Request, res: Response) => {
  try {
    const { businessAims, otherAim, email } = req.body;

    if (!businessAims || !Array.isArray(businessAims) || businessAims.length === 0) {
      return res.status(400).json({ 
        error: 'At least one business aim is required' 
      });
    }

    if (!email) {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
    }

    const targetUserId = userResult.rows[0].id;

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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business goals saved successfully',
      stepData,
      userId: targetUserId
    });
  } catch (error) {
    console.error('Step 3 save error:', error);
    res.status(500).json({ 
      error: 'Failed to save business goals', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// POST /onboarding-public/complete - Mark onboarding as completed (NO AUTH REQUIRED)
router.post('/complete', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required to complete onboarding' });
    }

    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. Please complete all steps first.' });
    }

    const targetUserId = userResult.rows[0].id;

    // Update user's onboarding_completed status
    await pool.query(`
      UPDATE app.users 
      SET onboarding_completed = TRUE, updated_at = NOW()
      WHERE id = $1
    `, [targetUserId]);

    res.json({
      success: true,
      message: 'Onboarding completed successfully!',
      userId: targetUserId,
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

// GET /onboarding-public/status - Get user's onboarding progress (NO AUTH REQUIRED)
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required to get onboarding status' });
    }

    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const targetUserId = userResult.rows[0].id;

    // Get user's onboarding progress using the function
    const result = await pool.query(`
      SELECT * FROM app.get_user_onboarding_progress($1)
    `, [targetUserId]);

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
      userId: targetUserId,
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

export default router;

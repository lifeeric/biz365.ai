import { Router, Request, Response } from 'express';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Multi-user onboarding routes - each user saves their own data
// POST /onboarding/step1 - Save company information (MULTI-USER VERSION)
router.post('/step1', async (req: Request, res: Response) => {
  try {
    const { companyName, industry, subIndustry, numberOfBranches, email } = req.body;

    if (!companyName || !industry || !subIndustry) {
      return res.status(400).json({ 
        error: 'Company name, industry, and sub-industry are required' 
      });
    }

    // Get or create user based on email
    let targetUserId;
    if (email) {
      // Check if user exists
      const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
      if (userResult.rows.length > 0) {
        targetUserId = userResult.rows[0].id;
      } else {
        // Create new user
        const newUserResult = await db.query(`
          INSERT INTO app.users (email, first_name, last_name, name, created_at)
          VALUES ($1, $2, $3, $4, NOW())
          RETURNING id
        `, [email, 'User', 'Name', 'User Name']);
        targetUserId = newUserResult.rows[0].id;
      }
    } else {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Company information saved successfully',
      stepData,
      userId: targetUserId,
      email: email
    });
  } catch (error) {
    console.error('Step 1 save error:', error);
    res.status(500).json({ error: 'Failed to save company information', details: error instanceof Error ? error.message : String(error) });
  }
});

// POST /onboarding/step2 - Save business details (MULTI-USER VERSION)
router.post('/step2', async (req: Request, res: Response) => {
  try {
    const { businessType, teamSize, annualRevenue, targetAudience, email } = req.body;

    if (!businessType || !teamSize) {
      return res.status(400).json({ 
        error: 'Business type and team size are required' 
      });
    }

    // Get user by email
    if (!email) {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

    const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
    }

    const targetUserId = userResult.rows[0].id;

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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Business details saved successfully',
      stepData,
      userId: targetUserId,
      email: email
    });
  } catch (error) {
    console.error('Step 2 save error:', error);
    res.status(500).json({ error: 'Failed to save business details', details: error instanceof Error ? error.message : String(error) });
  }
});

// POST /onboarding/step3 - Save additional information (MULTI-USER VERSION)
router.post('/step3', async (req: Request, res: Response) => {
  try {
    const { preferences, goals, marketingChannels, email } = req.body;

    // Get user by email
    if (!email) {
      return res.status(400).json({ error: 'Email is required to save onboarding data' });
    }

    const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
    }

    const targetUserId = userResult.rows[0].id;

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
    `, [targetUserId, JSON.stringify(stepData)]);

    res.json({
      success: true,
      message: 'Additional information saved successfully',
      stepData,
      userId: targetUserId,
      email: email
    });
  } catch (error) {
    console.error('Step 3 save error:', error);
    res.status(500).json({ error: 'Failed to save additional information', details: error instanceof Error ? error.message : String(error) });
  }
});

// GET /onboarding/status - Get user's onboarding progress (MULTI-USER VERSION)
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required to get onboarding status' });
    }

    const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const targetUserId = userResult.rows[0].id;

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
      email: email
    });
  } catch (error) {
    console.error('Onboarding status error:', error);
    res.status(500).json({ error: 'Failed to get onboarding status', details: error instanceof Error ? error.message : String(error) });
  }
});

// GET /onboarding/profile/:email - Get user's profile data
router.get('/profile/:email', async (req: Request, res: Response) => {
  try {
    const { email } = req.params;
    
    // Get user info
    const userResult = await db.query(`
      SELECT id, email, first_name, last_name, name, created_at
      FROM app.users 
      WHERE email = $1
    `, [email]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Get onboarding data
    const onboardingResult = await db.query(`
      SELECT step_name, completed, step_data, created_at, updated_at
      FROM app.user_onboarding_steps
      WHERE user_id = $1
      ORDER BY created_at
    `, [user.id]);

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
        createdAt: user.created_at
      },
      onboardingData
    });
  } catch (error) {
    console.error('Profile data error:', error);
    res.status(500).json({ error: 'Failed to get profile data', details: error instanceof Error ? error.message : String(error) });
  }
});

export default router;

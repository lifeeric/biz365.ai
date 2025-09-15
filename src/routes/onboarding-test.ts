import { Router, Request, Response } from 'express';
import Database from '../lib/database';

const router = Router();
const db = Database;

// Helper function to update main user profile from onboarding data
async function updateUserProfileFromOnboarding(userId: string) {
  try {
    // Get all onboarding steps for this user
    const stepsResult = await db.query(`
      SELECT step_name, step_data 
      FROM app.user_onboarding_steps 
      WHERE user_id = $1 AND completed = true
      ORDER BY created_at
    `, [userId]);

    const steps = stepsResult.rows;
    
    // Extract data from each step
    let companyName = '';
    let industry = '';
    let subIndustry = '';
    let businessType = '';
    let teamSize = '';
    let targetAudience = '';
    let website = '';
    let socialLinks = {};
    let notificationPreferences = {};
    let bio = '';
    let company = '';
    let jobTitle = '';

    steps.forEach((step: any) => {
      const stepData = step.step_data;
      
      if (step.step_name === 'step1_company_info') {
        companyName = stepData.companyName || '';
        industry = stepData.industry || '';
        subIndustry = stepData.subIndustry || '';
        company = companyName; // Map company name to company field
        jobTitle = `${industry} ${subIndustry}`.trim(); // Create job title from industry
        bio = `Working in ${industry} - ${subIndustry}`; // Create bio from industry info
      } else if (step.step_name === 'step2_business_details') {
        businessType = stepData.businessType || '';
        teamSize = stepData.teamSize || '';
        targetAudience = stepData.targetAudience || '';
      } else if (step.step_name === 'step3_additional_info') {
        website = stepData.website || '';
        socialLinks = stepData.socialMedia || {};
        notificationPreferences = stepData.preferences || {};
      }
    });

    // Update the main user record
    await db.query(`
      UPDATE app.users 
      SET 
        onboarding_completed = true,
        onboarding_step = 3,
        bio = $2,
        company = $3,
        job_title = $4,
        social_links = $5,
        notification_preferences = $6,
        updated_at = NOW()
      WHERE id = $1
    `, [
      userId,
      bio,
      company,
      jobTitle,
      JSON.stringify(socialLinks),
      JSON.stringify(notificationPreferences)
    ]);

    console.log(`Updated user profile for user ${userId} with onboarding data`);
  } catch (error) {
    console.error('Error updating user profile from onboarding:', error);
    // Don't throw error to avoid breaking the main flow
  }
}

// Test version without authentication for debugging
// POST /onboarding/step1 - Save company information (TEST VERSION)
router.post('/step1', async (req: Request, res: Response) => {
  try {
    const { companyName, industry, subIndustry, numberOfBranches, userId } = req.body;

    if (!companyName || !industry || !subIndustry) {
      return res.status(400).json({ 
        error: 'Company name, industry, and sub-industry are required' 
      });
    }

    // Use provided userId or default to admin user
    let targetUserId = userId;
    if (!targetUserId) {
      const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
      if (userResult.rows.length === 0) {
        return res.status(400).json({ error: 'No user found. Please provide userId or ensure admin@biz365.ai exists.' });
      }
      targetUserId = userResult.rows[0].id;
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
      userId: targetUserId
    });
  } catch (error) {
    console.error('Step 1 save error:', error);
    res.status(500).json({ error: 'Failed to save company information', details: error instanceof Error ? error.message : String(error) });
  }
});

// POST /onboarding/step2 - Save business details (TEST VERSION)
router.post('/step2', async (req: Request, res: Response) => {
  try {
    const { 
      businessType, 
      teamSize, 
      annualRevenue, 
      targetAudience, 
      businessGoals,
      currentMarketing,
      monthlyBudget,
      experience,
      email,
      userId 
    } = req.body;

    if (!businessType || !teamSize) {
      return res.status(400).json({ 
        error: 'Business type and team size are required' 
      });
    }

    // Use provided userId or find user by email
    let targetUserId = userId;
    if (!targetUserId) {
      if (email) {
        const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
        if (userResult.rows.length === 0) {
          return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
        }
        targetUserId = userResult.rows[0].id;
      } else {
        const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
        if (userResult.rows.length === 0) {
          return res.status(400).json({ error: 'No user found. Please provide userId or ensure admin@biz365.ai exists.' });
        }
        targetUserId = userResult.rows[0].id;
      }
    }

    const stepData = {
      businessType,
      teamSize,
      annualRevenue: annualRevenue || null,
      targetAudience: targetAudience || null,
      businessGoals: businessGoals || [],
      currentMarketing: currentMarketing || [],
      monthlyBudget: monthlyBudget || null,
      experience: experience || null,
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
      email: email || 'admin@biz365.ai'
    });
  } catch (error) {
    console.error('Step 2 save error:', error);
    res.status(500).json({ error: 'Failed to save business details', details: error instanceof Error ? error.message : String(error) });
  }
});

// POST /onboarding/step3 - Save additional information (TEST VERSION)
router.post('/step3', async (req: Request, res: Response) => {
  try {
    const { 
      website, 
      socialMedia, 
      preferences, 
      additionalInfo, 
      email,
      userId 
    } = req.body;

    // Use provided userId or find user by email
    let targetUserId = userId;
    if (!targetUserId) {
      if (email) {
        const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', [email]);
        if (userResult.rows.length === 0) {
          return res.status(404).json({ error: 'User not found. Please complete step 1 first.' });
        }
        targetUserId = userResult.rows[0].id;
      } else {
        const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
        if (userResult.rows.length === 0) {
          return res.status(400).json({ error: 'No user found. Please provide userId or ensure admin@biz365.ai exists.' });
        }
        targetUserId = userResult.rows[0].id;
      }
    }

    const stepData = {
      website: website || null,
      socialMedia: socialMedia || {},
      preferences: preferences || {},
      additionalInfo: additionalInfo || null,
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

    // Update main user record with onboarding completion and profile data
    await updateUserProfileFromOnboarding(targetUserId);

    res.json({
      success: true,
      message: 'Additional information saved successfully',
      stepData,
      userId: targetUserId,
      email: email || 'admin@biz365.ai'
    });
  } catch (error) {
    console.error('Step 3 save error:', error);
    res.status(500).json({ error: 'Failed to save additional information', details: error instanceof Error ? error.message : String(error) });
  }
});

// GET /onboarding/status - Get user's onboarding progress (TEST VERSION)
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;
    
    let targetUserId = userId;
    if (!targetUserId) {
      const userResult = await db.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
      if (userResult.rows.length === 0) {
        return res.status(400).json({ error: 'No user found. Please provide userId or ensure admin@biz365.ai exists.' });
      }
      targetUserId = userResult.rows[0].id;
    }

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
      userId: targetUserId
    });
  } catch (error) {
    console.error('Onboarding status error:', error);
    res.status(500).json({ error: 'Failed to get onboarding status', details: error instanceof Error ? error.message : String(error) });
  }
});

// POST /onboarding-test/update-existing-users - Update existing users who completed onboarding
router.post('/update-existing-users', async (req: Request, res: Response) => {
  try {
    // Get all users who have completed all 3 onboarding steps but don't have onboarding_completed = true
    const usersResult = await db.query(`
      WITH user_onboarding_data AS (
        SELECT 
          uos.user_id,
          MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'companyName' END) as company_name,
          MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'industry' END) as industry,
          MAX(CASE WHEN uos.step_name = 'step1_company_info' THEN uos.step_data->>'subIndustry' END) as sub_industry,
          MAX(CASE WHEN uos.step_name = 'step2_business_details' THEN uos.step_data->>'businessType' END) as business_type,
          MAX(CASE WHEN uos.step_name = 'step2_business_details' THEN uos.step_data->>'targetAudience' END) as target_audience,
          MAX(CASE WHEN uos.step_name = 'step3_additional_info' THEN uos.step_data->>'website' END) as website,
          MAX(CASE WHEN uos.step_name = 'step3_additional_info' THEN uos.step_data->'socialMedia' END) as social_links,
          MAX(CASE WHEN uos.step_name = 'step3_additional_info' THEN uos.step_data->'preferences' END) as notification_preferences,
          COUNT(uos.step_name) as completed_steps
        FROM app.user_onboarding_steps uos
        WHERE uos.completed = true
        GROUP BY uos.user_id
        HAVING COUNT(uos.step_name) = 3
      )
      SELECT 
        u.id,
        u.email,
        uod.company_name,
        uod.industry,
        uod.sub_industry,
        uod.business_type,
        uod.target_audience,
        uod.website,
        uod.social_links,
        uod.notification_preferences
      FROM app.users u
      JOIN user_onboarding_data uod ON u.id = uod.user_id
      WHERE u.onboarding_completed IS NULL OR u.onboarding_completed = false
    `);

    const usersToUpdate = usersResult.rows;
    let updatedCount = 0;

    for (const user of usersToUpdate) {
      const bio = `Working in ${user.industry || ''} - ${user.sub_industry || ''}`.trim();
      const company = user.company_name || '';
      const jobTitle = `${user.industry || ''} ${user.sub_industry || ''}`.trim();
      const socialLinks = user.social_links || {};
      const notificationPreferences = user.notification_preferences || {};

      await db.query(`
        UPDATE app.users 
        SET 
          onboarding_completed = true,
          onboarding_step = 3,
          bio = $2,
          company = $3,
          job_title = $4,
          social_links = $5,
          notification_preferences = $6,
          updated_at = NOW()
        WHERE id = $1
      `, [
        user.id,
        bio,
        company,
        jobTitle,
        JSON.stringify(socialLinks),
        JSON.stringify(notificationPreferences)
      ]);

      updatedCount++;
    }

    res.json({
      success: true,
      message: `Updated ${updatedCount} users with onboarding completion data`,
      updatedCount,
      usersUpdated: usersToUpdate.map((u: any) => ({ id: u.id, email: u.email }))
    });
  } catch (error) {
    console.error('Update existing users error:', error);
    res.status(500).json({ error: 'Failed to update existing users', details: error instanceof Error ? error.message : String(error) });
  }
});

export default router;

import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { pool } from '../db/pg';
import { z } from 'zod';

const router = Router();

// Validation schemas
const profileUpdateSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(50, 'First name too long').optional(),
  lastName: z.string().min(1, 'Last name is required').max(50, 'Last name too long').optional(),
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().regex(/^[\+]?[1-9][\d]{0,15}$/, 'Invalid phone number format').optional(),
});

// GET /profile - Get user profile with onboarding data
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get user info
    const userResult = await pool.query(`
      SELECT 
        id, email, first_name, last_name, name, phone, 
        onboarding_completed, created_at, updated_at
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
      ORDER BY 
        CASE step_name 
          WHEN 'step1_company_info' THEN 1
          WHEN 'step2_business_details' THEN 2
          WHEN 'step3_business_goals' THEN 3
          ELSE 4
        END
    `, [userId]);

    const onboardingSteps = onboardingResult.rows.map((row: any) => ({
      stepName: row.step_name,
      completed: row.completed,
      stepData: row.step_data,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    // Calculate onboarding progress
    const completedSteps = onboardingSteps.filter((step: any) => step.completed).length;
    const totalSteps = 3;
    const progress = Math.round((completedSteps / totalSteps) * 100);

    res.json({
      success: true,
      profile: {
        // User info
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        name: user.name,
        phone: user.phone,
        onboardingCompleted: user.onboarding_completed,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
        
        // Onboarding data
        onboardingSteps,
        onboardingProgress: {
          progress,
          completedSteps,
          totalSteps,
          isCompleted: progress === 100
        }
      }
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch profile', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

// PUT /profile - Update user profile
router.put('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Validate input
    const validationResult = profileUpdateSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationResult.error.errors 
      });
    }

    const data = validationResult.data;

    // Update user profile
    const updateFields = [];
    const updateValues = [];
    let paramCount = 1;

    if (data.firstName !== undefined) {
      updateFields.push(`first_name = $${paramCount}`);
      updateValues.push(data.firstName);
      paramCount++;
    }

    if (data.lastName !== undefined) {
      updateFields.push(`last_name = $${paramCount}`);
      updateValues.push(data.lastName);
      paramCount++;
    }

    if (data.email !== undefined) {
      updateFields.push(`email = $${paramCount}`);
      updateValues.push(data.email);
      paramCount++;
    }

    if (data.phone !== undefined) {
      updateFields.push(`phone = $${paramCount}`);
      updateValues.push(data.phone);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    updateFields.push(`updated_at = NOW()`);
    updateValues.push(userId);

    const updateQuery = `
      UPDATE app.users 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, email, first_name, last_name, name, phone, updated_at
    `;

    const result = await pool.query(updateQuery, updateValues);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedUser = result.rows[0];

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.first_name,
        lastName: updatedUser.last_name,
        name: updatedUser.name,
        phone: updatedUser.phone,
        updatedAt: updatedUser.updated_at
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ 
      error: 'Failed to update profile', 
      details: error instanceof Error ? error.message : String(error) 
    });
  }
});

export default router;

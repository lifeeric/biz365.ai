import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import Database from '../lib/database';
import { z } from 'zod';

const router = Router();
const db = Database;

// Validation schemas
const profileUpdateSchema = z.object({
  // Personal Information
  firstName: z.string().min(1, 'First name is required').max(50, 'First name too long').optional(),
  lastName: z.string().min(1, 'Last name is required').max(50, 'Last name too long').optional(),
  phone: z.string().regex(/^[\+]?[1-9][\d]{0,15}$/, 'Invalid phone number format').optional(),
  bio: z.string().max(500, 'Bio too long').optional(),
  location: z.string().max(100, 'Location too long').optional(),
  timezone: z.string().max(50, 'Invalid timezone').optional(),
  availability: z.enum(['available', 'busy', 'away', 'offline']).optional(),
  
  // Media
  profilePicture: z.string().url('Invalid profile picture URL').optional(),
  bannerImage: z.string().url('Invalid banner image URL').optional(),
  
  // Professional Information
  jobTitle: z.string().max(100, 'Job title too long').optional(),
  company: z.string().max(100, 'Company name too long').optional(),
  industry: z.string().max(50, 'Industry too long').optional(),
  experienceYears: z.number().int().min(0).max(50).optional(),
  
  // Arrays
  interests: z.array(z.string().max(50)).max(20, 'Too many interests').optional(),
  skills: z.array(z.string().max(50)).max(30, 'Too many skills').optional(),
  
  // Social Media
  socialMedia: z.object({
    twitter: z.string().url('Invalid Twitter URL').optional(),
    instagram: z.string().url('Invalid Instagram URL').optional(),
    linkedin: z.string().url('Invalid LinkedIn URL').optional(),
    github: z.string().url('Invalid GitHub URL').optional(),
    website: z.string().url('Invalid website URL').optional()
  }).optional(),
  
  // Settings
  profileVisibility: z.enum(['public', 'private', 'organization']).optional(),
  emailNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
  marketingEmails: z.boolean().optional()
});

const socialMediaSchema = z.object({
  twitter: z.string().url('Invalid Twitter URL').optional(),
  instagram: z.string().url('Invalid Instagram URL').optional(),
  linkedin: z.string().url('Invalid LinkedIn URL').optional(),
  github: z.string().url('Invalid GitHub URL').optional(),
  website: z.string().url('Invalid website URL').optional()
});

// GET /api/profile - Get user profile
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get user profile using the helper function
    const profileResult = await db.query(`
      SELECT * FROM app.get_or_create_user_profile($1, $2)
    `, [userId, organizationId]);

    const profile = profileResult.rows[0];

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    // Get basic user info
    const userResult = await db.query(`
      SELECT 
        id, email, name, avatar_url, first_name, last_name, 
        created_at, updated_at, last_login, is_active
      FROM app.users 
      WHERE id = $1
    `, [userId]);

    const user = userResult.rows[0];

    // Format response
    const response = {
      // Basic user info
      id: user.id,
      email: user.email,
      name: user.name,
      firstName: profile.first_name || user.first_name,
      lastName: profile.last_name || user.last_name,
      fullName: `${profile.first_name || user.first_name || ''} ${profile.last_name || user.last_name || ''}`.trim(),
      
      // Profile info
      profilePicture: profile.avatar_url || user.avatar_url,
      bannerImage: profile.banner_url,
      bio: profile.bio,
      phone: profile.phone,
      location: profile.location,
      timezone: profile.timezone,
      availability: profile.availability,
      
      // Professional info
      jobTitle: profile.job_title,
      company: profile.company,
      industry: profile.industry,
      experienceYears: profile.experience_years,
      
      // Arrays
      interests: profile.interests || [],
      skills: profile.skills || [],
      
      // Social media
      socialMedia: profile.social_media || {},
      
      // Settings
      profileVisibility: profile.profile_visibility,
      emailNotifications: profile.email_notifications,
      smsNotifications: profile.sms_notifications,
      marketingEmails: profile.marketing_emails,
      
      // Timestamps
      createdAt: user.created_at,
      updatedAt: profile.updated_at,
      lastLogin: user.last_login
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// PUT /api/profile - Update user profile
router.put('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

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

    // Prepare profile data for database
    const profileData = {
      // Personal Information
      first_name: data.firstName,
      last_name: data.lastName,
      phone: data.phone,
      bio: data.bio,
      location: data.location,
      timezone: data.timezone,
      availability: data.availability,
      
      // Media
      avatar_url: data.profilePicture,
      banner_url: data.bannerImage,
      
      // Professional Information
      job_title: data.jobTitle,
      company: data.company,
      industry: data.industry,
      experience_years: data.experienceYears,
      
      // Arrays
      interests: data.interests,
      skills: data.skills,
      
      // Social Media
      social_media: data.socialMedia,
      
      // Settings
      profile_visibility: data.profileVisibility,
      email_notifications: data.emailNotifications,
      sms_notifications: data.smsNotifications,
      marketing_emails: data.marketingEmails
    };

    // Update user profile using helper function
    const updateResult = await db.query(`
      SELECT * FROM app.update_user_profile($1, $2, $3)
    `, [userId, organizationId, JSON.stringify(profileData)]);

    const updatedProfile = updateResult.rows[0];

    // Also update basic user info if provided
    if (data.firstName || data.lastName || data.profilePicture) {
      const userUpdateFields = [];
      const userUpdateValues = [];
      let paramCount = 1;

      if (data.firstName) {
        userUpdateFields.push(`first_name = $${paramCount++}`);
        userUpdateValues.push(data.firstName);
      }
      if (data.lastName) {
        userUpdateFields.push(`last_name = $${paramCount++}`);
        userUpdateValues.push(data.lastName);
      }
      if (data.profilePicture) {
        userUpdateFields.push(`avatar_url = $${paramCount++}`);
        userUpdateValues.push(data.profilePicture);
      }

      if (userUpdateFields.length > 0) {
        userUpdateFields.push(`updated_at = NOW()`);
        userUpdateValues.push(userId);

        await db.query(`
          UPDATE app.users 
          SET ${userUpdateFields.join(', ')}
          WHERE id = $${paramCount}
        `, userUpdateValues);
      }
    }

    // Format response
    const response = {
      message: 'Profile updated successfully',
      profile: {
        id: updatedProfile.user_id,
        firstName: updatedProfile.first_name,
        lastName: updatedProfile.last_name,
        fullName: `${updatedProfile.first_name || ''} ${updatedProfile.last_name || ''}`.trim(),
        profilePicture: updatedProfile.avatar_url,
        bannerImage: updatedProfile.banner_url,
        bio: updatedProfile.bio,
        phone: updatedProfile.phone,
        location: updatedProfile.location,
        timezone: updatedProfile.timezone,
        availability: updatedProfile.availability,
        jobTitle: updatedProfile.job_title,
        company: updatedProfile.company,
        industry: updatedProfile.industry,
        experienceYears: updatedProfile.experience_years,
        interests: updatedProfile.interests || [],
        skills: updatedProfile.skills || [],
        socialMedia: updatedProfile.social_media || {},
        profileVisibility: updatedProfile.profile_visibility,
        emailNotifications: updatedProfile.email_notifications,
        smsNotifications: updatedProfile.sms_notifications,
        marketingEmails: updatedProfile.marketing_emails,
        updatedAt: updatedProfile.updated_at
      }
    };

    res.json(response);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// PATCH /api/profile/social - Update social media links
router.patch('/social', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Validate social media data
    const validationResult = socialMediaSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationResult.error.errors 
      });
    }

    const socialMedia = validationResult.data;

    // Update social media using helper function
    const updateResult = await db.query(`
      SELECT * FROM app.update_user_profile($1, $2, $3)
    `, [userId, organizationId, JSON.stringify({ social_media: socialMedia })]);

    res.json({
      message: 'Social media updated successfully',
      socialMedia: updateResult.rows[0].social_media
    });
  } catch (error) {
    console.error('Error updating social media:', error);
    res.status(500).json({ error: 'Failed to update social media' });
  }
});

// PATCH /api/profile/interests - Update interests
router.patch('/interests', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { interests } = req.body;

    // Validate interests
    if (!Array.isArray(interests)) {
      return res.status(400).json({ error: 'Interests must be an array' });
    }

    if (interests.length > 20) {
      return res.status(400).json({ error: 'Too many interests (max 20)' });
    }

    // Update interests using helper function
    const updateResult = await db.query(`
      SELECT * FROM app.update_user_profile($1, $2, $3)
    `, [userId, organizationId, JSON.stringify({ interests })]);

    res.json({
      message: 'Interests updated successfully',
      interests: updateResult.rows[0].interests
    });
  } catch (error) {
    console.error('Error updating interests:', error);
    res.status(500).json({ error: 'Failed to update interests' });
  }
});

// PATCH /api/profile/skills - Update skills
router.patch('/skills', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { skills } = req.body;

    // Validate skills
    if (!Array.isArray(skills)) {
      return res.status(400).json({ error: 'Skills must be an array' });
    }

    if (skills.length > 30) {
      return res.status(400).json({ error: 'Too many skills (max 30)' });
    }

    // Update skills using helper function
    const updateResult = await db.query(`
      SELECT * FROM app.update_user_profile($1, $2, $3)
    `, [userId, organizationId, JSON.stringify({ skills })]);

    res.json({
      message: 'Skills updated successfully',
      skills: updateResult.rows[0].skills
    });
  } catch (error) {
    console.error('Error updating skills:', error);
    res.status(500).json({ error: 'Failed to update skills' });
  }
});

// PATCH /api/profile/settings - Update profile settings
router.patch('/settings', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const settingsSchema = z.object({
      profileVisibility: z.enum(['public', 'private', 'organization']).optional(),
      emailNotifications: z.boolean().optional(),
      smsNotifications: z.boolean().optional(),
      marketingEmails: z.boolean().optional()
    });

    // Validate settings
    const validationResult = settingsSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationResult.error.errors 
      });
    }

    const settings = validationResult.data;

    // Update settings using helper function
    const updateResult = await db.query(`
      SELECT * FROM app.update_user_profile($1, $2, $3)
    `, [userId, organizationId, JSON.stringify(settings)]);

    res.json({
      message: 'Settings updated successfully',
      settings: {
        profileVisibility: updateResult.rows[0].profile_visibility,
        emailNotifications: updateResult.rows[0].email_notifications,
        smsNotifications: updateResult.rows[0].sms_notifications,
        marketingEmails: updateResult.rows[0].marketing_emails
      }
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// DELETE /api/profile - Delete user profile (soft delete)
router.delete('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const organizationId = req.user?.orgId;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Soft delete user profile
    await db.query(`
      UPDATE app.user_profiles 
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE user_id = $1 AND (organization_id = $2 OR organization_id IS NULL)
    `, [userId, organizationId]);

    res.json({ message: 'Profile deleted successfully' });
  } catch (error) {
    console.error('Error deleting profile:', error);
    res.status(500).json({ error: 'Failed to delete profile' });
  }
});

// GET /api/profile/analytics - Get user analytics
router.get('/analytics', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // Get user's NFC tag analytics
    const nfcAnalytics = await db.query(`
      SELECT 
        COUNT(*) as total_tags,
        COUNT(*) FILTER (WHERE is_active = true) as active_tags,
        SUM(click_count) as total_scans,
        AVG(click_count) as avg_scans_per_tag,
        MAX(last_clicked) as last_activity
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
    `, [userId]);

    // Get recent activity
    const recentActivity = await db.query(`
      SELECT 
        title,
        click_count,
        last_clicked,
        created_at
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY last_clicked DESC NULLS LAST, created_at DESC
      LIMIT 10
    `, [userId]);

    const analytics = {
      nfc: {
        total_tags: parseInt(nfcAnalytics.rows[0]?.total_tags || '0'),
        active_tags: parseInt(nfcAnalytics.rows[0]?.active_tags || '0'),
        total_scans: parseInt(nfcAnalytics.rows[0]?.total_scans || '0'),
        avg_scans_per_tag: parseFloat(nfcAnalytics.rows[0]?.avg_scans_per_tag || '0'),
        last_activity: nfcAnalytics.rows[0]?.last_activity
      },
      recent_activity: recentActivity.rows
    };

    res.json({ success: true, data: analytics });
  } catch (error: any) {
    console.error('Error fetching profile analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// GET /api/profile/stores - Get user's stores
router.get('/stores', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // For now, return empty stores array
    // This can be expanded when stores functionality is implemented
    res.json({ success: true, data: [] });
  } catch (error: any) {
    console.error('Error fetching stores:', error);
    res.status(500).json({ error: 'Failed to fetch stores' });
  }
});

// GET /api/profile/nfc-activity - Get NFC activity
router.get('/nfc-activity', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const limit = parseInt(req.query.limit as string) || 50;

    // Get NFC tags with activity data
    const nfcActivity = await db.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        click_count,
        last_clicked,
        created_at,
        is_active
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY last_clicked DESC NULLS LAST, created_at DESC
      LIMIT $2
    `, [userId, limit]);

    res.json({ success: true, data: nfcActivity.rows });
  } catch (error: any) {
    console.error('Error fetching NFC activity:', error);
    res.status(500).json({ error: 'Failed to fetch NFC activity' });
  }
});

// GET /api/profile/settings - Get profile settings
router.get('/settings', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // Get user settings
    const userResult = await db.query(`
      SELECT 
        id,
        email,
        first_name,
        last_name,
        phone,
        bio,
        location,
        timezone,
        notification_preferences,
        privacy_settings
      FROM app.users 
      WHERE id = $1 AND deleted_at IS NULL
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];
    const settings = {
      profile: {
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
        phone: user.phone,
        bio: user.bio,
        location: user.location,
        timezone: user.timezone
      },
      notifications: user.notification_preferences || {},
      privacy: user.privacy_settings || {}
    };

    res.json({ success: true, data: settings });
  } catch (error: any) {
    console.error('Error fetching profile settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// GET /api/profile/activity - Get general activity
router.get('/activity', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const limit = parseInt(req.query.limit as string) || 50;

    // Get user activity (NFC tag creation, updates, etc.)
    const activity = await db.query(`
      SELECT 
        'nfc_tag_created' as type,
        title as description,
        created_at as timestamp,
        'NFC Tag created' as action
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      
      UNION ALL
      
      SELECT 
        'nfc_tag_updated' as type,
        title as description,
        updated_at as timestamp,
        'NFC Tag updated' as action
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL AND updated_at > created_at
      
      ORDER BY timestamp DESC
      LIMIT $2
    `, [userId, limit]);

    res.json({ success: true, data: activity.rows });
  } catch (error: any) {
    console.error('Error fetching profile activity:', error);
    res.status(500).json({ error: 'Failed to fetch activity' });
  }
});

// Note: Public profile endpoint removed - users can only access their own profile

export default router;

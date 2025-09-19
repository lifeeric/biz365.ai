import Database from '../lib/database';

const db = Database;

export interface ProfileData {
  // Personal Information
  firstName?: string;
  lastName?: string;
  phone?: string;
  bio?: string;
  location?: string;
  timezone?: string;
  availability?: 'available' | 'busy' | 'away' | 'offline';
  
  // Media
  profilePicture?: string;
  bannerImage?: string;
  
  // Professional Information
  jobTitle?: string;
  company?: string;
  industry?: string;
  experienceYears?: number;
  
  // Arrays
  interests?: string[];
  skills?: string[];
  
  // Social Media
  socialMedia?: {
    twitter?: string;
    instagram?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  
  // Settings
  profileVisibility?: 'public' | 'private' | 'organization';
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  marketingEmails?: boolean;
}

export class ProfileService {
  /**
   * Get user profile by user ID and organization ID
   */
  static async getProfile(userId: string, organizationId?: string) {
    try {
      const result = await db.query(`
        SELECT * FROM app.get_or_create_user_profile($1, $2)
      `, [userId, organizationId]);

      return result.rows[0];
    } catch (error) {
      console.error('Error getting profile:', error);
      throw new Error('Failed to get profile');
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(userId: string, organizationId: string | null, profileData: ProfileData) {
    try {
      // Convert ProfileData to database format
      const dbData = {
        first_name: profileData.firstName,
        last_name: profileData.lastName,
        phone: profileData.phone,
        bio: profileData.bio,
        location: profileData.location,
        timezone: profileData.timezone,
        availability: profileData.availability,
        avatar_url: profileData.profilePicture,
        banner_url: profileData.bannerImage,
        job_title: profileData.jobTitle,
        company: profileData.company,
        industry: profileData.industry,
        experience_years: profileData.experienceYears,
        interests: profileData.interests,
        skills: profileData.skills,
        social_media: profileData.socialMedia,
        profile_visibility: profileData.profileVisibility,
        email_notifications: profileData.emailNotifications,
        sms_notifications: profileData.smsNotifications,
        marketing_emails: profileData.marketingEmails
      };

      const result = await db.query(`
        SELECT * FROM app.update_user_profile($1, $2, $3)
      `, [userId, organizationId, JSON.stringify(dbData)]);

      return result.rows[0];
    } catch (error) {
      console.error('Error updating profile:', error);
      throw new Error('Failed to update profile');
    }
  }

  /**
   * Update specific profile fields
   */
  static async updateProfileFields(userId: string, organizationId: string | null, fields: Partial<ProfileData>) {
    try {
      const result = await db.query(`
        SELECT * FROM app.update_user_profile($1, $2, $3)
      `, [userId, organizationId, JSON.stringify(fields)]);

      return result.rows[0];
    } catch (error) {
      console.error('Error updating profile fields:', error);
      throw new Error('Failed to update profile fields');
    }
  }

  // Note: Public profile functionality removed - users can only access their own profile

  /**
   * Delete user profile (soft delete)
   */
  static async deleteProfile(userId: string, organizationId?: string) {
    try {
      await db.query(`
        UPDATE app.user_profiles 
        SET deleted_at = NOW(), updated_at = NOW()
        WHERE user_id = $1 AND (organization_id = $2 OR organization_id IS NULL)
      `, [userId, organizationId]);

      return true;
    } catch (error) {
      console.error('Error deleting profile:', error);
      throw new Error('Failed to delete profile');
    }
  }

  /**
   * Get user's basic information
   */
  static async getUserInfo(userId: string) {
    try {
      const result = await db.query(`
        SELECT 
          id, email, name, avatar_url, first_name, last_name, 
          created_at, updated_at, last_login, is_active
        FROM app.users 
        WHERE id = $1 AND deleted_at IS NULL
      `, [userId]);

      return result.rows[0];
    } catch (error) {
      console.error('Error getting user info:', error);
      throw new Error('Failed to get user info');
    }
  }

  // Note: Profile search functionality removed - users can only access their own profile

  /**
   * Get profile statistics
   */
  static async getProfileStats(userId: string, organizationId?: string) {
    try {
      const result = await db.query(`
        SELECT 
          COUNT(*) as total_profiles,
          COUNT(CASE WHEN profile_visibility = 'public' THEN 1 END) as public_profiles,
          COUNT(CASE WHEN profile_visibility = 'private' THEN 1 END) as private_profiles,
          COUNT(CASE WHEN profile_visibility = 'organization' THEN 1 END) as organization_profiles
        FROM app.user_profiles 
        WHERE organization_id = $1 AND deleted_at IS NULL
      `, [organizationId || userId]);

      return result.rows[0];
    } catch (error) {
      console.error('Error getting profile stats:', error);
      throw new Error('Failed to get profile stats');
    }
  }

  /**
   * Validate profile data
   */
  static validateProfileData(data: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate required fields if provided
    if (data.firstName && (typeof data.firstName !== 'string' || data.firstName.length > 50)) {
      errors.push('First name must be a string with max 50 characters');
    }

    if (data.lastName && (typeof data.lastName !== 'string' || data.lastName.length > 50)) {
      errors.push('Last name must be a string with max 50 characters');
    }

    if (data.phone && !/^[\+]?[1-9][\d]{0,15}$/.test(data.phone)) {
      errors.push('Invalid phone number format');
    }

    if (data.bio && (typeof data.bio !== 'string' || data.bio.length > 500)) {
      errors.push('Bio must be a string with max 500 characters');
    }

    if (data.interests && (!Array.isArray(data.interests) || data.interests.length > 20)) {
      errors.push('Interests must be an array with max 20 items');
    }

    if (data.skills && (!Array.isArray(data.skills) || data.skills.length > 30)) {
      errors.push('Skills must be an array with max 30 items');
    }

    if (data.availability && !['available', 'busy', 'away', 'offline'].includes(data.availability)) {
      errors.push('Invalid availability status');
    }

    if (data.profileVisibility && !['public', 'private', 'organization'].includes(data.profileVisibility)) {
      errors.push('Invalid profile visibility setting');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

export default ProfileService;

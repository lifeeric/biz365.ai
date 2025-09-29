import { pool } from '../db/database';
import EmailService from './emailService';
import { CustomError } from '../utils/customError';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// User interface
export interface UserAttributes {
  id: string;
  email: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  avatar?: string;
  phone?: string;
  role: 'super_admin' | 'admin' | 'manager' | 'agent' | 'viewer';
  status: 'active' | 'inactive' | 'pending' | 'suspended';
  emailVerified: boolean;
  phoneVerified: boolean;
  organizationId?: string;
  organization?: {
    id: string;
    name: string;
    domain?: string;
    plan: string;
    status: string;
  };
  preferences: {
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
    };
    theme: 'light' | 'dark' | 'auto';
    language: string;
    timezone: string;
  };
  metadata: {
    lastLoginAt?: Date;
    loginCount: number;
    createdAt: Date;
    updatedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  role?: string;
  organizationId?: string;
  sendWelcomeEmail?: boolean;
}

export interface UpdateUserData {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatar?: string;
  role?: string;
  status?: string;
  preferences?: any;
}

export class UserService {
  /**
   * Create a new user
   */
  static async createUser(data: CreateUserData): Promise<UserAttributes> {
    try {
      // Check if user already exists
      const existingUser = await this.findUserByEmail(data.email);
      if (existingUser) {
        throw new CustomError('User with this email already exists', 400);
      }

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(data.password, saltRounds);

      // Generate user ID
      const userId = crypto.randomUUID();
      const verificationToken = crypto.randomBytes(32).toString('hex');

      // Create user
      const query = `
        INSERT INTO users (
          id, email, password, first_name, last_name, phone, role, status,
          email_verified, phone_verified, organization_id, preferences,
          metadata, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW()
        ) RETURNING *
      `;

      const userData = {
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        name: `${data.firstName || ''} ${data.lastName || ''}`.trim(),
        preferences: {
          notifications: { email: true, sms: true, push: true },
          theme: 'light',
          language: 'en',
          timezone: 'UTC',
        },
        metadata: {
          loginCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };

      const values = [
        userId,
        data.email,
        hashedPassword,
        userData.firstName,
        userData.lastName,
        data.phone,
        data.role || 'agent',
        'pending',
        false,
        false,
        data.organizationId,
        JSON.stringify(userData.preferences),
        JSON.stringify(userData.metadata),
      ];

      const result = await pool.query(query, values);
      const user = this.mapRowToUser(result.rows[0]);

      // Send welcome email if requested
      if (data.sendWelcomeEmail !== false) {
        try {
          await EmailService.sendWelcomeEmail({
            email: user.email,
            name: user.name || user.firstName || 'User',
            dashboardUrl: `${process.env.FRONTEND_URL}/dashboard`,
          });
          
          console.log(`Welcome email sent to ${user.email}`);
        } catch (emailError) {
          console.error('Failed to send welcome email:', emailError);
          // Don't fail user creation if email fails
        }
      }

      // Send verification email
      try {
        await EmailService.sendVerificationEmail({
          email: user.email,
          name: user.name || user.firstName || 'User',
          verificationToken,
        });
        
        console.log(`Verification email sent to ${user.email}`);
      } catch (emailError) {
        console.error('Failed to send verification email:', emailError);
        // Don't fail user creation if email fails
      }

      return user;
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  /**
   * Find user by email
   */
  static async findUserByEmail(email: string): Promise<UserAttributes | null> {
    try {
      const query = `
        SELECT u.*, o.name as org_name, o.domain as org_domain, o.plan as org_plan, o.status as org_status
        FROM users u
        LEFT JOIN organizations o ON u.organization_id = o.id
        WHERE u.email = $1
      `;
      
      const result = await pool.query(query, [email]);
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return this.mapRowToUser(result.rows[0]);
    } catch (error) {
      console.error('Error finding user by email:', error);
      throw error;
    }
  }

  /**
   * Find user by ID
   */
  static async findUserById(id: string): Promise<UserAttributes | null> {
    try {
      const query = `
        SELECT u.*, o.name as org_name, o.domain as org_domain, o.plan as org_plan, o.status as org_status
        FROM users u
        LEFT JOIN organizations o ON u.organization_id = o.id
        WHERE u.id = $1
      `;
      
      const result = await pool.query(query, [id]);
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return this.mapRowToUser(result.rows[0]);
    } catch (error) {
      console.error('Error finding user by ID:', error);
      throw error;
    }
  }

  /**
   * Update user
   */
  static async updateUser(id: string, data: UpdateUserData): Promise<UserAttributes | null> {
    try {
      const fields: string[] = [];
      const values: any[] = [id];
      let paramCount = 1;

      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) {
          paramCount++;
          const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
          fields.push(`${dbKey} = $${paramCount}`);
          
          if (typeof value === 'object' && value !== null) {
            values.push(JSON.stringify(value));
          } else {
            values.push(value);
          }
        }
      });

      if (fields.length === 0) {
        return await this.findUserById(id);
      }

      // Update name if firstName or lastName changed
      if (data.firstName !== undefined || data.lastName !== undefined) {
        const user = await this.findUserById(id);
        if (user) {
          const newName = `${data.firstName || user.firstName || ''} ${data.lastName || user.lastName || ''}`.trim();
          paramCount++;
          fields.push(`name = $${paramCount}`);
          values.push(newName);
        }
      }

      fields.push('updated_at = NOW()');
      
      const query = `
        UPDATE users 
        SET ${fields.join(', ')}
        WHERE id = $1
        RETURNING *
      `;

      const result = await pool.query(query, values);
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return this.mapRowToUser(result.rows[0]);
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  /**
   * Verify user email
   */
  static async verifyUserEmail(email: string, token: string): Promise<boolean> {
    try {
      // In a real implementation, you would validate the token
      // For now, we'll just update the email_verified field
      const query = `
        UPDATE users 
        SET email_verified = true, status = 'active', updated_at = NOW()
        WHERE email = $1
        RETURNING id
      `;
      
      const result = await pool.query(query, [email]);
      
      return result.rows.length > 0;
    } catch (error) {
      console.error('Error verifying user email:', error);
      throw error;
    }
  }

  /**
   * Authenticate user
   */
  static async authenticateUser(email: string, password: string): Promise<UserAttributes | null> {
    try {
      const user = await this.findUserByEmail(email);
      
      if (!user || !user.password) {
        return null;
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      
      if (!isPasswordValid) {
        return null;
      }

      // Update last login
      await this.updateUserLogin(user.id);

      // Remove password from return object
      const { password: _, ...userWithoutPassword } = user;
      return userWithoutPassword as UserAttributes;
    } catch (error) {
      console.error('Error authenticating user:', error);
      throw error;
    }
  }

  /**
   * Update user login information
   */
  static async updateUserLogin(userId: string): Promise<void> {
    try {
      const query = `
        UPDATE users 
        SET metadata = jsonb_set(
          jsonb_set(metadata, '{lastLoginAt}', to_jsonb(NOW())),
          '{loginCount}', 
          to_jsonb((metadata->>'loginCount')::int + 1)
        ),
        updated_at = NOW()
        WHERE id = $1
      `;
      
      await pool.query(query, [userId]);
    } catch (error) {
      console.error('Error updating user login:', error);
      throw error;
    }
  }

  /**
   * Generate JWT token
   */
  static generateToken(user: UserAttributes): string {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    };

    return jwt.sign(payload, process.env.JWT_SECRET || 'fallback-secret', {
      expiresIn: '7d',
    });
  }

  /**
   * Send password reset email
   */
  static async sendPasswordReset(email: string): Promise<boolean> {
    try {
      const user = await this.findUserByEmail(email);
      
      if (!user) {
        // Don't reveal if user exists or not
        return true;
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      
      // Store reset token (in a real implementation, you'd store this in the database)
      // For now, we'll just send the email
      
      await EmailService.sendPasswordResetEmail({
        email: user.email,
        name: user.name || user.firstName || 'User',
        resetToken,
      });

      return true;
    } catch (error) {
      console.error('Error sending password reset:', error);
      throw error;
    }
  }

  /**
   * Reset user password
   */
  static async resetPassword(email: string, token: string, newPassword: string): Promise<boolean> {
    try {
      // In a real implementation, you would validate the token
      const user = await this.findUserByEmail(email);
      
      if (!user) {
        return false;
      }

      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

      const query = `
        UPDATE users 
        SET password = $2, updated_at = NOW()
        WHERE email = $1
        RETURNING id
      `;
      
      const result = await pool.query(query, [email, hashedPassword]);
      
      return result.rows.length > 0;
    } catch (error) {
      console.error('Error resetting password:', error);
      throw error;
    }
  }

  /**
   * Get users by organization
   */
  static async getUsersByOrganization(organizationId: string, filters: {
    role?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ users: UserAttributes[]; total: number }> {
    try {
      let query = `
        SELECT u.*, o.name as org_name, o.domain as org_domain, o.plan as org_plan, o.status as org_status
        FROM users u
        LEFT JOIN organizations o ON u.organization_id = o.id
        WHERE u.organization_id = $1
      `;
      
      let countQuery = `
        SELECT COUNT(*) FROM users u
        WHERE u.organization_id = $1
      `;
      
      const values: any[] = [organizationId];
      let paramCount = 1;

      // Add filters
      if (filters.role) {
        paramCount++;
        query += ` AND u.role = $${paramCount}`;
        countQuery += ` AND u.role = $${paramCount}`;
        values.push(filters.role);
      }

      if (filters.status) {
        paramCount++;
        query += ` AND u.status = $${paramCount}`;
        countQuery += ` AND u.status = $${paramCount}`;
        values.push(filters.status);
      }

      if (filters.search) {
        paramCount++;
        const searchTerm = `%${filters.search.toLowerCase()}%`;
        query += ` AND (
          LOWER(u.first_name) LIKE $${paramCount} OR 
          LOWER(u.last_name) LIKE $${paramCount} OR 
          LOWER(u.email) LIKE $${paramCount}
        )`;
        countQuery += ` AND (
          LOWER(u.first_name) LIKE $${paramCount} OR 
          LOWER(u.last_name) LIKE $${paramCount} OR 
          LOWER(u.email) LIKE $${paramCount}
        )`;
        values.push(searchTerm);
      }

      query += ' ORDER BY u.created_at DESC';

      // Add pagination
      if (filters.limit) {
        paramCount++;
        query += ` LIMIT $${paramCount}`;
        values.push(filters.limit);
      }

      if (filters.offset) {
        paramCount++;
        query += ` OFFSET $${paramCount}`;
        values.push(filters.offset);
      }

      const [usersResult, countResult] = await Promise.all([
        pool.query(query, values),
        pool.query(countQuery, values.slice(0, paramCount - (filters.limit ? 1 : 0) - (filters.offset ? 1 : 0)))
      ]);

      return {
        users: usersResult.rows.map(row => this.mapRowToUser(row)),
        total: parseInt(countResult.rows[0].count, 10),
      };
    } catch (error) {
      console.error('Error getting users by organization:', error);
      throw error;
    }
  }

  /**
   * Map database row to user object
   */
  private static mapRowToUser(row: any): UserAttributes {
    return {
      id: row.id,
      email: row.email,
      password: row.password,
      firstName: row.first_name,
      lastName: row.last_name,
      name: row.name,
      avatar: row.avatar,
      phone: row.phone,
      role: row.role,
      status: row.status,
      emailVerified: row.email_verified,
      phoneVerified: row.phone_verified,
      organizationId: row.organization_id,
      organization: row.organization_id ? {
        id: row.organization_id,
        name: row.org_name,
        domain: row.org_domain,
        plan: row.org_plan,
        status: row.org_status,
      } : undefined,
      preferences: row.preferences || {
        notifications: { email: true, sms: true, push: true },
        theme: 'light',
        language: 'en',
        timezone: 'UTC',
      },
      metadata: row.metadata || {
        loginCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

export default UserService;

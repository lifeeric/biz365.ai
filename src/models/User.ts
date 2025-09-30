/**
 * Enhanced User Model
 * User model with globally unique email and plan synchronization
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface UserAttributes {
  id: string;
  email: string;                    // Globally unique across all users
  firstName: string;
  lastName: string;
  organizationId: string;
  plan: 'Free' | 'Pro';             // Synced from Plan Master
  planStartDate?: Date;
  planEndDate?: Date;
  isActive: boolean;
  lastLoginAt?: Date;
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserCreationAttributes {
  id?: string;
  email: string;
  firstName: string;
  lastName: string;
  organizationId: string;
  plan?: 'Free' | 'Pro';
  planStartDate?: Date;
  planEndDate?: Date;
  isActive?: boolean;
  lastLoginAt?: Date;
  emailVerified?: boolean;
  emailVerifiedAt?: Date;
  metadata?: Record<string, any>;
}

export class User extends Model<UserAttributes, UserCreationAttributes> {
  public id!: string;
  public email!: string;
  public firstName!: string;
  public lastName!: string;
  public organizationId!: string;
  public plan!: 'Free' | 'Pro';
  public planStartDate?: Date;
  public planEndDate?: Date;
  public isActive!: boolean;
  public lastLoginAt?: Date;
  public emailVerified!: boolean;
  public emailVerifiedAt?: Date;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initUser = (sequelize: Sequelize): typeof User => {
  User.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,                    // Globally unique email
        validate: {
          isEmail: true,
        },
        comment: 'Globally unique email address',
      },
      firstName: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'User first name',
      },
      lastName: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'User last name',
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        comment: 'Organization this user belongs to',
      },
      plan: {
        type: DataTypes.ENUM('Free', 'Pro'),
        allowNull: false,
        defaultValue: 'Free',
        comment: 'User plan (synced from Plan Master)',
      },
      planStartDate: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Plan start date',
      },
      planEndDate: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Plan end date',
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        comment: 'Whether user account is active',
      },
      lastLoginAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Last login timestamp',
      },
      emailVerified: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether email is verified',
      },
      emailVerifiedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Email verification timestamp',
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional user metadata',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'users',
      timestamps: true,
      indexes: [
        {
          fields: ['email'],
          unique: true,
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['plan'],
        },
        {
          fields: ['isActive'],
        },
        {
          fields: ['emailVerified'],
        },
        {
          fields: ['lastLoginAt'],
        },
        {
          fields: ['createdAt'],
        },
      ],
    }
  );

  return User;
};

export default User;

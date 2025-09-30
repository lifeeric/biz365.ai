/**
 * Enhanced User Credits Model
 * Real-time credit tracking with live balances and audit trail
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface UserCreditsAttributes {
  id: string;
  userId: string;
  organizationId: string;
  
  // Live balances by channel
  smsBalance: number;
  emailBalance: number;
  whatsappBalance: number;
  
  // Total credits used (for analytics)
  totalSmsUsed: number;
  totalEmailUsed: number;
  totalWhatsappUsed: number;
  
  // Last usage timestamps
  lastSmsUsage?: Date;
  lastEmailUsage?: Date;
  lastWhatsappUsage?: Date;
  
  // Credit limits (plan-based)
  smsLimit?: number;
  emailLimit?: number;
  whatsappLimit?: number;
  
  // Metadata
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserCreditsCreationAttributes {
  id?: string;
  userId: string;
  organizationId: string;
  smsBalance?: number;
  emailBalance?: number;
  whatsappBalance?: number;
  totalSmsUsed?: number;
  totalEmailUsed?: number;
  totalWhatsappUsed?: number;
  lastSmsUsage?: Date;
  lastEmailUsage?: Date;
  lastWhatsappUsage?: Date;
  smsLimit?: number;
  emailLimit?: number;
  whatsappLimit?: number;
  metadata?: Record<string, any>;
}

export class UserCredits extends Model<UserCreditsAttributes, UserCreditsCreationAttributes> {
  public id!: string;
  public userId!: string;
  public organizationId!: string;
  public smsBalance!: number;
  public emailBalance!: number;
  public whatsappBalance!: number;
  public totalSmsUsed!: number;
  public totalEmailUsed!: number;
  public totalWhatsappUsed!: number;
  public lastSmsUsage?: Date;
  public lastEmailUsage?: Date;
  public lastWhatsappUsage?: Date;
  public smsLimit?: number;
  public emailLimit?: number;
  public whatsappLimit?: number;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initUserCredits = (sequelize: Sequelize): typeof UserCredits => {
  UserCredits.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        comment: 'User this credit belongs to',
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        comment: 'Organization this credit belongs to',
      },
      
      // Live balances
      smsBalance: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Current SMS credit balance',
      },
      emailBalance: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Current Email credit balance',
      },
      whatsappBalance: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Current WhatsApp credit balance',
      },
      
      // Total usage tracking
      totalSmsUsed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total SMS credits used',
      },
      totalEmailUsed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total Email credits used',
      },
      totalWhatsappUsed: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total WhatsApp credits used',
      },
      
      // Last usage timestamps
      lastSmsUsage: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Last SMS usage timestamp',
      },
      lastEmailUsage: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Last Email usage timestamp',
      },
      lastWhatsappUsage: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Last WhatsApp usage timestamp',
      },
      
      // Credit limits
      smsLimit: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'SMS credit limit (plan-based)',
      },
      emailLimit: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Email credit limit (plan-based)',
      },
      whatsappLimit: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'WhatsApp credit limit (plan-based)',
      },
      
      // Metadata
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional credit metadata',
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
      tableName: 'user_credits',
      timestamps: true,
      indexes: [
        {
          fields: ['userId'],
          unique: true,
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['smsBalance'],
        },
        {
          fields: ['emailBalance'],
        },
        {
          fields: ['whatsappBalance'],
        },
        {
          fields: ['lastSmsUsage'],
        },
        {
          fields: ['lastEmailUsage'],
        },
        {
          fields: ['lastWhatsappUsage'],
        },
      ],
    }
  );

  return UserCredits;
};

export default UserCredits;
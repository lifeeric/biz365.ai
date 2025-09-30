/**
 * Credit Rules Model
 * Manages credit calculation rules with versioning and snapshots
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CreditRulesAttributes {
  id: string;
  organizationId: string;
  
  // Rule versioning
  version: string;
  isActive: boolean;
  activeFrom: Date;
  activeUntil?: Date;
  
  // SMS rules
  smsCharsPerCredit: number;        // Characters per SMS credit
  smsMaxLength: number;             // Maximum SMS length
  smsLongMessageMultiplier: number; // Multiplier for long messages
  
  // WhatsApp rules
  whatsappCreditsPerMsg: number;    // Credits per WhatsApp message
  whatsappMediaMultiplier: number;  // Multiplier for media messages
  
  // Email rules
  emailCreditsPerMsg: number;       // Credits per email
  emailAttachmentMultiplier: number; // Multiplier for attachments
  
  // Plan-based limits
  freePlanLimits: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  
  proPlanLimits: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  
  // Metadata
  description?: string;
  createdBy: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreditRulesCreationAttributes {
  id?: string;
  organizationId: string;
  version: string;
  isActive?: boolean;
  activeFrom: Date;
  activeUntil?: Date;
  smsCharsPerCredit: number;
  smsMaxLength?: number;
  smsLongMessageMultiplier?: number;
  whatsappCreditsPerMsg: number;
  whatsappMediaMultiplier?: number;
  emailCreditsPerMsg: number;
  emailAttachmentMultiplier?: number;
  freePlanLimits: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  proPlanLimits: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  description?: string;
  createdBy: string;
  metadata?: Record<string, any>;
}

export class CreditRules extends Model<CreditRulesAttributes, CreditRulesCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public version!: string;
  public isActive!: boolean;
  public activeFrom!: Date;
  public activeUntil?: Date;
  public smsCharsPerCredit!: number;
  public smsMaxLength!: number;
  public smsLongMessageMultiplier!: number;
  public whatsappCreditsPerMsg!: number;
  public whatsappMediaMultiplier!: number;
  public emailCreditsPerMsg!: number;
  public emailAttachmentMultiplier!: number;
  public freePlanLimits!: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  public proPlanLimits!: {
    smsMonthlyLimit: number;
    emailMonthlyLimit: number;
    whatsappMonthlyLimit: number;
  };
  public description?: string;
  public createdBy!: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCreditRules = (sequelize: Sequelize): typeof CreditRules => {
  CreditRules.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        comment: 'Organization these rules belong to',
      },
      
      // Rule versioning
      version: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Rule version identifier',
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether this rule set is currently active',
      },
      activeFrom: {
        type: DataTypes.DATE,
        allowNull: false,
        comment: 'When this rule set becomes active',
      },
      activeUntil: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'When this rule set expires',
      },
      
      // SMS rules
      smsCharsPerCredit: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 50,
        comment: 'Characters per SMS credit',
      },
      smsMaxLength: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 160,
        comment: 'Maximum SMS length',
      },
      smsLongMessageMultiplier: {
        type: DataTypes.DECIMAL(3, 2),
        allowNull: false,
        defaultValue: 1.0,
        comment: 'Multiplier for long messages',
      },
      
      // WhatsApp rules
      whatsappCreditsPerMsg: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        comment: 'Credits per WhatsApp message',
      },
      whatsappMediaMultiplier: {
        type: DataTypes.DECIMAL(3, 2),
        allowNull: false,
        defaultValue: 1.0,
        comment: 'Multiplier for media messages',
      },
      
      // Email rules
      emailCreditsPerMsg: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        comment: 'Credits per email',
      },
      emailAttachmentMultiplier: {
        type: DataTypes.DECIMAL(3, 2),
        allowNull: false,
        defaultValue: 1.0,
        comment: 'Multiplier for attachments',
      },
      
      // Plan-based limits
      freePlanLimits: {
        type: DataTypes.JSONB,
        allowNull: false,
        comment: 'Monthly limits for free plan',
      },
      proPlanLimits: {
        type: DataTypes.JSONB,
        allowNull: false,
        comment: 'Monthly limits for pro plan',
      },
      
      // Metadata
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Rule set description',
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false,
        comment: 'User who created this rule set',
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional rule metadata',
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
      tableName: 'credit_rules',
      timestamps: true,
      indexes: [
        {
          fields: ['organizationId'],
        },
        {
          fields: ['version'],
        },
        {
          fields: ['isActive'],
        },
        {
          fields: ['activeFrom'],
        },
        {
          fields: ['activeUntil'],
        },
        {
          fields: ['organizationId', 'isActive'],
        },
        {
          fields: ['organizationId', 'activeFrom'],
        },
      ],
    }
  );

  return CreditRules;
};

export default CreditRules;

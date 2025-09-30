/**
 * Credit Ledger Model
 * Comprehensive audit trail for all credit transactions
 */

import { DataTypes, Model, Sequelize } from 'sequelize';
import { Op } from 'sequelize';

export interface CreditLedgerAttributes {
  id: string;
  userId: string;
  organizationId: string;
  campaignId?: string;
  
  // Transaction details
  channel: 'SMS' | 'Email' | 'WhatsApp';
  action: 'send' | 'schedule' | 'refund' | 'topup' | 'deduction';
  units: number;                    // Number of messages/emails sent
  
  // Credit calculation
  creditsDebited: number;           // Credits deducted
  creditsRefunded?: number;        // Credits refunded (if applicable)
  
  // Rule snapshot (for audit consistency)
  ruleSnapshot: {
    smsCharsPerCredit?: number;
    whatsappCreditsPerMsg?: number;
    emailCreditsPerMsg?: number;
    ruleVersion: string;
    appliedAt: Date;
  };
  
  // Transaction metadata
  batchSize?: number;               // Size of batch sent
  audienceSize?: number;            // Total audience size
  campaignName?: string;            // Campaign name for reference
  
  // Status and tracking
  status: 'success' | 'failed' | 'partial' | 'pending' | 'refunded';
  idempotencyKey?: string;          // Prevent double-charging
  
  // Error handling
  errorMessage?: string;
  retryCount?: number;
  
  // Audit fields
  processedAt?: Date;
  refundedAt?: Date;
  notes?: string;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface CreditLedgerCreationAttributes {
  id?: string;
  userId: string;
  organizationId: string;
  campaignId?: string;
  channel: 'SMS' | 'Email' | 'WhatsApp';
  action: 'send' | 'schedule' | 'refund' | 'topup' | 'deduction';
  units: number;
  creditsDebited: number;
  creditsRefunded?: number;
  ruleSnapshot: {
    smsCharsPerCredit?: number;
    whatsappCreditsPerMsg?: number;
    emailCreditsPerMsg?: number;
    ruleVersion: string;
    appliedAt: Date;
  };
  batchSize?: number;
  audienceSize?: number;
  campaignName?: string;
  status: 'success' | 'failed' | 'partial' | 'pending' | 'refunded';
  idempotencyKey?: string;
  errorMessage?: string;
  retryCount?: number;
  processedAt?: Date;
  refundedAt?: Date;
  notes?: string;
}

export class CreditLedger extends Model<CreditLedgerAttributes, CreditLedgerCreationAttributes> {
  public id!: string;
  public userId!: string;
  public organizationId!: string;
  public campaignId?: string;
  public channel!: 'SMS' | 'Email' | 'WhatsApp';
  public action!: 'send' | 'schedule' | 'refund' | 'topup' | 'deduction';
  public units!: number;
  public creditsDebited!: number;
  public creditsRefunded?: number;
  public ruleSnapshot!: {
    smsCharsPerCredit?: number;
    whatsappCreditsPerMsg?: number;
    emailCreditsPerMsg?: number;
    ruleVersion: string;
    appliedAt: Date;
  };
  public batchSize?: number;
  public audienceSize?: number;
  public campaignName?: string;
  public status!: 'success' | 'failed' | 'partial' | 'pending' | 'refunded';
  public idempotencyKey?: string;
  public errorMessage?: string;
  public retryCount?: number;
  public processedAt?: Date;
  public refundedAt?: Date;
  public notes?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCreditLedger = (sequelize: Sequelize): typeof CreditLedger => {
  CreditLedger.init(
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
        comment: 'User who owns this credit transaction',
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        comment: 'Organization this transaction belongs to',
      },
      campaignId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'campaigns',
          key: 'id',
        },
        comment: 'Campaign associated with this transaction',
      },
      
      // Transaction details
      channel: {
        type: DataTypes.ENUM('SMS', 'Email', 'WhatsApp'),
        allowNull: false,
        comment: 'Communication channel',
      },
      action: {
        type: DataTypes.ENUM('send', 'schedule', 'refund', 'topup', 'deduction'),
        allowNull: false,
        comment: 'Type of credit action',
      },
      units: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: 'Number of messages/emails sent',
      },
      
      // Credit calculation
      creditsDebited: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: 'Credits deducted from balance',
      },
      creditsRefunded: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Credits refunded (if applicable)',
      },
      
      // Rule snapshot
      ruleSnapshot: {
        type: DataTypes.JSONB,
        allowNull: false,
        comment: 'Snapshot of credit rules used for audit consistency',
      },
      
      // Transaction metadata
      batchSize: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Size of batch sent',
      },
      audienceSize: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Total audience size',
      },
      campaignName: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Campaign name for reference',
      },
      
      // Status and tracking
      status: {
        type: DataTypes.ENUM('success', 'failed', 'partial', 'pending', 'refunded'),
        allowNull: false,
        comment: 'Transaction status',
      },
      idempotencyKey: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Idempotency key to prevent double-charging',
      },
      
      // Error handling
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Error message if transaction failed',
      },
      retryCount: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 0,
        comment: 'Number of retry attempts',
      },
      
      // Audit fields
      processedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'When transaction was processed',
      },
      refundedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'When credits were refunded',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Additional transaction notes',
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
      tableName: 'credit_ledger',
      timestamps: true,
      indexes: [
        {
          fields: ['userId'],
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['campaignId'],
        },
        {
          fields: ['channel'],
        },
        {
          fields: ['action'],
        },
        {
          fields: ['status'],
        },
        {
          fields: ['createdAt'],
        },
        {
          fields: ['idempotencyKey'],
          unique: true,
          where: {
            idempotencyKey: {
              [Op.ne]: null,
            },
          },
        },
        {
          fields: ['userId', 'createdAt'],
        },
        {
          fields: ['organizationId', 'createdAt'],
        },
        {
          fields: ['campaignId', 'createdAt'],
        },
      ],
    }
  );

  return CreditLedger;
};

export default CreditLedger;

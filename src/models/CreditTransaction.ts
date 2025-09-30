import { Model, DataTypes, Sequelize } from 'sequelize';

export enum TransactionType {
  PURCHASE = 'purchase',
  USAGE = 'usage',
  REFUND = 'refund',
  BONUS = 'bonus',
  ADMIN_ADJUSTMENT = 'admin_adjustment',
}

export enum TransactionChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

export interface CreditTransactionAttributes {
  id: string;
  userId: string;
  organizationId?: string;
  type: TransactionType;
  channel: TransactionChannel;
  amount: number;
  description?: string;
  campaignId?: string;
  referenceId?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreditTransactionCreationAttributes {
  id?: string;
  userId: string;
  organizationId?: string;
  type: TransactionType;
  channel: TransactionChannel;
  amount: number;
  description?: string;
  campaignId?: string;
  referenceId?: string;
  metadata?: Record<string, any>;
}

class CreditTransaction extends Model<CreditTransactionAttributes, CreditTransactionCreationAttributes> {
  public id!: string;
  public userId!: string;
  public organizationId?: string;
  public type!: TransactionType;
  public channel!: TransactionChannel;
  public amount!: number;
  public description?: string;
  public campaignId?: string;
  public referenceId?: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCreditTransaction = (sequelize: Sequelize) => {
  CreditTransaction.init(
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
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      type: {
        type: DataTypes.ENUM(...Object.values(TransactionType)),
        allowNull: false,
      },
      channel: {
        type: DataTypes.ENUM(...Object.values(TransactionChannel)),
        allowNull: false,
      },
      amount: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      campaignId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'campaigns',
          key: 'id',
        },
      },
      referenceId: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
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
      tableName: 'credit_transactions',
      timestamps: true,
    }
  );

  return CreditTransaction;
};

export default CreditTransaction;

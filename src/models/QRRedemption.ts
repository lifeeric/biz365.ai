import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// QR Redemption attributes interface
interface QRRedemptionAttributes {
  id: string;
  qr_code_id: string;
  scan_id: string;
  organization_id: string;
  customer_id?: string;
  customer_email?: string;
  customer_phone?: string;
  customer_name?: string;
  reward_type: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  reward_value?: number;
  redemption_code?: string;
  status: 'pending' | 'redeemed' | 'expired' | 'cancelled';
  redeemed_at?: Date;
  redeemed_by?: string;
  store_id?: string;
  notes?: string;
  verification_data?: any;
  created_at: Date;
  updated_at: Date;
}

// Optional attributes for creation
interface QRRedemptionCreationAttributes extends Optional<QRRedemptionAttributes, 'id' | 'customer_id' | 'customer_email' | 'customer_phone' | 'customer_name' | 'reward_value' | 'redemption_code' | 'redeemed_at' | 'redeemed_by' | 'store_id' | 'notes' | 'verification_data' | 'created_at' | 'updated_at'> {}

export class QRRedemption extends Model<QRRedemptionAttributes, QRRedemptionCreationAttributes> implements QRRedemptionAttributes {
  public id!: string;
  public qr_code_id!: string;
  public scan_id!: string;
  public organization_id!: string;
  public customer_id?: string;
  public customer_email?: string;
  public customer_phone?: string;
  public customer_name?: string;
  public reward_type!: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  public reward_value?: number;
  public redemption_code?: string;
  public status!: 'pending' | 'redeemed' | 'expired' | 'cancelled';
  public redeemed_at?: Date;
  public redeemed_by?: string;
  public store_id?: string;
  public notes?: string;
  public verification_data?: any;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isRedeemed(): boolean {
    return this.status === 'redeemed';
  }

  public isExpired(): boolean {
    return this.status === 'expired';
  }

  public isPending(): boolean {
    return this.status === 'pending';
  }

  public canBeRedeemed(): boolean {
    return this.status === 'pending';
  }

  public generateRedemptionCode(): string {
    if (this.redemption_code) return this.redemption_code;
    
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `QR${timestamp}${random}`.toUpperCase();
  }
}

// Initialize the model
QRRedemption.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    qr_code_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'qr_codes',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    scan_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'qr_scans',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    organization_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'organizations',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    customer_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'customers',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Customer ID if user registered during redemption'
    },
    customer_email: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Customer email collected during redemption'
    },
    customer_phone: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Customer phone number collected during redemption'
    },
    customer_name: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Customer name collected during redemption'
    },
    reward_type: {
      type: DataTypes.ENUM('discount', 'loyalty_points', 'cashback', 'free_item', 'custom'),
      allowNull: false
    },
    reward_value: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Value of the redeemed reward'
    },
    redemption_code: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
      comment: 'Unique redemption code for verification'
    },
    status: {
      type: DataTypes.ENUM('pending', 'redeemed', 'expired', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending'
    },
    redeemed_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'When the reward was actually redeemed'
    },
    redeemed_by: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Staff member who processed the redemption'
    },
    store_id: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: 'Store where redemption took place'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Additional notes about the redemption'
    },
    verification_data: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Additional verification data'
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'qr_redemptions',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['qr_code_id']
      },
      {
        fields: ['scan_id']
      },
      {
        fields: ['organization_id']
      },
      {
        fields: ['customer_id']
      },
      {
        fields: ['customer_email']
      },
      {
        fields: ['customer_phone']
      },
      {
        fields: ['redemption_code'],
        unique: true
      },
      {
        fields: ['status']
      },
      {
        fields: ['redeemed_at']
      }
    ]
  }
);

export default QRRedemption;

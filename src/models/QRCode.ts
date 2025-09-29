import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// QR Code attributes interface
interface QRCodeAttributes {
  id: string;
  organization_id: string;
  name: string;
  title: string;
  description?: string;
  qr_code_data: string;
  qr_code_url: string;
  reward_type: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  reward_value?: number;
  reward_description?: string;
  target_segments?: string[];
  terms_conditions?: string;
  redemption_limit?: number;
  per_customer_limit?: number;
  applicable_stores?: string[];
  expiry_date?: Date;
  reminder_settings?: any;
  landing_page_design?: any;
  status: 'draft' | 'active' | 'paused' | 'expired' | 'archived';
  scan_count: number;
  redemption_count: number;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

// Optional attributes for creation
interface QRCodeCreationAttributes extends Optional<QRCodeAttributes, 'id' | 'description' | 'reward_value' | 'reward_description' | 'target_segments' | 'terms_conditions' | 'redemption_limit' | 'per_customer_limit' | 'applicable_stores' | 'expiry_date' | 'reminder_settings' | 'landing_page_design' | 'created_by' | 'created_at' | 'updated_at'> {}

export class QRCode extends Model<QRCodeAttributes, QRCodeCreationAttributes> implements QRCodeAttributes {
  public id!: string;
  public organization_id!: string;
  public name!: string;
  public title!: string;
  public description?: string;
  public qr_code_data!: string;
  public qr_code_url!: string;
  public reward_type!: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  public reward_value?: number;
  public reward_description?: string;
  public target_segments?: string[];
  public terms_conditions?: string;
  public redemption_limit?: number;
  public per_customer_limit?: number;
  public applicable_stores?: string[];
  public expiry_date?: Date;
  public reminder_settings?: any;
  public landing_page_design?: any;
  public status!: 'draft' | 'active' | 'paused' | 'expired' | 'archived';
  public scan_count!: number;
  public redemption_count!: number;
  public created_by?: string;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isExpired(): boolean {
    if (!this.expiry_date) return false;
    return new Date() > this.expiry_date;
  }

  public isActive(): boolean {
    return this.status === 'active' && !this.isExpired();
  }

  public canRedeem(customerId?: string): boolean {
    if (!this.isActive()) return false;
    if (this.redemption_limit && this.redemption_count >= this.redemption_limit) return false;
    return true;
  }

  public getLandingPageUrl(): string {
    return `${process.env.FRONTEND_URL}/qr/${this.qr_code_url}`;
  }
}

// Initialize the model
QRCode.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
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
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Internal name for QR code identification'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Public title shown on landing page'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Description of the QR code offer'
    },
    qr_code_data: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'QR code data/content'
    },
    qr_code_url: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'Unique URL for this QR code'
    },
    reward_type: {
      type: DataTypes.ENUM('discount', 'loyalty_points', 'cashback', 'free_item', 'custom'),
      allowNull: false,
      defaultValue: 'discount'
    },
    reward_value: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Value of the reward (percentage for discount, amount for cashback, points for loyalty)'
    },
    reward_description: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Human readable reward description'
    },
    target_segments: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: ['new', 'existing'],
      comment: 'Customer segments that can redeem (new, existing, both)'
    },
    terms_conditions: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Terms and conditions for redemption'
    },
    redemption_limit: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Maximum number of redemptions allowed'
    },
    per_customer_limit: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 1,
      comment: 'Maximum redemptions per customer'
    },
    applicable_stores: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Store IDs where this QR code is valid (null for all stores)'
    },
    expiry_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Expiry date for the offer'
    },
    reminder_settings: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Reminder settings for expiry notifications'
    },
    landing_page_design: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Landing page customization settings'
    },
    status: {
      type: DataTypes.ENUM('draft', 'active', 'paused', 'expired', 'archived'),
      allowNull: false,
      defaultValue: 'draft'
    },
    scan_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: 'Total number of scans'
    },
    redemption_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: 'Total number of redemptions'
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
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
    tableName: 'qr_codes',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['organization_id']
      },
      {
        fields: ['qr_code_url'],
        unique: true
      },
      {
        fields: ['status']
      },
      {
        fields: ['created_by']
      },
      {
        fields: ['expiry_date']
      }
    ]
  }
);

export default QRCode;

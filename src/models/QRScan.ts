import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// QR Scan attributes interface
interface QRScanAttributes {
  id: string;
  qr_code_id: string;
  organization_id: string;
  customer_id?: string;
  scan_ip?: string;
  user_agent?: string;
  referrer?: string;
  device_info?: any;
  location_data?: any;
  is_redeemed: boolean;
  redemption_data?: any;
  customer_data?: any;
  scan_timestamp: Date;
  created_at: Date;
  updated_at: Date;
}

// Optional attributes for creation
interface QRScanCreationAttributes extends Optional<QRScanAttributes, 'id' | 'customer_id' | 'scan_ip' | 'user_agent' | 'referrer' | 'device_info' | 'location_data' | 'redemption_data' | 'customer_data' | 'created_at' | 'updated_at'> {}

export class QRScan extends Model<QRScanAttributes, QRScanCreationAttributes> implements QRScanAttributes {
  public id!: string;
  public qr_code_id!: string;
  public organization_id!: string;
  public customer_id?: string;
  public scan_ip?: string;
  public user_agent?: string;
  public referrer?: string;
  public device_info?: any;
  public location_data?: any;
  public is_redeemed!: boolean;
  public redemption_data?: any;
  public customer_data?: any;
  public scan_timestamp!: Date;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public getDeviceType(): string {
    if (!this.device_info) return 'unknown';
    return this.device_info.type || 'unknown';
  }

  public getLocation(): string {
    if (!this.location_data) return 'unknown';
    const { city, country } = this.location_data;
    return city && country ? `${city}, ${country}` : 'unknown';
  }

  public isFromMobile(): boolean {
    return this.device_info?.type === 'mobile' || this.device_info?.type === 'tablet';
  }
}

// Initialize the model
QRScan.init(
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
      comment: 'Customer ID if user is registered, null for anonymous scans'
    },
    scan_ip: {
      type: DataTypes.INET,
      allowNull: true,
      comment: 'IP address of the scanner'
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'User agent string from the scanner'
    },
    referrer: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Referrer URL if available'
    },
    device_info: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Device information (type, OS, browser)'
    },
    location_data: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Location data if available (city, country, coordinates)'
    },
    is_redeemed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether the reward was redeemed'
    },
    redemption_data: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Redemption details and customer data collected'
    },
    customer_data: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Customer contact and behavioral data collected'
    },
    scan_timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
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
    tableName: 'qr_scans',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['qr_code_id']
      },
      {
        fields: ['organization_id']
      },
      {
        fields: ['customer_id']
      },
      {
        fields: ['is_redeemed']
      },
      {
        fields: ['scan_timestamp']
      },
      {
        fields: ['scan_ip']
      }
    ]
  }
);

export default QRScan;

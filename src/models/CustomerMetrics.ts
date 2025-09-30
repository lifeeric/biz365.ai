/**
 * Customer Metrics Model
 * Enhanced model for AOV (Average Order Value) and Purchase Frequency calculations
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CustomerMetricsAttributes {
  id: string;
  customerId: string;
  organizationId: string;
  
  // AOV (Average Order Value) Metrics
  lifetimeAov: number;           // Lifetime AOV
  aov90d: number;               // AOV for last 90 days
  aov180d: number;              // AOV for last 180 days
  aov365d: number;              // AOV for last 365 days
  
  // Frequency (Inter-purchase Time) Metrics
  lastGapDays: number | null;   // Days since last order
  avgGapDays: number | null;    // Average gap between orders
  medianGapDays: number | null; // Median gap (robust to outliers)
  gapStdDays: number | null;    // Standard deviation of gaps
  
  // Order Statistics
  totalOrders: number;          // Total number of orders
  totalSpent: number;           // Total amount spent
  firstOrderAt: Date | null;    // Date of first order
  lastOrderAt: Date | null;     // Date of last order
  
  // Frequency Classification
  frequencyType: 'short' | 'regular' | 'wide' | 'irregular' | 'new';
  
  // AOV Trend (for time series analysis)
  aovTrend: 'increasing' | 'decreasing' | 'stable' | 'new';
  
  // Metadata
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerMetricsCreationAttributes {
  id?: string;
  customerId: string;
  organizationId: string;
  lifetimeAov?: number;
  aov90d?: number;
  aov180d?: number;
  aov365d?: number;
  lastGapDays?: number | null;
  avgGapDays?: number | null;
  medianGapDays?: number | null;
  gapStdDays?: number | null;
  totalOrders?: number;
  totalSpent?: number;
  firstOrderAt?: Date | null;
  lastOrderAt?: Date | null;
  frequencyType?: 'short' | 'regular' | 'wide' | 'irregular' | 'new';
  aovTrend?: 'increasing' | 'decreasing' | 'stable' | 'new';
  metadata?: Record<string, any>;
}

export class CustomerMetrics extends Model<CustomerMetricsAttributes, CustomerMetricsCreationAttributes> {
  public id!: string;
  public customerId!: string;
  public organizationId!: string;
  public lifetimeAov!: number;
  public aov90d!: number;
  public aov180d!: number;
  public aov365d!: number;
  public lastGapDays!: number | null;
  public avgGapDays!: number | null;
  public medianGapDays!: number | null;
  public gapStdDays!: number | null;
  public totalOrders!: number;
  public totalSpent!: number;
  public firstOrderAt!: Date | null;
  public lastOrderAt!: Date | null;
  public frequencyType!: 'short' | 'regular' | 'wide' | 'irregular' | 'new';
  public aovTrend!: 'increasing' | 'decreasing' | 'stable' | 'new';
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCustomerMetrics = (sequelize: Sequelize): typeof CustomerMetrics => {
  CustomerMetrics.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      customerId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'customers',
          key: 'id',
        },
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      
      // AOV Metrics
      lifetimeAov: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Lifetime Average Order Value',
      },
      aov90d: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'AOV for last 90 days',
      },
      aov180d: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'AOV for last 180 days',
      },
      aov365d: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'AOV for last 365 days',
      },
      
      // Frequency Metrics
      lastGapDays: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Days since last order',
      },
      avgGapDays: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
        comment: 'Average gap between orders in days',
      },
      medianGapDays: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
        comment: 'Median gap between orders in days',
      },
      gapStdDays: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
        comment: 'Standard deviation of gaps in days',
      },
      
      // Order Statistics
      totalOrders: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total number of orders',
      },
      totalSpent: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Total amount spent',
      },
      firstOrderAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Date of first order',
      },
      lastOrderAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Date of last order',
      },
      
      // Classifications
      frequencyType: {
        type: DataTypes.ENUM('short', 'regular', 'wide', 'irregular', 'new'),
        allowNull: false,
        defaultValue: 'new',
        comment: 'Frequency classification',
      },
      aovTrend: {
        type: DataTypes.ENUM('increasing', 'decreasing', 'stable', 'new'),
        allowNull: false,
        defaultValue: 'new',
        comment: 'AOV trend classification',
      },
      
      // Metadata
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional metrics and metadata',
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
      tableName: 'customer_metrics',
      timestamps: true,
      indexes: [
        {
          fields: ['customerId'],
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['customerId', 'organizationId'],
          unique: true,
        },
        {
          fields: ['lifetimeAov'],
        },
        {
          fields: ['frequencyType'],
        },
        {
          fields: ['lastOrderAt'],
        },
      ],
    }
  );

  return CustomerMetrics;
};

export default CustomerMetrics;

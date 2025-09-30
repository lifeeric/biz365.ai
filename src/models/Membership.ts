/**
 * Membership Model
 * Stores customer membership and loyalty program data
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface MembershipAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  status: 'active' | 'inactive' | 'suspended';
  totalSpent: number;
  totalOrders: number;
  averageOrderValue: number;
  benefits: string[];
  points: number;
  joinedDate: Date;
  lastOrderDate?: Date;
  notes?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface MembershipCreationAttributes {
  id?: string;
  organizationId: string;
  customerId: string;
  tier?: 'bronze' | 'silver' | 'gold' | 'platinum';
  status?: 'active' | 'inactive' | 'suspended';
  totalSpent?: number;
  totalOrders?: number;
  averageOrderValue?: number;
  benefits?: string[];
  points?: number;
  joinedDate?: Date;
  lastOrderDate?: Date;
  notes?: string;
  metadata?: Record<string, any>;
}

class Membership extends Model<MembershipAttributes, MembershipCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public customerId!: string;
  public tier!: 'bronze' | 'silver' | 'gold' | 'platinum';
  public status!: 'active' | 'inactive' | 'suspended';
  public totalSpent!: number;
  public totalOrders!: number;
  public averageOrderValue!: number;
  public benefits!: string[];
  public points!: number;
  public joinedDate!: Date;
  public lastOrderDate?: Date;
  public notes?: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initMembership = (sequelize: Sequelize) => {
  Membership.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'organization_id',
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      customerId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'customer_id',
        references: {
          model: 'customers',
          key: 'id',
        },
      },
      tier: {
        type: DataTypes.ENUM('bronze', 'silver', 'gold', 'platinum'),
        defaultValue: 'bronze',
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'suspended'),
        defaultValue: 'active',
        allowNull: false,
      },
      totalSpent: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'total_spent',
      },
      totalOrders: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: 'total_orders',
      },
      averageOrderValue: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'average_order_value',
      },
      benefits: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: [],
        allowNull: false,
      },
      points: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      joinedDate: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'joined_date',
        defaultValue: DataTypes.NOW,
      },
      lastOrderDate: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'last_order_date',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'updated_at',
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'memberships',
      timestamps: true,
      indexes: [
        {
          fields: ['organization_id'],
        },
        {
          fields: ['customer_id'],
        },
        {
          fields: ['tier'],
        },
        {
          fields: ['status'],
        },
        {
          fields: ['joined_date'],
        },
        {
          unique: true,
          fields: ['organization_id', 'customer_id'],
        },
      ],
    }
  );

  return Membership;
};

export { Membership };

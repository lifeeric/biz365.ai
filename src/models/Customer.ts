/**
 * Customer Model
 * Stores customer information and analytics
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CustomerAttributes {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderDate?: Date;
  status: 'active' | 'inactive' | 'suspended';
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerCreationAttributes {
  id?: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  tier?: 'bronze' | 'silver' | 'gold' | 'platinum';
  totalOrders?: number;
  totalSpent?: number;
  averageOrderValue?: number;
  lastOrderDate?: Date;
  status?: 'active' | 'inactive' | 'suspended';
  metadata?: Record<string, any>;
}

class Customer extends Model<CustomerAttributes, CustomerCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public firstName!: string;
  public lastName!: string;
  public email!: string;
  public phone?: string;
  public tier!: 'bronze' | 'silver' | 'gold' | 'platinum';
  public totalOrders!: number;
  public totalSpent!: number;
  public averageOrderValue!: number;
  public lastOrderDate?: Date;
  public status!: 'active' | 'inactive' | 'suspended';
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCustomer = (sequelize: Sequelize) => {
  Customer.init(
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
      firstName: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'first_name',
      },
      lastName: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'last_name',
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
      },
      tier: {
        type: DataTypes.ENUM('bronze', 'silver', 'gold', 'platinum'),
        defaultValue: 'bronze',
        allowNull: false,
      },
      totalOrders: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: 'total_orders',
      },
      totalSpent: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'total_spent',
      },
      averageOrderValue: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'average_order_value',
      },
      lastOrderDate: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'last_order_date',
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'suspended'),
        defaultValue: 'active',
        allowNull: false,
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
      tableName: 'customers',
      timestamps: true,
      indexes: [
        {
          fields: ['organization_id'],
        },
        {
          fields: ['email'],
        },
        {
          fields: ['tier'],
        },
        {
          fields: ['status'],
        },
      ],
    }
  );

  return Customer;
};

export { Customer };

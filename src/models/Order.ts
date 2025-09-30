/**
 * Order Model
 * Tracks individual customer orders for AOV and frequency calculations
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface OrderAttributes {
  id: string;
  customerId: string;
  organizationId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'cancelled' | 'refunded';
  orderDate: Date;
  paymentMethod?: string;
  items?: Array<{
    name: string;
    quantity: number;
    price: number;
    category?: string;
  }>;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderCreationAttributes {
  id?: string;
  customerId: string;
  organizationId: string;
  orderNumber: string;
  amount: number;
  currency?: string;
  status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
  orderDate?: Date;
  paymentMethod?: string;
  items?: Array<{
    name: string;
    quantity: number;
    price: number;
    category?: string;
  }>;
  metadata?: Record<string, any>;
}

export class Order extends Model<OrderAttributes, OrderCreationAttributes> {
  public id!: string;
  public customerId!: string;
  public organizationId!: string;
  public orderNumber!: string;
  public amount!: number;
  public currency!: string;
  public status!: 'pending' | 'completed' | 'cancelled' | 'refunded';
  public orderDate!: Date;
  public paymentMethod?: string;
  public items?: Array<{
    name: string;
    quantity: number;
    price: number;
    category?: string;
  }>;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initOrder = (sequelize: Sequelize): typeof Order => {
  Order.init(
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
      orderNumber: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Unique order number',
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        comment: 'Order total amount',
      },
      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: 'USD',
        comment: 'Currency code (ISO 4217)',
      },
      status: {
        type: DataTypes.ENUM('pending', 'completed', 'cancelled', 'refunded'),
        allowNull: false,
        defaultValue: 'completed',
        comment: 'Order status',
      },
      orderDate: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        comment: 'Date when order was placed',
      },
      paymentMethod: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Payment method used',
      },
      items: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Order items details',
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional order metadata',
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
      tableName: 'orders',
      timestamps: true,
      indexes: [
        {
          fields: ['customerId'],
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['orderNumber'],
          unique: true,
        },
        {
          fields: ['orderDate'],
        },
        {
          fields: ['status'],
        },
        {
          fields: ['customerId', 'orderDate'],
        },
        {
          fields: ['organizationId', 'orderDate'],
        },
      ],
    }
  );

  return Order;
};

export default Order;

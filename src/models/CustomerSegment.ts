import { Model, DataTypes, Sequelize } from 'sequelize';

export interface CustomerSegmentAttributes {
  id: string;
  organizationId?: string;
  segmentId?: string;
  segmentName?: string;
  name: string;
  description?: string;
  criteria: Record<string, any>;
  customerCount: number;
  isActive: boolean;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerSegmentCreationAttributes {
  id?: string;
  organizationId?: string;
  name: string;
  description?: string;
  criteria: Record<string, any>;
  customerCount?: number;
  isActive?: boolean;
  metadata?: Record<string, any>;
}

class CustomerSegment extends Model<CustomerSegmentAttributes, CustomerSegmentCreationAttributes> {
  public id!: string;
  public organizationId?: string;
  public name!: string;
  public description?: string;
  public criteria!: Record<string, any>;
  public customerCount!: number;
  public isActive!: boolean;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCustomerSegment = (sequelize: Sequelize) => {
  CustomerSegment.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      criteria: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      customerCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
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
      tableName: 'customer_segments',
      timestamps: true,
    }
  );

  return CustomerSegment;
};

export default CustomerSegment;

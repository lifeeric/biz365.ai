import { Model, DataTypes, Sequelize } from 'sequelize';

export interface OrganizationAttributes {
  id: string;
  name: string;
  description?: string;
  website?: string;
  logo?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isActive: boolean;
  settings?: Record<string, any>;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationCreationAttributes {
  id?: string;
  name: string;
  description?: string;
  website?: string;
  logo?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isActive?: boolean;
  settings?: Record<string, any>;
  metadata?: Record<string, any>;
}

class Organization extends Model<OrganizationAttributes, OrganizationCreationAttributes> {
  public id!: string;
  public name!: string;
  public description?: string;
  public website?: string;
  public logo?: string;
  public contactEmail?: string;
  public contactPhone?: string;
  public address?: string;
  public isActive!: boolean;
  public settings?: Record<string, any>;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initOrganization = (sequelize: Sequelize) => {
  Organization.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      website: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      logo: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      contactEmail: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      contactPhone: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
      },
      settings: {
        type: DataTypes.JSONB,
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
      tableName: 'organizations',
      timestamps: true,
    }
  );

  return Organization;
};

export default Organization;

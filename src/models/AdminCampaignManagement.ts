import { Model, DataTypes, Sequelize } from 'sequelize';

export interface AdminCampaignManagementAttributes {
  id: string;
  adminId: string;
  action: string;
  targetType: 'event' | 'template' | 'campaign' | 'system';
  targetId?: string;
  changes?: Record<string, any>;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminCampaignManagementCreationAttributes {
  id?: string;
  adminId: string;
  action: string;
  targetType: 'event' | 'template' | 'campaign' | 'system';
  targetId?: string;
  changes?: Record<string, any>;
  metadata?: Record<string, any>;
}

class AdminCampaignManagement extends Model<AdminCampaignManagementAttributes, AdminCampaignManagementCreationAttributes> {
  public id!: string;
  public adminId!: string;
  public action!: string;
  public targetType!: 'event' | 'template' | 'campaign' | 'system';
  public targetId?: string;
  public changes?: Record<string, any>;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initAdminCampaignManagement = (sequelize: Sequelize) => {
  AdminCampaignManagement.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      adminId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
      },
      action: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      targetType: {
        type: DataTypes.ENUM('event', 'template', 'campaign', 'system'),
        allowNull: false,
      },
      targetId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      changes: {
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
      tableName: 'admin_campaign_management',
      timestamps: true,
    }
  );

  return AdminCampaignManagement;
};

export default AdminCampaignManagement;

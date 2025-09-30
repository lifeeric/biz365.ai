/**
 * Campaign Performance Model
 * Stores detailed campaign performance data
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CampaignPerformanceAttributes {
  id: string;
  campaignId: string;
  organizationId: string;
  reach: number;
  clicks: number;
  conversions: number;
  revenue: number;
  impressions: number;
  uniqueVisitors: number;
  bounceRate: number;
  averageSessionDuration: number;
  lastUpdated: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignPerformanceCreationAttributes {
  id?: string;
  campaignId: string;
  organizationId: string;
  reach?: number;
  clicks?: number;
  conversions?: number;
  revenue?: number;
  impressions?: number;
  uniqueVisitors?: number;
  bounceRate?: number;
  averageSessionDuration?: number;
  lastUpdated?: Date;
}

class CampaignPerformance extends Model<CampaignPerformanceAttributes, CampaignPerformanceCreationAttributes> {
  public id!: string;
  public campaignId!: string;
  public organizationId!: string;
  public reach!: number;
  public clicks!: number;
  public conversions!: number;
  public revenue!: number;
  public impressions!: number;
  public uniqueVisitors!: number;
  public bounceRate!: number;
  public averageSessionDuration!: number;
  public lastUpdated!: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCampaignPerformance = (sequelize: Sequelize) => {
  CampaignPerformance.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      campaignId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'campaign_id',
        references: {
          model: 'campaigns',
          key: 'id',
        },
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
      reach: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      clicks: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      conversions: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      revenue: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false,
      },
      impressions: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      uniqueVisitors: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: 'unique_visitors',
      },
      bounceRate: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'bounce_rate',
        comment: 'Bounce rate percentage',
      },
      averageSessionDuration: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: 'average_session_duration',
        comment: 'Average session duration in seconds',
      },
      lastUpdated: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'last_updated',
        defaultValue: DataTypes.NOW,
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
      tableName: 'campaign_performance',
      timestamps: true,
      indexes: [
        {
          fields: ['campaign_id'],
        },
        {
          fields: ['organization_id'],
        },
        {
          fields: ['last_updated'],
        },
      ],
    }
  );

  return CampaignPerformance;
};

export { CampaignPerformance };

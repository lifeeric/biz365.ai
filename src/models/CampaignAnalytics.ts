/**
 * Campaign Analytics Model
 * Stores real-time campaign performance metrics
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CampaignAnalyticsAttributes {
  id: string;
  campaignId: string;
  organizationId: string;
  reach: number;
  clicks: number;
  conversions: number;
  revenue: number;
  ctr: number; // Click-through rate
  conversionRate: number;
  lastUpdated: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignAnalyticsCreationAttributes {
  id?: string;
  campaignId: string;
  organizationId: string;
  reach?: number;
  clicks?: number;
  conversions?: number;
  revenue?: number;
  ctr?: number;
  conversionRate?: number;
  lastUpdated?: Date;
}

class CampaignAnalytics extends Model<CampaignAnalyticsAttributes, CampaignAnalyticsCreationAttributes> {
  public id!: string;
  public campaignId!: string;
  public organizationId!: string;
  public reach!: number;
  public clicks!: number;
  public conversions!: number;
  public revenue!: number;
  public ctr!: number;
  public conversionRate!: number;
  public lastUpdated!: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCampaignAnalytics = (sequelize: Sequelize) => {
  CampaignAnalytics.init(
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
      ctr: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 0,
        allowNull: false,
        comment: 'Click-through rate percentage',
      },
      conversionRate: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 0,
        allowNull: false,
        field: 'conversion_rate',
        comment: 'Conversion rate percentage',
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
      tableName: 'campaign_analytics',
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

  return CampaignAnalytics;
};

export { CampaignAnalytics };

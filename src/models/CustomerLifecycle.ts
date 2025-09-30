/**
 * Customer Lifecycle Model
 * Tracks customer activities, purchases, engagements, and profile changes
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface CustomerLifecycleAttributes {
  id: string;
  customerId: string;
  organizationId: string;
  activityType: 'purchase' | 'campaign_engagement' | 'note' | 'profile_edit' | 'source_change' | 'segment_change' | 'block' | 'unblock';
  activityDate: Date;
  title: string;
  description?: string;
  metadata?: {
    // Purchase data
    orderId?: string;
    orderAmount?: number;
    itemsSummary?: string;
    
    // Campaign engagement data
    campaignId?: string;
    campaignName?: string;
    engagementType?: 'click' | 'claim' | 'view' | 'share';
    
    // Note data
    noteType?: 'internal' | 'customer' | 'system';
    noteAuthor?: string;
    
    // Profile edit data
    changedFields?: string[];
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    
    // Source/segment change data
    oldValue?: string;
    newValue?: string;
    
    // Block/unblock data
    reason?: string;
    blockedBy?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerLifecycleCreationAttributes {
  id?: string;
  customerId: string;
  organizationId: string;
  activityType: 'purchase' | 'campaign_engagement' | 'note' | 'profile_edit' | 'source_change' | 'segment_change' | 'block' | 'unblock';
  activityDate?: Date;
  title: string;
  description?: string;
  metadata?: {
    orderId?: string;
    orderAmount?: number;
    itemsSummary?: string;
    campaignId?: string;
    campaignName?: string;
    engagementType?: 'click' | 'claim' | 'view' | 'share';
    noteType?: 'internal' | 'customer' | 'system';
    noteAuthor?: string;
    changedFields?: string[];
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    oldValue?: string;
    newValue?: string;
    reason?: string;
    blockedBy?: string;
  };
}

export class CustomerLifecycle extends Model<CustomerLifecycleAttributes, CustomerLifecycleCreationAttributes> {
  public id!: string;
  public customerId!: string;
  public organizationId!: string;
  public activityType!: 'purchase' | 'campaign_engagement' | 'note' | 'profile_edit' | 'source_change' | 'segment_change' | 'block' | 'unblock';
  public activityDate!: Date;
  public title!: string;
  public description?: string;
  public metadata?: {
    orderId?: string;
    orderAmount?: number;
    itemsSummary?: string;
    campaignId?: string;
    campaignName?: string;
    engagementType?: 'click' | 'claim' | 'view' | 'share';
    noteType?: 'internal' | 'customer' | 'system';
    noteAuthor?: string;
    changedFields?: string[];
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    oldValue?: string;
    newValue?: string;
    reason?: string;
    blockedBy?: string;
  };
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCustomerLifecycle = (sequelize: Sequelize): typeof CustomerLifecycle => {
  CustomerLifecycle.init(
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
      activityType: {
        type: DataTypes.ENUM('purchase', 'campaign_engagement', 'note', 'profile_edit', 'source_change', 'segment_change', 'block', 'unblock'),
        allowNull: false,
        comment: 'Type of activity',
      },
      activityDate: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        comment: 'Date when activity occurred',
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Activity title',
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Activity description',
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Activity-specific metadata',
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
      tableName: 'customer_lifecycle',
      timestamps: true,
      indexes: [
        {
          fields: ['customerId'],
        },
        {
          fields: ['organizationId'],
        },
        {
          fields: ['activityType'],
        },
        {
          fields: ['activityDate'],
        },
        {
          fields: ['customerId', 'activityDate'],
        },
        {
          fields: ['organizationId', 'activityDate'],
        },
      ],
    }
  );

  return CustomerLifecycle;
};

export default CustomerLifecycle;

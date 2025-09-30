import { Model, DataTypes, Sequelize } from 'sequelize';

export enum EventStatus {
  UPCOMING = 'upcoming',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface CampaignEventAttributes {
  id: string;
  organizationId: string;
  eventName: string; // Event/Campaign Name
  eventType: string; // Event type (festival, custom, weekly)
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdBy?: string; // Admin user ID
  bannerImage?: {
    url: string;
    name: string;
    size: number;
    type: string;
    attribution?: string;
    attributionUrl?: string;
  };
  description?: string;
  status?: EventStatus;
  isRecurring?: boolean;
  recurringPattern?: string;
  isWhatsAppEnabled?: boolean;
  templates?: any[];
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignEventCreationAttributes {
  id?: string;
  organizationId: string;
  eventName: string; // Event/Campaign Name
  eventType: string; // Event type (festival, custom, weekly)
  startDate: Date;
  endDate: Date;
  isActive?: boolean;
  createdBy?: string; // Admin user ID
  bannerImage?: {
    url: string;
    name: string;
    size: number;
    type: string;
    attribution?: string;
    attributionUrl?: string;
  };
  description?: string;
  status?: EventStatus;
  isRecurring?: boolean;
  recurringPattern?: string;
  isWhatsAppEnabled?: boolean;
  metadata?: Record<string, any>;
}

class CampaignEvent extends Model<CampaignEventAttributes, CampaignEventCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public eventName!: string;
  public eventType!: string;
  public startDate!: Date;
  public endDate!: Date;
  public isActive!: boolean;
  public createdBy?: string;
  public bannerImage?: {
    url: string;
    name: string;
    size: number;
    type: string;
    attribution?: string;
    attributionUrl?: string;
  };
  public description?: string;
  public status?: EventStatus;
  public isRecurring?: boolean;
  public recurringPattern?: string;
  public isWhatsAppEnabled?: boolean;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCampaignEvent = (sequelize: Sequelize) => {
  CampaignEvent.init(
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
      eventName: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'event_name',
      },
      eventType: {
        type: DataTypes.STRING(20),
        allowNull: false,
        field: 'event_type',
        validate: {
          isIn: [['festival', 'custom', 'weekly']],
        },
      },
      startDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'start_date',
      },
      endDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'end_date',
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: true,
        field: 'is_active',
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
        field: 'created_by',
      },
      bannerImage: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: 'banner_image',
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(EventStatus)),
        defaultValue: EventStatus.UPCOMING,
        allowNull: true,
      },
      isRecurring: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull: true,
      },
      recurringPattern: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      isWhatsAppEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
    

      createdAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: DataTypes.NOW,
        field: 'created_at',
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: DataTypes.NOW,
        field: 'updated_at',
      },
},
    {
      sequelize,
      tableName: 'campaign_events',
      timestamps: true,
    }
  );

  return CampaignEvent;
};

export default CampaignEvent;

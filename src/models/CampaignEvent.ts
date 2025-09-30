import { Model, DataTypes, Sequelize } from 'sequelize';

export enum EventStatus {
  UPCOMING = 'upcoming',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface CampaignEventAttributes {
  id: string;
  organizationId?: string;
  name: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  status: EventStatus;
  isRecurring: boolean;
  recurringPattern?: string;
  isWhatsAppEnabled: boolean;
  eventName?: string;
  eventType?: string;
  templates?: any[];
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignEventCreationAttributes {
  id?: string;
  organizationId?: string;
  name: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  status?: EventStatus;
  isRecurring?: boolean;
  recurringPattern?: string;
  isWhatsAppEnabled?: boolean;
  metadata?: Record<string, any>;
}

class CampaignEvent extends Model<CampaignEventAttributes, CampaignEventCreationAttributes> {
  public id!: string;
  public organizationId?: string;
  public name!: string;
  public description?: string;
  public startDate!: Date;
  public endDate!: Date;
  public status!: EventStatus;
  public isRecurring!: boolean;
  public recurringPattern?: string;
  public isWhatsAppEnabled!: boolean;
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
      startDate: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      endDate: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(EventStatus)),
        defaultValue: EventStatus.UPCOMING,
        allowNull: false,
      },
      isRecurring: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull: false,
      },
      recurringPattern: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      isWhatsAppEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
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
      tableName: 'campaign_events',
      timestamps: true,
    }
  );

  return CampaignEvent;
};

export default CampaignEvent;

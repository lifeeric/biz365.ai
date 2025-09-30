import { Model, DataTypes, Sequelize } from 'sequelize';

export enum TemplateType {
  NO_DISCOUNT = 'no_discount',
  FREE_ITEM = 'free_item',
  DISCOUNT_PRICE = 'discount_price',
  DISCOUNT_PERCENTAGE = 'discount_percentage',
}

export enum TemplateChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

export interface CampaignTemplateAttributes {
  id: string;
  eventId?: string;
  organizationId?: string;
  name: string;
  description?: string;
  type: TemplateType;
  channels: TemplateChannel[];
  content: Record<string, any>;
  isActive: boolean;
  isDefault: boolean;
  templateName?: string;
  templateType?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignTemplateCreationAttributes {
  id?: string;
  eventId?: string;
  organizationId?: string;
  name: string;
  description?: string;
  type: TemplateType;
  channels?: TemplateChannel[];
  content: Record<string, any>;
  isActive?: boolean;
  isDefault?: boolean;
  metadata?: Record<string, any>;
}

class CampaignTemplate extends Model<CampaignTemplateAttributes, CampaignTemplateCreationAttributes> {
  public id!: string;
  public eventId?: string;
  public organizationId?: string;
  public name!: string;
  public description?: string;
  public type!: TemplateType;
  public channels!: TemplateChannel[];
  public content!: Record<string, any>;
  public isActive!: boolean;
  public isDefault!: boolean;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCampaignTemplate = (sequelize: Sequelize) => {
  CampaignTemplate.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      eventId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'campaign_events',
          key: 'id',
        },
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
      type: {
        type: DataTypes.ENUM(...Object.values(TemplateType)),
        allowNull: false,
      },
      channels: {
        type: DataTypes.ARRAY(DataTypes.ENUM(...Object.values(TemplateChannel))),
        defaultValue: [],
        allowNull: false,
      },
      content: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
      },
      isDefault: {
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
      tableName: 'campaign_templates',
      timestamps: true,
    }
  );

  return CampaignTemplate;
};

export default CampaignTemplate;

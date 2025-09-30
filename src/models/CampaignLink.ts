import { Model, DataTypes, Sequelize } from 'sequelize';

export interface CampaignLinkAttributes {
  id: string;
  campaignId: string;
  shortCode: string;
  originalUrl: string;
  shortUrl: string;
  qrCodeUrl?: string;
  clickCount: number;
  isActive: boolean;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignLinkCreationAttributes {
  id?: string;
  campaignId: string;
  shortCode: string;
  originalUrl: string;
  shortUrl: string;
  qrCodeUrl?: string;
  clickCount?: number;
  isActive?: boolean;
  expiresAt?: Date;
}

class CampaignLink extends Model<CampaignLinkAttributes, CampaignLinkCreationAttributes> {
  public id!: string;
  public campaignId!: string;
  public shortCode!: string;
  public originalUrl!: string;
  public shortUrl!: string;
  public qrCodeUrl?: string;
  public clickCount!: number;
  public isActive!: boolean;
  public expiresAt?: Date;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initCampaignLink = (sequelize: Sequelize) => {
  CampaignLink.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      campaignId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'campaigns',
          key: 'id',
        },
      },
      shortCode: {
        type: DataTypes.STRING(10),
        allowNull: false,
        unique: true,
      },
      originalUrl: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      shortUrl: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      qrCodeUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      clickCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
      },
      expiresAt: {
        type: DataTypes.DATE,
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
      tableName: 'campaign_links',
      timestamps: true,
    }
  );

  return CampaignLink;
};

export default CampaignLink;

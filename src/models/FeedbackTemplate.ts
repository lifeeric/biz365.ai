import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface FeedbackTemplateAttributes {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  isActive: boolean;
  isDefault: boolean;
  triggerType: 'transaction' | 'scheduled' | 'manual';
  triggerDelay: number; // minutes after transaction
  channels: string[]; // ['sms', 'whatsapp', 'email']
  ratingStyle: 'stars' | 'emoji' | 'slider' | 'thumbs';
  theme: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    logoUrl?: string;
  };
  branding: {
    logoUrl?: string;
    companyName: string;
    customMessage?: string;
    footerText?: string;
  };
  questions: Array<{
    id: string;
    type: 'rating' | 'text' | 'multiple_choice' | 'yes_no';
    question: string;
    required: boolean;
    options?: string[];
    placeholder?: string;
  }>;
  positiveThreshold: number; // rating >= this triggers positive flow
  negativeThreshold: number; // rating <= this triggers negative flow
  positiveActions: {
    redirectToReview: boolean;
    reviewPlatform: 'google' | 'zomato' | 'swiggy' | 'instagram';
    awardLoyaltyPoints: boolean;
    loyaltyPointsAmount: number;
    sendCoupon: boolean;
    couponTemplateId?: string;
  };
  negativeActions: {
    notifyManager: boolean;
    notificationChannels: string[]; // ['email', 'whatsapp', 'sms']
    managerEmails: string[];
    managerPhones: string[];
    autoResponse: boolean;
    autoResponseMessage?: string;
  };
  customerSegments?: string[]; // Apply to specific segments only
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface FeedbackTemplateCreationAttributes extends Optional<FeedbackTemplateAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class FeedbackTemplate extends Model<FeedbackTemplateAttributes, FeedbackTemplateCreationAttributes> implements FeedbackTemplateAttributes {
  public id!: string;
  public organizationId!: string;
  public name!: string;
  public description?: string;
  public isActive!: boolean;
  public isDefault!: boolean;
  public triggerType!: 'transaction' | 'scheduled' | 'manual';
  public triggerDelay!: number;
  public channels!: string[];
  public ratingStyle!: 'stars' | 'emoji' | 'slider' | 'thumbs';
  public theme!: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    logoUrl?: string;
  };
  public branding!: {
    logoUrl?: string;
    companyName: string;
    customMessage?: string;
    footerText?: string;
  };
  public questions!: Array<{
    id: string;
    type: 'rating' | 'text' | 'multiple_choice' | 'yes_no';
    question: string;
    required: boolean;
    options?: string[];
    placeholder?: string;
  }>;
  public positiveThreshold!: number;
  public negativeThreshold!: number;
  public positiveActions!: {
    redirectToReview: boolean;
    reviewPlatform: 'google' | 'zomato' | 'swiggy' | 'instagram';
    awardLoyaltyPoints: boolean;
    loyaltyPointsAmount: number;
    sendCoupon: boolean;
    couponTemplateId?: string;
  };
  public negativeActions!: {
    notifyManager: boolean;
    notificationChannels: string[];
    managerEmails: string[];
    managerPhones: string[];
    autoResponse: boolean;
    autoResponseMessage?: string;
  };
  public customerSegments?: string[];
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

FeedbackTemplate.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'organizations',
        key: 'id',
      },
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    triggerType: {
      type: DataTypes.ENUM('transaction', 'scheduled', 'manual'),
      allowNull: false,
    },
    triggerDelay: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 30, // 30 minutes default
    },
    channels: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: ['sms'],
    },
    ratingStyle: {
      type: DataTypes.ENUM('stars', 'emoji', 'slider', 'thumbs'),
      allowNull: false,
      defaultValue: 'stars',
    },
    theme: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    branding: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    questions: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    positiveThreshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 4,
    },
    negativeThreshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
    },
    positiveActions: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    negativeActions: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    customerSegments: {
      type: DataTypes.ARRAY(DataTypes.STRING),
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
    tableName: 'feedback_templates',
    timestamps: true,
    indexes: [
      {
        fields: ['organizationId'],
      },
      {
        fields: ['isActive'],
      },
      {
        fields: ['isDefault'],
      },
      {
        fields: ['triggerType'],
      },
    ],
  }
);

export default FeedbackTemplate;

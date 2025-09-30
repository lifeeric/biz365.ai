import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface FeedbackAttributes {
  id: string;
  organizationId: string;
  customerId?: string;
  transactionId?: string;
  posOrderId?: string;
  channel: 'sms' | 'whatsapp' | 'email' | 'in_app';
  rating: number; // 1-5 stars
  feedbackText?: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  sentimentScore: number; // -1 to 1
  isRedirectedToReview: boolean;
  reviewPlatform?: 'google' | 'zomato' | 'swiggy' | 'instagram' | 'internal';
  reviewUrl?: string;
  loyaltyPointsAwarded?: number;
  couponCode?: string;
  managerNotified: boolean;
  managerNotificationSentAt?: Date;
  customerSegment?: string;
  customQuestions?: Record<string, any>;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface FeedbackCreationAttributes extends Optional<FeedbackAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class Feedback extends Model<FeedbackAttributes, FeedbackCreationAttributes> implements FeedbackAttributes {
  public id!: string;
  public organizationId!: string;
  public customerId?: string;
  public transactionId?: string;
  public posOrderId?: string;
  public channel!: 'sms' | 'whatsapp' | 'email' | 'in_app';
  public rating!: number;
  public feedbackText?: string;
  public sentiment!: 'positive' | 'negative' | 'neutral';
  public sentimentScore!: number;
  public isRedirectedToReview!: boolean;
  public reviewPlatform?: 'google' | 'zomato' | 'swiggy' | 'instagram' | 'internal';
  public reviewUrl?: string;
  public loyaltyPointsAwarded?: number;
  public couponCode?: string;
  public managerNotified!: boolean;
  public managerNotificationSentAt?: Date;
  public customerSegment?: string;
  public customQuestions?: Record<string, any>;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Feedback.init(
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
    customerId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'customers',
        key: 'id',
      },
    },
    transactionId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    posOrderId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    channel: {
      type: DataTypes.ENUM('sms', 'whatsapp', 'email', 'in_app'),
      allowNull: false,
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
        max: 5,
      },
    },
    feedbackText: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sentiment: {
      type: DataTypes.ENUM('positive', 'negative', 'neutral'),
      allowNull: false,
    },
    sentimentScore: {
      type: DataTypes.FLOAT,
      allowNull: false,
      validate: {
        min: -1,
        max: 1,
      },
    },
    isRedirectedToReview: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    reviewPlatform: {
      type: DataTypes.ENUM('google', 'zomato', 'swiggy', 'instagram', 'internal'),
      allowNull: true,
    },
    reviewUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    loyaltyPointsAwarded: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0,
    },
    couponCode: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    managerNotified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    managerNotificationSentAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    customerSegment: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    customQuestions: {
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
    tableName: 'feedback',
    timestamps: true,
    indexes: [
      {
        fields: ['organizationId'],
      },
      {
        fields: ['customerId'],
      },
      {
        fields: ['transactionId'],
      },
      {
        fields: ['rating'],
      },
      {
        fields: ['sentiment'],
      },
      {
        fields: ['createdAt'],
      },
      {
        fields: ['organizationId', 'createdAt'],
      },
    ],
  }
);

export default Feedback;

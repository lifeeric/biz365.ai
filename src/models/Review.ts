import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface ReviewAttributes {
  id: string;
  organizationId: string;
  customerId?: string;
  feedbackId?: string;
  platform: 'google' | 'zomato' | 'swiggy' | 'instagram' | 'internal';
  platformReviewId?: string; // External platform review ID
  rating: number;
  reviewText?: string;
  reviewerName?: string;
  reviewerEmail?: string;
  reviewerPhone?: string;
  reviewUrl?: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  sentimentScore: number;
  sentimentAnalysis: {
    overall: 'positive' | 'negative' | 'neutral';
    aspects: {
      food?: number;
      service?: number;
      ambiance?: number;
      value?: number;
      cleanliness?: number;
    };
    keywords: string[];
    emotions: string[];
  };
  isVerified: boolean;
  isPublic: boolean;
  isResponded: boolean;
  responseText?: string;
  responseDate?: Date;
  helpfulVotes: number;
  totalVotes: number;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewCreationAttributes extends Optional<ReviewAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

export class Review extends Model<ReviewAttributes, ReviewCreationAttributes> implements ReviewAttributes {
  public id!: string;
  public organizationId!: string;
  public customerId?: string;
  public feedbackId?: string;
  public platform!: 'google' | 'zomato' | 'swiggy' | 'instagram' | 'internal';
  public platformReviewId?: string;
  public rating!: number;
  public reviewText?: string;
  public reviewerName?: string;
  public reviewerEmail?: string;
  public reviewerPhone?: string;
  public reviewUrl?: string;
  public sentiment!: 'positive' | 'negative' | 'neutral';
  public sentimentScore!: number;
  public sentimentAnalysis!: {
    overall: 'positive' | 'negative' | 'neutral';
    aspects: {
      food?: number;
      service?: number;
      ambiance?: number;
      value?: number;
      cleanliness?: number;
    };
    keywords: string[];
    emotions: string[];
  };
  public isVerified!: boolean;
  public isPublic!: boolean;
  public isResponded!: boolean;
  public responseText?: string;
  public responseDate?: Date;
  public helpfulVotes!: number;
  public totalVotes!: number;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Review.init(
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
    feedbackId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'feedback',
        key: 'id',
      },
    },
    platform: {
      type: DataTypes.ENUM('google', 'zomato', 'swiggy', 'instagram', 'internal'),
      allowNull: false,
    },
    platformReviewId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
        max: 5,
      },
    },
    reviewText: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reviewerName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    reviewerEmail: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    reviewerPhone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    reviewUrl: {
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
    sentimentAnalysis: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    isVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    isResponded: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    responseText: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    responseDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    helpfulVotes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    totalVotes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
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
    tableName: 'reviews',
    timestamps: true,
    indexes: [
      {
        fields: ['organizationId'],
      },
      {
        fields: ['platform'],
      },
      {
        fields: ['rating'],
      },
      {
        fields: ['sentiment'],
      },
      {
        fields: ['platformReviewId'],
      },
      {
        fields: ['createdAt'],
      },
      {
        fields: ['organizationId', 'platform'],
      },
      {
        fields: ['organizationId', 'createdAt'],
      },
    ],
  }
);

export default Review;

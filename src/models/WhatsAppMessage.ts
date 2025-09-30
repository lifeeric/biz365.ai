/**
 * WhatsApp Message Model
 * Stores WhatsApp chat messages and analytics
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

export interface WhatsAppMessageAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  messageId: string;
  direction: 'inbound' | 'outbound';
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video' | 'location' | 'contact';
  content: string;
  mediaUrl?: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface WhatsAppMessageCreationAttributes {
  id?: string;
  organizationId: string;
  customerId: string;
  messageId: string;
  direction: 'inbound' | 'outbound';
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video' | 'location' | 'contact';
  content: string;
  mediaUrl?: string;
  status?: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp?: Date;
  metadata?: Record<string, any>;
}

class WhatsAppMessage extends Model<WhatsAppMessageAttributes, WhatsAppMessageCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public customerId!: string;
  public messageId!: string;
  public direction!: 'inbound' | 'outbound';
  public messageType!: 'text' | 'image' | 'document' | 'audio' | 'video' | 'location' | 'contact';
  public content!: string;
  public mediaUrl?: string;
  public status!: 'sent' | 'delivered' | 'read' | 'failed';
  public timestamp!: Date;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initWhatsAppMessage = (sequelize: Sequelize) => {
  WhatsAppMessage.init(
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
      customerId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'customer_id',
        references: {
          model: 'customers',
          key: 'id',
        },
      },
      messageId: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'message_id',
        unique: true,
      },
      direction: {
        type: DataTypes.ENUM('inbound', 'outbound'),
        allowNull: false,
      },
      messageType: {
        type: DataTypes.ENUM('text', 'image', 'document', 'audio', 'video', 'location', 'contact'),
        allowNull: false,
        field: 'message_type',
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      mediaUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'media_url',
      },
      status: {
        type: DataTypes.ENUM('sent', 'delivered', 'read', 'failed'),
        defaultValue: 'sent',
        allowNull: false,
      },
      timestamp: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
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
      tableName: 'whatsapp_messages',
      timestamps: true,
      indexes: [
        {
          fields: ['organization_id'],
        },
        {
          fields: ['customer_id'],
        },
        {
          fields: ['message_id'],
        },
        {
          fields: ['timestamp'],
        },
        {
          fields: ['direction'],
        },
        {
          fields: ['status'],
        },
      ],
    }
  );

  return WhatsAppMessage;
};

export { WhatsAppMessage };

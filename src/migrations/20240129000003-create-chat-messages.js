'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('chat_messages', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      thread_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'chat_threads',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      sender_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      sender_type: {
        type: Sequelize.ENUM('customer', 'agent', 'system'),
        allowNull: false,
      },
      message_type: {
        type: Sequelize.ENUM('text', 'image', 'document', 'audio', 'video', 'location', 'contact', 'template', 'interactive'),
        allowNull: false,
        defaultValue: 'text',
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      media_url: {
        type: Sequelize.STRING(1000),
        allowNull: true,
      },
      media_type: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      media_size: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      template_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      template_params: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      whatsapp_message_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('sending', 'sent', 'delivered', 'read', 'failed'),
        allowNull: false,
        defaultValue: 'sending',
      },
      error_message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      sent_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      delivered_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      read_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {},
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    // Add indexes for better performance
    await queryInterface.addIndex('chat_messages', ['thread_id']);
    await queryInterface.addIndex('chat_messages', ['sender_id']);
    await queryInterface.addIndex('chat_messages', ['sender_type']);
    await queryInterface.addIndex('chat_messages', ['message_type']);
    await queryInterface.addIndex('chat_messages', ['status']);
    await queryInterface.addIndex('chat_messages', ['whatsapp_message_id']);
    await queryInterface.addIndex('chat_messages', ['created_at']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('chat_messages');
  }
};

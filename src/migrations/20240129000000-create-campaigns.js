'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('campaigns', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organizationId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      channels: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {
          whatsapp: false,
          sms: true,
          email: true,
        },
      },
      reward: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      titles: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      terms: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      creative: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      messaging: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      status: {
        type: Sequelize.ENUM('DRAFT', 'SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'DRAFT',
      },
      isTemplate: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      templateCategory: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      performance: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          reach: 0,
          clicks: 0,
          conversions: 0,
          revenue: 0,
        },
      },
      scheduledAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    // Create indexes
    await queryInterface.addIndex('campaigns', ['organizationId']);
    await queryInterface.addIndex('campaigns', ['status']);
    await queryInterface.addIndex('campaigns', ['isTemplate']);
    await queryInterface.addIndex('campaigns', ['templateCategory']);
    await queryInterface.addIndex('campaigns', ['scheduledAt']);
    await queryInterface.addIndex('campaigns', ['createdAt']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('campaigns');
  },
};

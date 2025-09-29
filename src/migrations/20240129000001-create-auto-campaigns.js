'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('auto_campaigns', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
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
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      category: {
        type: Sequelize.ENUM(
          'welcome_first_time',
          'bring_back',
          'win_back',
          'birthday',
          'anniversary'
        ),
        allowNull: false,
      },
      template_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      template_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      trigger_type: {
        type: Sequelize.ENUM(
          'first_time_purchase',
          'birthday',
          'anniversary',
          'inactive_customer',
          'churned_customer',
          'loyalty_milestone'
        ),
        allowNull: false,
      },
      conditions: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      audience: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      message_content: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      schedule: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'draft', 'failed'),
        allowNull: false,
        defaultValue: 'draft',
      },
      is_template: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      channels: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      performance_metrics: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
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
    await queryInterface.addIndex('auto_campaigns', ['organization_id']);
    await queryInterface.addIndex('auto_campaigns', ['status']);
    await queryInterface.addIndex('auto_campaigns', ['category']);
    await queryInterface.addIndex('auto_campaigns', ['trigger_type']);
    await queryInterface.addIndex('auto_campaigns', ['is_template']);
    await queryInterface.addIndex('auto_campaigns', ['created_at']);
    await queryInterface.addIndex('auto_campaigns', ['organization_id', 'status']);
    await queryInterface.addIndex('auto_campaigns', ['organization_id', 'category']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('auto_campaigns');
  },
};

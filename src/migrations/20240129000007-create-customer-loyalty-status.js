'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('customer_loyalty_status', {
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
      loyalty_program_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'loyalty_programs',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'customers',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      current_tier: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      total_points: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      available_points: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      lifetime_points_earned: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      lifetime_points_redeemed: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_orders: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      total_spent: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      average_order_value: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      last_order_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_activity_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      join_date: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      tier_progress: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          currentTier: null,
          nextTier: null,
          pointsToNextTier: 0,
          tierBenefits: []
        },
      },
      preferences: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          communication: {
            sms: true,
            email: true,
            whatsapp: false
          },
          frequency: 'moderate',
          categories: []
        },
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'suspended', 'cancelled'),
        allowNull: false,
        defaultValue: 'active',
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

    // Add unique constraint to prevent duplicate entries
    await queryInterface.addConstraint('customer_loyalty_status', {
      fields: ['organization_id', 'loyalty_program_id', 'customer_id'],
      type: 'unique',
      name: 'unique_customer_loyalty_status'
    });

    // Add indexes for better performance
    await queryInterface.addIndex('customer_loyalty_status', ['organization_id']);
    await queryInterface.addIndex('customer_loyalty_status', ['loyalty_program_id']);
    await queryInterface.addIndex('customer_loyalty_status', ['customer_id']);
    await queryInterface.addIndex('customer_loyalty_status', ['current_tier']);
    await queryInterface.addIndex('customer_loyalty_status', ['status']);
    await queryInterface.addIndex('customer_loyalty_status', ['total_points']);
    await queryInterface.addIndex('customer_loyalty_status', ['last_activity_date']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('customer_loyalty_status');
  }
};

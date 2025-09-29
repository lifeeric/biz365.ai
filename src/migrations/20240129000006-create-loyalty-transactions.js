'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loyalty_transactions', {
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
      transaction_type: {
        type: Sequelize.ENUM('earn', 'redeem', 'expire', 'adjust', 'bonus'),
        allowNull: false,
      },
      points: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      balance_before: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      balance_after: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      order_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      order_value: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      },
      reward_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      reward_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      reward_value: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      },
      tier_before: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      tier_after: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      reference_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'completed', 'failed', 'cancelled'),
        allowNull: false,
        defaultValue: 'completed',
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
    await queryInterface.addIndex('loyalty_transactions', ['organization_id']);
    await queryInterface.addIndex('loyalty_transactions', ['loyalty_program_id']);
    await queryInterface.addIndex('loyalty_transactions', ['customer_id']);
    await queryInterface.addIndex('loyalty_transactions', ['transaction_type']);
    await queryInterface.addIndex('loyalty_transactions', ['status']);
    await queryInterface.addIndex('loyalty_transactions', ['created_at']);
    await queryInterface.addIndex('loyalty_transactions', ['order_id']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('loyalty_transactions');
  }
};

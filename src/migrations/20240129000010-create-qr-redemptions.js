'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('qr_redemptions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
      },
      qr_code_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'qr_codes',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      scan_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'qr_scans',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      customer_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'customers',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Customer ID if user registered during redemption'
      },
      customer_email: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Customer email collected during redemption'
      },
      customer_phone: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Customer phone number collected during redemption'
      },
      customer_name: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Customer name collected during redemption'
      },
      reward_type: {
        type: Sequelize.ENUM('discount', 'loyalty_points', 'cashback', 'free_item', 'custom'),
        allowNull: false
      },
      reward_value: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
        comment: 'Value of the redeemed reward'
      },
      redemption_code: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Unique redemption code for verification'
      },
      status: {
        type: Sequelize.ENUM('pending', 'redeemed', 'expired', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending'
      },
      redeemed_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'When the reward was actually redeemed'
      },
      redeemed_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Staff member who processed the redemption'
      },
      store_id: {
        type: Sequelize.UUID,
        allowNull: true,
        comment: 'Store where redemption took place'
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Additional notes about the redemption'
      },
      verification_data: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Additional verification data'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    // Add indexes for better performance
    await queryInterface.addIndex('qr_redemptions', ['qr_code_id']);
    await queryInterface.addIndex('qr_redemptions', ['scan_id']);
    await queryInterface.addIndex('qr_redemptions', ['organization_id']);
    await queryInterface.addIndex('qr_redemptions', ['customer_id']);
    await queryInterface.addIndex('qr_redemptions', ['customer_email']);
    await queryInterface.addIndex('qr_redemptions', ['customer_phone']);
    await queryInterface.addIndex('qr_redemptions', ['redemption_code'], { unique: true });
    await queryInterface.addIndex('qr_redemptions', ['status']);
    await queryInterface.addIndex('qr_redemptions', ['redeemed_at']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('qr_redemptions');
  }
};

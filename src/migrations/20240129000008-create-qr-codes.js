'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('qr_codes', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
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
      name: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Internal name for QR code identification'
      },
      title: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Public title shown on landing page'
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Description of the QR code offer'
      },
      qr_code_data: {
        type: Sequelize.TEXT,
        allowNull: false,
        comment: 'QR code data/content'
      },
      qr_code_url: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Unique URL for this QR code'
      },
      reward_type: {
        type: Sequelize.ENUM('discount', 'loyalty_points', 'cashback', 'free_item', 'custom'),
        allowNull: false,
        defaultValue: 'discount'
      },
      reward_value: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
        comment: 'Value of the reward (percentage for discount, amount for cashback, points for loyalty)'
      },
      reward_description: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Human readable reward description'
      },
      target_segments: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: ['new', 'existing'],
        comment: 'Customer segments that can redeem (new, existing, both)'
      },
      terms_conditions: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Terms and conditions for redemption'
      },
      redemption_limit: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Maximum number of redemptions allowed'
      },
      per_customer_limit: {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: 1,
        comment: 'Maximum redemptions per customer'
      },
      applicable_stores: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Store IDs where this QR code is valid (null for all stores)'
      },
      expiry_date: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Expiry date for the offer'
      },
      reminder_settings: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Reminder settings for expiry notifications'
      },
      landing_page_design: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Landing page customization settings'
      },
      status: {
        type: Sequelize.ENUM('draft', 'active', 'paused', 'expired', 'archived'),
        allowNull: false,
        defaultValue: 'draft'
      },
      scan_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total number of scans'
      },
      redemption_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total number of redemptions'
      },
      created_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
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
    await queryInterface.addIndex('qr_codes', ['organization_id']);
    await queryInterface.addIndex('qr_codes', ['qr_code_url'], { unique: true });
    await queryInterface.addIndex('qr_codes', ['status']);
    await queryInterface.addIndex('qr_codes', ['created_by']);
    await queryInterface.addIndex('qr_codes', ['expiry_date']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('qr_codes');
  }
};

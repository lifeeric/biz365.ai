'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('qr_scans', {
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
        comment: 'Customer ID if user is registered, null for anonymous scans'
      },
      scan_ip: {
        type: Sequelize.INET,
        allowNull: true,
        comment: 'IP address of the scanner'
      },
      user_agent: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'User agent string from the scanner'
      },
      referrer: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Referrer URL if available'
      },
      device_info: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Device information (type, OS, browser)'
      },
      location_data: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Location data if available (city, country, coordinates)'
      },
      is_redeemed: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether the reward was redeemed'
      },
      redemption_data: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Redemption details and customer data collected'
      },
      customer_data: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Customer contact and behavioral data collected'
      },
      scan_timestamp: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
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
    await queryInterface.addIndex('qr_scans', ['qr_code_id']);
    await queryInterface.addIndex('qr_scans', ['organization_id']);
    await queryInterface.addIndex('qr_scans', ['customer_id']);
    await queryInterface.addIndex('qr_scans', ['is_redeemed']);
    await queryInterface.addIndex('qr_scans', ['scan_timestamp']);
    await queryInterface.addIndex('qr_scans', ['scan_ip']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('qr_scans');
  }
};

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loyalty_programs', {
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
      type: {
        type: Sequelize.ENUM('points_based', 'tier_based', 'cashback', 'stamp_card'),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('draft', 'active', 'paused', 'inactive'),
        allowNull: false,
        defaultValue: 'draft',
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      theme: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          primaryColor: '#8B5CF6',
          secondaryColor: '#22D3EE',
          backgroundColor: '#FFFFFF',
          textColor: '#111827',
          logoUrl: null
        },
      },
      rewards: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      settings: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {
          minPurchaseAmount: 0,
          pointsExpiryDays: 365,
          allowNegativePoints: false,
          maxRedemptionPerTransaction: null,
          minPurchaseToRedeem: 0
        },
      },
      cashback_settings: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          enabled: false,
          percentage: 0,
          minPurchaseAmount: 0,
          maxCashbackAmount: null,
          autoRedeem: false
        },
      },
      bonus_settings: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          enabled: false,
          type: 'signup',
          amount: 0,
          conditions: {}
        },
      },
      reminders: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          enabled: false,
          interval: 30,
          expiryInterval: 12,
          channels: ['sms', 'email']
        },
      },
      communication: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {
          sms: {
            enabled: false,
            templates: {}
          },
          email: {
            enabled: false,
            templates: {}
          },
          whatsapp: {
            enabled: false,
            templates: {}
          }
        },
      },
      message_templates: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          welcome: {
            sms: 'Welcome to our loyalty program! Start earning points today.',
            email: 'Welcome to our loyalty program!',
            whatsapp: 'Welcome to our loyalty program! 🎉'
          },
          pointsEarned: {
            sms: 'You earned {points} points! Total: {totalPoints}',
            email: 'Points Update',
            whatsapp: 'You earned {points} points! 🎯'
          },
          pointsRedeemed: {
            sms: 'You redeemed {points} points for {reward}',
            email: 'Reward Redeemed',
            whatsapp: 'Enjoy your reward! 🎁'
          },
          tierUpgrade: {
            sms: 'Congratulations! You upgraded to {tier} tier',
            email: 'Tier Upgrade',
            whatsapp: 'Congratulations! You upgraded to {tier} tier! 🏆'
          },
          expiry: {
            sms: 'Your {points} points expire in {days} days',
            email: 'Points Expiring Soon',
            whatsapp: 'Your {points} points expire in {days} days ⏰'
          }
        },
      },
      analytics: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: {
          totalMembers: 0,
          activeMembers: 0,
          totalPointsIssued: 0,
          totalPointsRedeemed: 0,
          totalRewardsGiven: 0,
          averageOrderValue: 0,
          retentionRate: 0,
          lastUpdated: null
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
    await queryInterface.addIndex('loyalty_programs', ['organization_id']);
    await queryInterface.addIndex('loyalty_programs', ['status']);
    await queryInterface.addIndex('loyalty_programs', ['type']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('loyalty_programs');
  }
};

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Get a default organization ID (you may need to adjust this based on your setup)
    const [organizations] = await queryInterface.sequelize.query(
      'SELECT id FROM organizations LIMIT 1'
    );
    
    if (organizations.length === 0) {
      console.log('No organizations found. Skipping campaign template seeding.');
      return;
    }
    
    const organizationId = organizations[0].id;
    
    const campaignTemplates = [
      {
        id: 'template_national_chai_day',
        organizationId: organizationId,
        name: 'National Chai Day',
        description: 'Celebrate National Chai Day with 20% off on all chai beverages',
        channels: {
          whatsapp: false,
          sms: true,
          email: true,
        },
        reward: {
          type: 'PERCENT_OFF',
          value_percent: 20,
          applies_to: 'ENTIRE_PURCHASE',
          currency: 'USD',
        },
        titles: {
          headline: 'National Chai Day',
          subheadline: 'Celebrate with 20% off on all chai beverages',
        },
        terms: {
          expiry_date: '12/31/2025',
          expiry_date_iso: '2025-12-31T23:59:59.000Z',
          redemption_per_customer: 'MULTIPLE',
          clauses: ['no_club_offers', 'no_cash', 'in_store_only'],
          contact_number: '+1 (555) 010-3412',
        },
        creative: {
          theme_color: '#8B4513',
          text_color: '#FFFFFF',
          banner: {
            source: 'unsplash',
            query: 'chai tea',
            selected_url: 'https://images.unsplash.com/photo-chai.jpg',
          },
        },
        messaging: {
          sms: {
            copy: 'Celebrate National Chai Day! Get 20% off on all chai beverages. Show this link at checkout.',
            link: {
              mode: 'biz365',
              url: 'https://biz365.ai/c/chai2025',
            },
          },
          email: {
            subject: 'National Chai Day - 20% OFF',
            preheader: 'Celebrate with us and save on your favorite chai beverages',
          },
        },
        status: 'DRAFT',
        isTemplate: true,
        templateCategory: 'US Holidays',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'template_bogo_burgers',
        organizationId: organizationId,
        name: 'BOGO Burgers',
        description: 'Buy one burger, get one free',
        channels: {
          whatsapp: false,
          sms: true,
          email: true,
        },
        reward: {
          type: 'FREE_ITEM',
          item_label: 'second burger',
          min_purchase_amount: 8.99,
          currency: 'USD',
        },
        titles: {
          headline: 'BOGO Burgers',
          subheadline: 'Buy one burger, get one free',
        },
        terms: {
          expiry_date: '12/31/2025',
          expiry_date_iso: '2025-12-31T23:59:59.000Z',
          redemption_per_customer: 'ONCE',
          clauses: ['no_club_offers', 'no_cash', 'in_store_only'],
          contact_number: '+1 (555) 010-3412',
        },
        creative: {
          theme_color: '#8B0000',
          text_color: '#FFFFFF',
          banner: {
            source: 'unsplash',
            query: 'burger',
            selected_url: 'https://images.unsplash.com/photo-burger.jpg',
          },
        },
        messaging: {
          sms: {
            copy: 'BOGO Burgers! Buy one burger, get one free. Min $8.99 purchase. Show this link.',
            link: {
              mode: 'biz365',
              url: 'https://biz365.ai/c/bogo2025',
            },
          },
          email: {
            subject: 'BOGO Burgers - Buy One Get One Free',
            preheader: 'Double the burgers, double the flavor',
          },
        },
        status: 'DRAFT',
        isTemplate: true,
        templateCategory: 'BOGO / Free Item',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'template_weekend_saver',
        organizationId: organizationId,
        name: 'Weekend Saver',
        description: '15% off on weekend orders',
        channels: {
          whatsapp: false,
          sms: true,
          email: false,
        },
        reward: {
          type: 'PERCENT_OFF',
          value_percent: 15,
          applies_to: 'ENTIRE_PURCHASE',
          currency: 'USD',
        },
        titles: {
          headline: 'Weekend Saver',
          subheadline: '15% off on weekend orders',
        },
        terms: {
          expiry_date: '12/31/2025',
          expiry_date_iso: '2025-12-31T23:59:59.000Z',
          redemption_per_customer: 'MULTIPLE',
          clauses: ['no_club_offers', 'no_cash'],
          contact_number: '+1 (555) 010-3412',
        },
        creative: {
          theme_color: '#2E6B62',
          text_color: '#FFFFFF',
          banner: {
            source: 'unsplash',
            query: 'weekend',
            selected_url: 'https://images.unsplash.com/photo-weekend.jpg',
          },
        },
        messaging: {
          sms: {
            copy: 'Weekend Saver! Get 15% off on your weekend orders. Show this link at checkout.',
            link: {
              mode: 'biz365',
              url: 'https://biz365.ai/c/weekend2025',
            },
          },
        },
        status: 'DRAFT',
        isTemplate: true,
        templateCategory: '% Discount',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'template_amount_off',
        organizationId: organizationId,
        name: '$5.00 OFF - Min $20.00 purchase',
        description: 'Get $5 off on orders over $20',
        channels: {
          whatsapp: false,
          sms: true,
          email: true,
        },
        reward: {
          type: 'AMOUNT_OFF',
          value_amount: 5.00,
          min_purchase_amount: 20.00,
          currency: 'USD',
        },
        titles: {
          headline: '$5.00 OFF',
          subheadline: 'Min $20.00 purchase',
        },
        terms: {
          expiry_date: '12/31/2025',
          expiry_date_iso: '2025-12-31T23:59:59.000Z',
          redemption_per_customer: 'ONCE',
          clauses: ['no_club_offers', 'no_cash'],
          contact_number: '+1 (555) 010-3412',
        },
        creative: {
          theme_color: '#FF6B35',
          text_color: '#FFFFFF',
          banner: {
            source: 'unsplash',
            query: 'savings',
            selected_url: 'https://images.unsplash.com/photo-savings.jpg',
          },
        },
        messaging: {
          sms: {
            copy: 'Save $5 on orders over $20! Show this link at checkout.',
            link: {
              mode: 'biz365',
              url: 'https://biz365.ai/c/save52025',
            },
          },
          email: {
            subject: '$5 OFF - Orders Over $20',
            preheader: 'Limited time offer - save big on your next order',
          },
        },
        status: 'DRAFT',
        isTemplate: true,
        templateCategory: '$ Discount',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'template_announcement',
        organizationId: organizationId,
        name: 'New Menu Announcement',
        description: 'Check out our new menu items',
        channels: {
          whatsapp: false,
          sms: true,
          email: true,
        },
        reward: {
          type: 'NONE',
        },
        titles: {
          headline: 'New Menu Items',
          subheadline: 'Check out what\'s new',
        },
        terms: {
          expiry_date: '12/31/2025',
          expiry_date_iso: '2025-12-31T23:59:59.000Z',
          redemption_per_customer: null,
          clauses: [],
          contact_number: '+1 (555) 010-3412',
        },
        creative: {
          theme_color: '#2E6B62',
          text_color: '#FFFFFF',
          banner: {
            source: 'unsplash',
            query: 'new menu',
            selected_url: 'https://images.unsplash.com/photo-newmenu.jpg',
          },
        },
        messaging: {
          sms: {
            copy: 'Check out our new menu items! Fresh flavors waiting for you.',
            link: {
              mode: 'biz365',
              url: 'https://biz365.ai/c/newmenu2025',
            },
          },
          email: {
            subject: 'New Menu Items Available',
            preheader: 'Discover fresh flavors and exciting new dishes',
          },
        },
        status: 'DRAFT',
        isTemplate: true,
        templateCategory: 'No Discount / Announcement',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    await queryInterface.bulkInsert('campaigns', campaignTemplates);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('campaigns', {
      isTemplate: true,
    });
  },
};

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Get the first organization ID (assuming there's at least one organization)
    const organizations = await queryInterface.sequelize.query(
      'SELECT id FROM organizations LIMIT 1',
      { type: Sequelize.QueryTypes.SELECT }
    );

    if (organizations.length === 0) {
      console.log('No organizations found. Skipping auto campaign templates seeding.');
      return;
    }

    const organizationId = organizations[0].id;

    // Auto campaign templates data
    const templates = [
      // Welcome First-Time Customers
      {
        id: 'template-welcome-discount',
        organization_id: organizationId,
        name: 'Welcome First-Time Customers',
        description: 'Automatically welcome new customers with special offers',
        category: 'welcome_first_time',
        template_id: 'template-welcome-discount',
        template_name: 'Welcome Discount',
        trigger_type: 'first_time_purchase',
        conditions: {
          firstPurchase: {
            minOrderValue: 10,
            excludeExistingCustomers: true,
          },
        },
        audience: {
          segments: ['new_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: 'Welcome to {{business_name}}! Enjoy 20% OFF your first order with code WELCOME20. Valid for 30 days. {{discount_amount}}',
            includePersonalization: true,
          },
          email: {
            subject: 'Welcome to {{business_name}} - Your 20% Discount Awaits!',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #333;">Welcome to {{business_name}}!</h1>
                <p>Hi {{customer_name}},</p>
                <p>We're thrilled to have you as a new customer! To celebrate your first order, we're offering you a special welcome discount.</p>
                <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <h2 style="color: #007bff; margin: 0;">{{discount_amount}} OFF</h2>
                  <p style="margin: 10px 0 0 0;">Use code: WELCOME20</p>
                </div>
                <p>This offer is valid for 30 days from today. Don't miss out!</p>
                <p>Best regards,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: 'Welcome to {{business_name}}! Enjoy {{discount_amount}} OFF your first order with code WELCOME20. Valid for 30 days.',
            includePersonalization: true,
          },
          whatsapp: {
            message: '🎉 Welcome to {{business_name}}! Enjoy {{discount_amount}} OFF your first order with code WELCOME20. Valid until {{expiry_date}}. We\'re excited to serve you!',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '10:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 24,
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email', 'whatsapp'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 'template-welcome-free-delivery',
        organization_id: organizationId,
        name: 'Welcome First-Time Customers',
        description: 'Automatically welcome new customers with free delivery',
        category: 'welcome_first_time',
        template_id: 'template-welcome-free-delivery',
        template_name: 'Free Delivery',
        trigger_type: 'first_time_purchase',
        conditions: {
          firstPurchase: {
            minOrderValue: 25,
            excludeExistingCustomers: true,
          },
        },
        audience: {
          segments: ['new_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: 'Welcome to {{business_name}}! Get FREE delivery on your first order. No minimum purchase required!',
            includePersonalization: true,
          },
          email: {
            subject: 'Welcome! Free Delivery on Your First Order',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #333;">Welcome to {{business_name}}!</h1>
                <p>Hi {{customer_name}},</p>
                <p>We're excited to have you as a new customer! Enjoy FREE delivery on your first order - no minimum purchase required.</p>
                <div style="background: #28a745; color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <h2 style="margin: 0;">🚚 FREE DELIVERY</h2>
                  <p style="margin: 10px 0 0 0;">On your first order</p>
                </div>
                <p>Simply place your order and enjoy free delivery to your doorstep!</p>
                <p>Best regards,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: 'Welcome to {{business_name}}! Get FREE delivery on your first order. No minimum purchase required!',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '10:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 24,
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },

      // Bring Back Customers
      {
        id: 'template-comeback-offer',
        organization_id: organizationId,
        name: 'Bring Back Your Customers',
        description: 'Re-engage customers who haven\'t visited recently',
        category: 'bring_back',
        template_id: 'template-comeback-offer',
        template_name: 'Comeback Offer',
        trigger_type: 'inactive_customer',
        conditions: {
          inactiveCustomer: {
            inactiveDays: 30,
            minOrderValue: 15,
          },
        },
        audience: {
          segments: ['inactive_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: 'We miss you at {{business_name}}! Come back and enjoy {{discount_amount}} OFF your next order. Valid until {{expiry_date}}.',
            includePersonalization: true,
          },
          email: {
            subject: 'We Miss You - Special Comeback Offer Inside!',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #333;">We Miss You!</h1>
                <p>Hi {{customer_name}},</p>
                <p>It's been a while since we've seen you at {{business_name}}, and we miss you! We've prepared a special comeback offer just for you.</p>
                <div style="background: #ffc107; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <h2 style="color: #333; margin: 0;">{{discount_amount}} OFF</h2>
                  <p style="margin: 10px 0 0 0;">Your next order</p>
                </div>
                <p>This offer is valid until {{expiry_date}}. We can't wait to serve you again!</p>
                <p>Best regards,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: 'We miss you at {{business_name}}! Come back and enjoy {{discount_amount}} OFF your next order. Valid until {{expiry_date}}.',
            includePersonalization: true,
          },
          whatsapp: {
            message: '👋 Hi {{customer_name}}! We miss you at {{business_name}}. Come back and enjoy {{discount_amount}} OFF your next order. Valid until {{expiry_date}}. See you soon!',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '14:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 168, // 7 days
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email', 'whatsapp'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },

      // Win Back Customers
      {
        id: 'template-win-back-special',
        organization_id: organizationId,
        name: 'Win Back Customers',
        description: 'Reconnect with customers who have churned',
        category: 'win_back',
        template_id: 'template-win-back-special',
        template_name: 'Win-Back Special',
        trigger_type: 'churned_customer',
        conditions: {
          churnedCustomer: {
            churnDays: 90,
            minOrderCount: 2,
            minLifetimeValue: 50,
          },
        },
        audience: {
          segments: ['churned_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: '{{customer_name}}, we want you back! Enjoy an exclusive {{discount_amount}} OFF your next order. Limited time offer!',
            includePersonalization: true,
          },
          email: {
            subject: 'We Want You Back - Exclusive Offer Just for You',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #333;">We Want You Back!</h1>
                <p>Hi {{customer_name}},</p>
                <p>We noticed you haven't visited {{business_name}} in a while, and we truly miss having you as a customer. We've prepared an exclusive offer just for you.</p>
                <div style="background: #dc3545; color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <h2 style="margin: 0;">EXCLUSIVE {{discount_amount}} OFF</h2>
                  <p style="margin: 10px 0 0 0;">Your next order</p>
                </div>
                <p>This is a limited-time offer created especially for you. We hope to see you again soon!</p>
                <p>Best regards,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: '{{customer_name}}, we want you back! Enjoy an exclusive {{discount_amount}} OFF your next order. Limited time offer!',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '16:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 336, // 14 days
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },

      // Birthday Celebrations
      {
        id: 'template-birthday-surprise',
        organization_id: organizationId,
        name: 'Celebrate Birthdays',
        description: 'Send birthday wishes with special offers',
        category: 'birthday',
        template_id: 'template-birthday-surprise',
        template_name: 'Birthday Surprise',
        trigger_type: 'birthday',
        conditions: {
          birthday: {
            sendOnBirthday: true,
            sendBeforeBirthday: 0,
            timeOfDay: '10:00',
          },
        },
        audience: {
          segments: ['birthday_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: '🎉 Happy Birthday {{customer_name}}! Enjoy a special birthday treat at {{business_name}} - {{discount_amount}} OFF your order today!',
            includePersonalization: true,
          },
          email: {
            subject: '🎂 Happy Birthday! Your Special Gift Awaits',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
                <h1 style="color: #ff6b6b;">🎉 Happy Birthday, {{customer_name}}! 🎉</h1>
                <p>We hope your special day is filled with joy and happiness!</p>
                <div style="background: linear-gradient(135deg, #ff6b6b, #ffa726); color: white; padding: 30px; border-radius: 15px; margin: 20px 0;">
                  <h2 style="margin: 0; font-size: 2em;">Birthday Special</h2>
                  <p style="margin: 10px 0 0 0; font-size: 1.2em;">{{discount_amount}} OFF</p>
                  <p style="margin: 10px 0 0 0;">Your birthday order</p>
                </div>
                <p>Come celebrate with us at {{business_name}} and enjoy your birthday treat!</p>
                <p>Wishing you a wonderful year ahead!</p>
                <p>With love,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: '🎉 Happy Birthday {{customer_name}}! Enjoy a special birthday treat at {{business_name}} - {{discount_amount}} OFF your order today!',
            includePersonalization: true,
          },
          whatsapp: {
            message: '🎂🎉 Happy Birthday {{customer_name}}! 🎉🎂 We hope your day is amazing! Enjoy a special birthday treat at {{business_name}} - {{discount_amount}} OFF your order today! Have a wonderful year ahead! 🎈',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '10:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 8760, // 1 year
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email', 'whatsapp'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },

      // Anniversary Celebrations
      {
        id: 'template-anniversary-milestone',
        organization_id: organizationId,
        name: 'Celebrate Anniversaries',
        description: 'Celebrate customer anniversaries and milestones',
        category: 'anniversary',
        template_id: 'template-anniversary-milestone',
        template_name: 'Anniversary Milestone',
        trigger_type: 'anniversary',
        conditions: {
          anniversary: {
            anniversaryType: 'first_purchase',
            sendBeforeAnniversary: 0,
          },
        },
        audience: {
          segments: ['anniversary_customers'],
          customFilters: {},
        },
        message_content: {
          sms: {
            message: '🎊 Happy Anniversary {{customer_name}}! Thank you for being a loyal customer. Enjoy {{discount_amount}} OFF to celebrate!',
            includePersonalization: true,
          },
          email: {
            subject: '🎊 Happy Anniversary - Thank You for Your Loyalty!',
            htmlContent: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
                <h1 style="color: #9c27b0;">🎊 Happy Anniversary! 🎊</h1>
                <p>Hi {{customer_name}},</p>
                <p>Today marks a special milestone - your anniversary with {{business_name}}! We're grateful for your loyalty and trust.</p>
                <div style="background: linear-gradient(135deg, #9c27b0, #e91e63); color: white; padding: 30px; border-radius: 15px; margin: 20px 0;">
                  <h2 style="margin: 0; font-size: 2em;">Anniversary Special</h2>
                  <p style="margin: 10px 0 0 0; font-size: 1.2em;">{{discount_amount}} OFF</p>
                  <p style="margin: 10px 0 0 0;">Your anniversary order</p>
                </div>
                <p>Thank you for being such a valued customer. Here's to many more years together!</p>
                <p>With appreciation,<br>The {{business_name}} Team</p>
              </div>
            `,
            textContent: '🎊 Happy Anniversary {{customer_name}}! Thank you for being a loyal customer. Enjoy {{discount_amount}} OFF to celebrate!',
            includePersonalization: true,
          },
        },
        schedule: {
          enabled: true,
          timezone: 'UTC',
          sendTime: '11:00',
          frequency: 'once',
          maxSendsPerCustomer: 1,
          cooldownPeriod: 8760, // 1 year
        },
        status: 'draft',
        is_template: true,
        channels: ['sms', 'email'],
        performance_metrics: {
          sent: 0,
          delivered: 0,
          opened: 0,
          clicked: 0,
          converted: 0,
          revenue: 0,
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    // Insert templates
    await queryInterface.bulkInsert('auto_campaigns', templates);

    console.log('Auto campaign templates seeded successfully.');
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('auto_campaigns', {
      is_template: true,
    });
  },
};

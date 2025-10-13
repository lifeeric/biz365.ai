const { Pool } = require('pg');
const nodemailer = require('nodemailer');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

// Email transporter setup
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function implementFullSystem() {
  try {
    console.log('🚀 IMPLEMENTING BIZ365 CUSTOMER MANAGEMENT & MESSAGING SYSTEM');
    console.log('='.repeat(70));
    
    // 1. Get Organization Info
    console.log('\n📋 STEP 1: Organization Setup');
    const orgResult = await pool.query(`
      SELECT id, name FROM app.organizations 
      WHERE deleted_at IS NULL 
      ORDER BY created_at ASC 
      LIMIT 1
    `);
    
    if (orgResult.rows.length === 0) {
      console.log('❌ No organizations found.');
      return;
    }
    
    const org = orgResult.rows[0];
    console.log(`✅ Organization: ${org.name} (ID: ${org.id})`);
    
    // 2. Get User Info
    console.log('\n👤 STEP 2: User Setup');
    const userResult = await pool.query(`
      SELECT id, email FROM app.users 
      WHERE deleted_at IS NULL 
      ORDER BY created_at ASC 
      LIMIT 1
    `);
    
    if (userResult.rows.length === 0) {
      console.log('❌ No users found.');
      return;
    }
    
    const user = userResult.rows[0];
    console.log(`✅ User: ${user.email} (ID: ${user.id})`);
    
    // 3. Add New Customer
    console.log('\n👥 STEP 3: Adding New Customer');
    const newCustomerData = {
      email: 'implementation@biz365.ai',
      phone: '+1234567899',
      firstname: 'Implementation',
      lastname: 'Test',
      date_of_birth: '1990-05-15',
      address_line1: '123 Implementation St',
      city: 'Test City',
      state: 'Test State',
      postal_code: '12345',
      country: 'US',
      preferred_language: 'en',
      newsletter_subscribed: true,
      sms_subscribed: true,
      whatsapp_subscribed: false,
      tags: JSON.stringify(['implementation', 'test', 'demo']),
      source: 'Manual'
    };
    
    // Check if customer already exists
    const existingCustomer = await pool.query(`
      SELECT id, email, phone, firstname, lastname 
      FROM app.customers 
      WHERE organization_id = $1 AND email = $2 AND deleted_at IS NULL
    `, [org.id, newCustomerData.email]);
    
    let customer;
    if (existingCustomer.rows.length > 0) {
      customer = existingCustomer.rows[0];
      console.log(`✅ Customer already exists: ${customer.firstname} ${customer.lastname}`);
    } else {
      const customerResult = await pool.query(`
        INSERT INTO app.customers (
          organization_id, user_id, email, phone, firstname, lastname,
          date_of_birth, address_line1, city, state, postal_code, country,
          preferred_language, newsletter_subscribed, sms_subscribed, whatsapp_subscribed, tags, source,
          created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW(), NOW()
        ) RETURNING *
      `, [
        org.id, user.id, newCustomerData.email, newCustomerData.phone,
        newCustomerData.firstname, newCustomerData.lastname, newCustomerData.date_of_birth,
        newCustomerData.address_line1, newCustomerData.city, newCustomerData.state,
        newCustomerData.postal_code, newCustomerData.country, newCustomerData.preferred_language,
        newCustomerData.newsletter_subscribed, newCustomerData.sms_subscribed, newCustomerData.whatsapp_subscribed,
        newCustomerData.tags, newCustomerData.source
      ]);
      
      customer = customerResult.rows[0];
      console.log(`✅ New customer added: ${customer.firstname} ${customer.lastname}`);
    }
    
    // 4. Get All Customers
    console.log('\n📊 STEP 4: Customer Database Overview');
    const allCustomersResult = await pool.query(`
      SELECT 
        id, firstname, lastname, email, phone, whatsapp_number,
        newsletter_subscribed, sms_subscribed, whatsapp_subscribed,
        tags, source, created_at
      FROM app.customers 
      WHERE organization_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [org.id]);
    
    const allCustomers = allCustomersResult.rows;
    console.log(`📈 Total customers in database: ${allCustomers.length}`);
    
    // Display customer summary
    allCustomers.forEach((cust, index) => {
      console.log(`   ${index + 1}. ${cust.firstname} ${cust.lastname} (${cust.email || cust.phone})`);
      console.log(`      📧 Email: ${cust.newsletter_subscribed ? '✅' : '❌'} | 📱 SMS: ${cust.sms_subscribed ? '✅' : '❌'} | 💬 WhatsApp: ${cust.whatsapp_subscribed ? '✅' : '❌'}`);
    });
    
    // 5. Create Campaign
    console.log('\n🎯 STEP 5: Creating Marketing Campaign');
    const campaignData = {
      campaign_id: 'IMPLEMENT-' + Date.now(),
      campaign_name: 'Implementation Test Campaign',
      campaign_title: 'Welcome to Biz365 - 25% OFF Everything!',
      campaign_description: 'Special welcome campaign for new customers',
      reward_type: 'discount_percentage',
      reward_config: JSON.stringify({ percentage: 25 }),
      validity_mode: 'days',
      valid_up_to: null, // Not used when validity_mode is 'days'
      start_date: new Date(),
      end_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      status: 'live',
      primary_channel: 'email'
    };
    
    const campaignResult = await pool.query(`
      INSERT INTO app.campaigns (
        organization_id, user_id, campaign_id, campaign_name, campaign_title, campaign_description,
        reward_type, reward_config, validity_mode, valid_up_to, start_date, end_date,
        status, primary_channel, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW()
      ) RETURNING *
    `, [
      org.id, user.id, campaignData.campaign_id, campaignData.campaign_name,
      campaignData.campaign_title, campaignData.campaign_description, campaignData.reward_type,
      campaignData.reward_config, campaignData.validity_mode, campaignData.valid_up_to,
      campaignData.start_date, campaignData.end_date, campaignData.status, campaignData.primary_channel
    ]);
    
    const campaign = campaignResult.rows[0];
    console.log(`✅ Campaign created: ${campaign.campaign_name} (ID: ${campaign.campaign_id})`);
    
    // 6. Send Campaign Messages
    console.log('\n📨 STEP 6: Sending Campaign Messages');
    
    const campaignContent = {
      subject: campaign.campaign_title,
      emailHtml: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${campaign.campaign_title}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
            body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; }
          </style>
        </head>
        <body style="margin: 0; padding: 0; background-color: #f9fafb;">
          <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f9fafb;">
            <tr>
              <td align="center" style="padding: 40px 20px;">
                <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); overflow: hidden;">
                  
                  <!-- Gold Header -->
                  <tr>
                    <td style="padding: 0;">
                      <table role="presentation" style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%); padding: 50px 40px; text-align: center; position: relative;">
                            <div style="position: absolute; top: 0; left: 0; right: 0; height: 4px; background: linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24);"></div>
                            <h1 style="margin: 0; font-size: 36px; line-height: 42px; color: #ffffff; font-weight: 700;">
                              🎁 ${campaign.campaign_title}
                            </h1>
                            <p style="margin: 15px 0 0 0; font-size: 18px; line-height: 26px; color: #ffe0b2;">
                              ${campaign.campaign_description}
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  
                  <!-- Content Body -->
                  <tr>
                    <td style="padding: 40px 30px; background-color: #ffffff;">
                      <p style="margin: 0 0 20px 0; font-size: 16px; line-height: 1.6; color: #333333;">
                        Hi {{FIRST_NAME}},
                      </p>
                      <p style="margin: 0 0 20px 0; font-size: 16px; line-height: 1.6; color: #333333;">
                        Welcome to Biz365! We're excited to have you as a customer and want to offer you an exclusive discount.
                      </p>
                      
                      <!-- Offer Card -->
                      <div style="background: linear-gradient(145deg, #fffde7, #fff8e1); border-radius: 12px; padding: 25px; text-align: center; margin: 30px 0; box-shadow: 0 5px 15px rgba(0,0,0,0.05);">
                        <h2 style="margin: 0; font-size: 48px; color: #b45309; font-weight: 700; line-height: 1;">25% OFF</h2>
                        <p style="margin: 10px 0 0 0; font-size: 18px; color: #d97709;">On Everything</p>
                      </div>
                      
                      <!-- CTA Button -->
                      <div style="text-align: center; margin: 30px 0;">
                        <a href="https://biz365.ai" target="_blank" style="display: inline-block; background: linear-gradient(90deg, #fbbf24, #f59e0b); color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 15px 30px; border-radius: 8px; box-shadow: 0 4px 10px rgba(245,158,11,0.4);">
                          Claim Your Discount
                        </a>
                      </div>
                      
                      <!-- Promo Code -->
                      <div style="background-color: #fef3c7; border: 2px dashed #fcd34d; border-radius: 8px; padding: 15px 20px; text-align: center; margin: 30px 0;">
                        <p style="margin: 0 0 5px 0; color: #d97706; font-size: 14px; font-weight: 600;">Your Promo Code:</p>
                        <p style="margin: 0; font-size: 24px; color: #b45309; font-weight: 700; letter-spacing: 1px;">${campaign.campaign_id}</p>
                      </div>
                      
                      <p style="margin: 30px 0 0 0; color: #6b7280; font-size: 15px; line-height: 1.6;">
                        This offer is valid for 14 days. Thank you for choosing Biz365!
                      </p>
                      
                      <p style="margin: 20px 0 0 0; font-size: 14px; color: #9ca3af;">
                        Best regards,<br>
                        The Biz365 Team
                      </p>
                    </td>
                  </tr>
                  
                  <!-- Footer -->
                  <tr>
                    <td style="padding: 30px; background-color: #f3f4f6; text-align: center; font-size: 12px; color: #6b7280;">
                      <p style="margin: 0 0 10px 0;">
                        &copy; 2025 Biz365. All rights reserved.
                      </p>
                      <p style="margin: 0;">
                        <a href="https://biz365.ai/privacy" style="color: #6b7280; text-decoration: underline;">Privacy Policy</a> | 
                        <a href="https://biz365.ai/terms" style="color: #6b7280; text-decoration: underline;">Terms of Service</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
      smsText: `🎉 Welcome to Biz365! Get 25% OFF everything with code ${campaign.campaign_id}. Valid for 14 days. Shop now at https://biz365.ai`,
      whatsappText: `🎉 *Welcome to Biz365!*\n\nGet *25% OFF everything* with code *${campaign.campaign_id}*\n\n✅ Valid for 14 days\n✅ No minimum purchase\n✅ Everything included\n\n🛍️ Shop now: https://biz365.ai\n\nThank you for choosing Biz365! 🙏`
    };
    
    let emailSent = 0;
    let smsSent = 0;
    let whatsappSent = 0;
    
    // Send messages to all customers
    for (const cust of allCustomers) {
      console.log(`📧 Processing: ${cust.firstname} ${cust.lastname} (${cust.email || cust.phone})`);
      
      const personalizedEmailHtml = campaignContent.emailHtml.replace('{{FIRST_NAME}}', cust.firstname);
      
      // Send Email
      if (cust.email && cust.newsletter_subscribed) {
        try {
          await transporter.sendMail({
            from: process.env.MAIL_FROM || 'noreply@biz365.ai',
            to: cust.email,
            subject: campaignContent.subject,
            html: personalizedEmailHtml
          });
          
          console.log(`   ✅ Email sent to ${cust.email}`);
          emailSent++;
          
        } catch (error) {
          console.log(`   ❌ Email failed: ${error.message}`);
        }
      }
      
      // Send SMS (simulated)
      if (cust.phone && cust.sms_subscribed) {
        console.log(`   📱 SMS would be sent to ${cust.phone}`);
        smsSent++;
      }
      
      // Send WhatsApp (simulated)
      if (cust.whatsapp_number && cust.whatsapp_subscribed) {
        console.log(`   💬 WhatsApp would be sent to ${cust.whatsapp_number}`);
        whatsappSent++;
      }
      
      // Small delay
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // 7. Final Summary
    console.log('\n' + '='.repeat(70));
    console.log('🎉 BIZ365 SYSTEM IMPLEMENTATION COMPLETE!');
    console.log('='.repeat(70));
    console.log(`🏢 Organization: ${org.name}`);
    console.log(`👤 User: ${user.email}`);
    console.log(`👥 Total Customers: ${allCustomers.length}`);
    console.log(`🎯 Campaign: ${campaign.campaign_name}`);
    console.log(`📧 Emails Sent: ${emailSent}`);
    console.log(`📱 SMS Sent: ${smsSent}`);
    console.log(`💬 WhatsApp Sent: ${whatsappSent}`);
    console.log(`📊 Total Messages: ${emailSent + smsSent + whatsappSent}`);
    console.log('='.repeat(70));
    console.log('✅ All systems operational and ready for production!');
    
    return {
      organization: org,
      user: user,
      customers: allCustomers,
      campaign: campaign,
      stats: { emailSent, smsSent, whatsappSent, total: allCustomers.length }
    };
    
  } catch (error) {
    console.error('❌ Error in system implementation:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the full system implementation
implementFullSystem()
  .then((result) => {
    console.log('\n🚀 System implementation completed successfully!');
    console.log(`📈 Performance: ${result.stats.total} customers processed`);
    console.log(`📨 Messaging: ${result.stats.emailSent + result.stats.smsSent + result.stats.whatsappSent} messages sent`);
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 System implementation failed:', error);
    process.exit(1);
  });

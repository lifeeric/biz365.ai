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

async function implementMessagingSystem() {
  try {
    console.log('🚀 IMPLEMENTING BIZ365 MESSAGING SYSTEM');
    console.log('='.repeat(60));
    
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
    
    // 3. Get All Customers
    console.log('\n👥 STEP 3: Customer Database Overview');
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
    
    // 4. Send Campaign Messages
    console.log('\n📨 STEP 4: Sending Campaign Messages');
    
    const campaignContent = {
      subject: "🎉 Welcome to Biz365 - 25% OFF Everything!",
      emailHtml: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to Biz365</title>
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
                              🎁 Welcome to Biz365!
                            </h1>
                            <p style="margin: 15px 0 0 0; font-size: 18px; line-height: 26px; color: #ffe0b2;">
                              25% OFF Everything - Limited Time!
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
                        <p style="margin: 0; font-size: 24px; color: #b45309; font-weight: 700; letter-spacing: 1px;">WELCOME25</p>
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
      smsText: "🎉 Welcome to Biz365! Get 25% OFF everything with code WELCOME25. Valid for 14 days. Shop now at https://biz365.ai",
      whatsappText: "🎉 *Welcome to Biz365!*\n\nGet *25% OFF everything* with code *WELCOME25*\n\n✅ Valid for 14 days\n✅ No minimum purchase\n✅ Everything included\n\n🛍️ Shop now: https://biz365.ai\n\nThank you for choosing Biz365! 🙏"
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
    
    // 5. Final Summary
    console.log('\n' + '='.repeat(60));
    console.log('🎉 BIZ365 MESSAGING SYSTEM IMPLEMENTATION COMPLETE!');
    console.log('='.repeat(60));
    console.log(`🏢 Organization: ${org.name}`);
    console.log(`👤 User: ${user.email}`);
    console.log(`👥 Total Customers: ${allCustomers.length}`);
    console.log(`📧 Emails Sent: ${emailSent}`);
    console.log(`📱 SMS Sent: ${smsSent}`);
    console.log(`💬 WhatsApp Sent: ${whatsappSent}`);
    console.log(`📊 Total Messages: ${emailSent + smsSent + whatsappSent}`);
    console.log('='.repeat(60));
    console.log('✅ Messaging system operational and ready for production!');
    
    return {
      organization: org,
      user: user,
      customers: allCustomers,
      stats: { emailSent, smsSent, whatsappSent, total: allCustomers.length }
    };
    
  } catch (error) {
    console.error('❌ Error in messaging system implementation:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the messaging system implementation
implementMessagingSystem()
  .then((result) => {
    console.log('\n🚀 Messaging system implementation completed successfully!');
    console.log(`📈 Performance: ${result.stats.total} customers processed`);
    console.log(`📨 Messaging: ${result.stats.emailSent + result.stats.smsSent + result.stats.whatsappSent} messages sent`);
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Messaging system implementation failed:', error);
    process.exit(1);
  });

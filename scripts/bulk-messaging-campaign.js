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

// Campaign content
const campaignContent = {
  subject: "🎉 Special Offer - 30% OFF Everything!",
  emailHtml: `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Special Offer - Biz365</title>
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
              
              <!-- Hero Image -->
              <tr>
                <td style="padding: 0;">
                  <img src="https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=1200&auto=format&fit=crop&q=80" alt="Special Offer" style="width: 100%; height: auto; display: block; max-height: 300px; object-fit: cover;" />
                </td>
              </tr>
              
              <!-- Gold Header -->
              <tr>
                <td style="padding: 0;">
                  <table role="presentation" style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%); padding: 50px 40px; text-align: center; position: relative;">
                        <div style="position: absolute; top: 0; left: 0; right: 0; height: 4px; background: linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24);"></div>
                        <h1 style="margin: 0; font-size: 36px; line-height: 42px; color: #ffffff; font-weight: 700;">
                          🎁 Special Offer
                        </h1>
                        <p style="margin: 15px 0 0 0; font-size: 18px; line-height: 26px; color: #ffe0b2;">
                          30% OFF Everything - Limited Time!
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
                    We're excited to offer you an exclusive 30% discount on everything in our store! This special offer is valid for the next 7 days only.
                  </p>
                  
                  <!-- Offer Card -->
                  <div style="background: linear-gradient(145deg, #fffde7, #fff8e1); border-radius: 12px; padding: 25px; text-align: center; margin: 30px 0; box-shadow: 0 5px 15px rgba(0,0,0,0.05);">
                    <h2 style="margin: 0; font-size: 48px; color: #b45309; font-weight: 700; line-height: 1;">30% OFF</h2>
                    <p style="margin: 10px 0 0 0; font-size: 18px; color: #d97709;">On Everything</p>
                  </div>
                  
                  <!-- CTA Button -->
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="https://biz365.ai" target="_blank" style="display: inline-block; background: linear-gradient(90deg, #fbbf24, #f59e0b); color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 15px 30px; border-radius: 8px; box-shadow: 0 4px 10px rgba(245,158,11,0.4);">
                      Shop Now
                    </a>
                  </div>
                  
                  <!-- Promo Code -->
                  <div style="background-color: #fef3c7; border: 2px dashed #fcd34d; border-radius: 8px; padding: 15px 20px; text-align: center; margin: 30px 0;">
                    <p style="margin: 0 0 5px 0; color: #d97706; font-size: 14px; font-weight: 600;">Your Promo Code:</p>
                    <p style="margin: 0; font-size: 24px; color: #b45309; font-weight: 700; letter-spacing: 1px;">BULK30OFF</p>
                  </div>
                  
                  <!-- Features -->
                  <div style="margin: 40px 0;">
                    <table role="presentation" style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="width: 50%; padding: 15px 10px; text-align: center;">
                          <div style="font-size: 32px; margin-bottom: 10px;">⚡</div>
                          <p style="margin: 0; color: #374151; font-size: 14px; font-weight: 600;">Instant Savings</p>
                        </td>
                        <td style="width: 50%; padding: 15px 10px; text-align: center;">
                          <div style="font-size: 32px; margin-bottom: 10px;">🎯</div>
                          <p style="margin: 0; color: #374151; font-size: 14px; font-weight: 600;">No Minimum</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="width: 50%; padding: 15px 10px; text-align: center;">
                          <div style="font-size: 32px; margin-bottom: 10px;">⏰</div>
                          <p style="margin: 0; color: #374151; font-size: 14px; font-weight: 600;">7 Days Valid</p>
                        </td>
                        <td style="width: 50%; padding: 15px 10px; text-align: center;">
                          <div style="font-size: 32px; margin-bottom: 10px;">🛍️</div>
                          <p style="margin: 0; color: #374151; font-size: 14px; font-weight: 600;">Everything Included</p>
                        </td>
                      </tr>
                    </table>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #6b7280; font-size: 15px; line-height: 1.6;">
                    Thank you for being a valued customer! Don't miss out on this amazing offer.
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
  smsText: "🎉 Special Offer! Get 30% OFF everything with code BULK30OFF. Valid for 7 days only. Shop now at https://biz365.ai",
  whatsappText: "🎉 *Special Offer Alert!*\n\nGet *30% OFF everything* with code *BULK30OFF*\n\n✅ Valid for 7 days only\n✅ No minimum purchase\n✅ Everything included\n\n🛍️ Shop now: https://biz365.ai\n\nThank you for being a valued customer! 🙏"
};

async function sendBulkMessages() {
  try {
    console.log('🚀 Starting bulk messaging campaign...\n');
    
    // Get organization info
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
    console.log(`📋 Organization: ${org.name}`);
    
    // Get all customers
    const customersResult = await pool.query(`
      SELECT 
        id, firstname, lastname, email, phone, whatsapp_number,
        newsletter_subscribed, sms_subscribed, whatsapp_subscribed,
        preferred_contact_method
      FROM app.customers 
      WHERE organization_id = $1 AND deleted_at IS NULL
      ORDER BY created_at ASC
    `, [org.id]);
    
    const customers = customersResult.rows;
    console.log(`👥 Found ${customers.length} customers to message\n`);
    
    if (customers.length === 0) {
      console.log('❌ No customers found to message.');
      return;
    }
    
    let emailSent = 0;
    let smsSent = 0;
    let whatsappSent = 0;
    let skipped = 0;
    
    // Process each customer
    for (const customer of customers) {
      console.log(`📧 Processing: ${customer.firstname} ${customer.lastname} (${customer.email || customer.phone})`);
      
      const personalizedEmailHtml = campaignContent.emailHtml.replace('{{FIRST_NAME}}', customer.firstname);
      
      // Send Email
      if (customer.email && customer.newsletter_subscribed) {
        try {
          await transporter.sendMail({
            from: process.env.MAIL_FROM || 'noreply@biz365.ai',
            to: customer.email,
            subject: campaignContent.subject,
            html: personalizedEmailHtml
          });
          
          console.log(`   ✅ Email sent to ${customer.email}`);
          emailSent++;
          
        } catch (error) {
          console.log(`   ❌ Email failed: ${error.message}`);
        }
      }
      
      // Send SMS (simulated - would need SMS provider integration)
      if (customer.phone && customer.sms_subscribed) {
        try {
          console.log(`   📱 SMS would be sent to ${customer.phone}: ${campaignContent.smsText}`);
          smsSent++;
        } catch (error) {
          console.log(`   ❌ SMS failed: ${error.message}`);
        }
      }
      
      // Send WhatsApp (simulated - would need WhatsApp Business API)
      if (customer.whatsapp_number && customer.whatsapp_subscribed) {
        try {
          console.log(`   💬 WhatsApp would be sent to ${customer.whatsapp_number}: ${campaignContent.whatsappText}`);
          whatsappSent++;
        } catch (error) {
          console.log(`   ❌ WhatsApp failed: ${error.message}`);
        }
      }
      
      if (!customer.email && !customer.phone && !customer.whatsapp_number) {
        console.log(`   ⏭️  Skipped - no contact info`);
        skipped++;
      }
      
      // Small delay to avoid overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Final summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 BULK MESSAGING CAMPAIGN SUMMARY');
    console.log('='.repeat(60));
    console.log(`📧 Emails sent: ${emailSent}`);
    console.log(`📱 SMS sent: ${smsSent}`);
    console.log(`💬 WhatsApp sent: ${whatsappSent}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`🏢 Organization: ${org.name}`);
    console.log('='.repeat(60));
    console.log('✅ Bulk messaging campaign completed successfully!');
    
    return {
      stats: { emailSent, smsSent, whatsappSent, skipped, total: customers.length }
    };
    
  } catch (error) {
    console.error('❌ Error in bulk messaging campaign:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the bulk messaging campaign
sendBulkMessages()
  .then((result) => {
    console.log('\n🎉 Bulk messaging campaign completed!');
    console.log(`📊 Total messages sent: ${result.stats.emailSent + result.stats.smsSent + result.stats.whatsappSent}`);
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Bulk messaging campaign failed:', error);
    process.exit(1);
  });

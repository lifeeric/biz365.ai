/**
 * Test script for email functionality
 * Run with: node test-email.js
 */

const nodemailer = require('nodemailer');

// Email configuration (use your SMTP settings)
const emailConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
};

// Test email data
const testEmail = {
  to: process.env.TEST_EMAIL || 'test@example.com',
  subject: 'Test Email from Biz365',
  html: `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Test Email</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #8B5CF6;">Welcome to Biz365! 🎉</h1>
            <p>This is a test email to verify that your email system is working correctly.</p>
            <p>If you received this email, your SMTP configuration is properly set up.</p>
            
            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3>Email Configuration Details:</h3>
                <ul>
                    <li><strong>Host:</strong> ${emailConfig.host}</li>
                    <li><strong>Port:</strong> ${emailConfig.port}</li>
                    <li><strong>Secure:</strong> ${emailConfig.secure ? 'Yes' : 'No'}</li>
                    <li><strong>User:</strong> ${emailConfig.auth.user}</li>
                </ul>
            </div>
            
            <p>Best regards,<br>Biz365 Team</p>
        </div>
    </body>
    </html>
  `,
  text: 'Welcome to Biz365! This is a test email to verify that your email system is working correctly.',
};

async function testEmailConnection() {
  console.log('🔍 Testing email configuration...');
  console.log('SMTP Host:', emailConfig.host);
  console.log('SMTP Port:', emailConfig.port);
  console.log('SMTP User:', emailConfig.auth.user);
  console.log('Secure Connection:', emailConfig.secure ? 'Yes' : 'No');
  console.log('');

  try {
    // Create transporter
    const transporter = nodemailer.createTransporter(emailConfig);

    // Verify connection
    console.log('🔗 Verifying SMTP connection...');
    await transporter.verify();
    console.log('✅ SMTP connection verified successfully!');
    console.log('');

    // Send test email
    console.log('📧 Sending test email...');
    console.log('To:', testEmail.to);
    console.log('Subject:', testEmail.subject);
    
    const result = await transporter.sendMail({
      from: emailConfig.auth.user,
      to: testEmail.to,
      subject: testEmail.subject,
      html: testEmail.html,
      text: testEmail.text,
    });

    console.log('✅ Test email sent successfully!');
    console.log('Message ID:', result.messageId);
    console.log('Response:', result.response);
    console.log('');

    console.log('🎉 Email system is working correctly!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Check your inbox for the test email');
    console.log('2. Verify that the email was delivered properly');
    console.log('3. Test the welcome email functionality by creating a new user');
    console.log('4. Monitor email delivery logs for any issues');

  } catch (error) {
    console.error('❌ Email test failed:');
    console.error('Error:', error.message);
    console.error('');
    console.error('Common issues and solutions:');
    console.error('1. Invalid SMTP credentials - Check your email and password');
    console.error('2. Gmail 2FA - Use an App Password instead of your regular password');
    console.error('3. SMTP host/port - Verify the correct SMTP server settings');
    console.error('4. Firewall/network - Ensure SMTP ports are not blocked');
    console.error('5. Less secure apps - Enable less secure app access if needed');
    console.error('');
    console.error('For Gmail users:');
    console.error('- Enable 2-Factor Authentication');
    console.error('- Generate an App Password');
    console.error('- Use the App Password in SMTP_PASSWORD');
    console.error('');
    console.error('Environment variables needed:');
    console.error('- SMTP_HOST (e.g., smtp.gmail.com)');
    console.error('- SMTP_PORT (e.g., 587)');
    console.error('- SMTP_USER (your email address)');
    console.error('- SMTP_PASSWORD (your email password or app password)');
    console.error('- TEST_EMAIL (email address to send test to)');
  }
}

// Run the test
testEmailConnection().catch(console.error);

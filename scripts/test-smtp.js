const nodemailer = require('nodemailer');
require('dotenv').config();

console.log('Testing SMTP Configuration...');
console.log('EMAIL_ENABLED:', process.env.EMAIL_ENABLED);
console.log('SMTP_HOST:', process.env.SMTP_HOST);
console.log('SMTP_PORT:', process.env.SMTP_PORT);
console.log('SMTP_SECURE:', process.env.SMTP_SECURE);
console.log('SMTP_USER:', process.env.SMTP_USER);
console.log('SMTP_PASS:', process.env.SMTP_PASS ? '***' : 'NOT SET');
console.log('MAIL_FROM:', process.env.MAIL_FROM);

const enabled = String(process.env.EMAIL_ENABLED || '').toLowerCase() === 'true';
console.log('Email enabled:', enabled);

if (!enabled) {
  console.log('❌ Email is disabled (EMAIL_ENABLED is not true)');
  process.exit(1);
}

if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
  console.log('❌ Missing required SMTP configuration');
  console.log('Required: SMTP_HOST, SMTP_USER, SMTP_PASS');
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false') === 'true',
  auth: { 
    user: process.env.SMTP_USER, 
    pass: process.env.SMTP_PASS 
  },
});

async function testSMTP() {
  try {
    console.log('🔄 Testing SMTP connection...');
    await transporter.verify();
    console.log('✅ SMTP connection successful');
    
    console.log('🔄 Testing email send...');
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || 'noreply@biz365.ai',
      to: 'test@example.com',
      subject: 'Test Email',
      html: '<p>This is a test email</p>',
      text: 'This is a test email'
    });
    
    console.log('✅ Test email sent successfully:', info.messageId);
    
  } catch (error) {
    console.error('❌ SMTP test failed:', error.message);
    console.error('Full error:', error);
  }
}

testSMTP();

import nodemailer from 'nodemailer';

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

/**
 * Send email
 */
export async function sendEmail(to: string, subject: string, preheader: string, htmlContent?: string): Promise<void> {
  try {
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@biz365.ai',
      to: to,
      subject: subject,
      text: preheader,
      html: htmlContent || generateEmailHTML(subject, preheader),
    };

    await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully to ${to}`);
  } catch (error) {
    console.error('Failed to send email:', error);
    throw new Error(`Failed to send email to ${to}`);
  }
}

/**
 * Generate HTML email template
 */
function generateEmailHTML(subject: string, preheader: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h1 style="color: #2E6B62; margin-bottom: 20px;">${subject}</h1>
        <p style="font-size: 16px; margin-bottom: 20px;">${preheader}</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="#" style="background-color: #2E6B62; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Campaign</a>
        </div>
      </div>
      <div style="margin-top: 20px; font-size: 12px; color: #666; text-align: center;">
        <p>This email was sent by Biz365. If you no longer wish to receive these emails, you can unsubscribe.</p>
      </div>
    </body>
    </html>
  `;
}

/**
 * Validate email address format
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Generate email campaign HTML from campaign data
 */
export function generateCampaignEmailHTML(campaign: any): string {
  const { titles, reward, creative, terms } = campaign;
  
  const rewardText = getRewardText(reward);
  const rewardDescription = getRewardDescription(reward);
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${titles.headline}</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: ${creative.theme_color}; color: ${creative.text_color}; padding: 30px; border-radius: 8px; text-align: center;">
        <h1 style="margin: 0 0 10px 0; font-size: 28px;">${titles.headline}</h1>
        <p style="margin: 0 0 20px 0; font-size: 16px; opacity: 0.9;">${titles.subheadline}</p>
        <div style="background-color: rgba(255,255,255,0.2); padding: 20px; border-radius: 6px; margin: 20px 0;">
          <h2 style="margin: 0 0 10px 0; font-size: 24px;">${rewardText}</h2>
          ${rewardDescription ? `<p style="margin: 0; font-size: 14px; opacity: 0.9;">${rewardDescription}</p>` : ''}
        </div>
        <div style="margin: 30px 0;">
          <a href="#" style="background-color: white; color: ${creative.theme_color}; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Redeem Now</a>
        </div>
        <p style="margin: 0; font-size: 12px; opacity: 0.8;">Expires: ${terms.expiry_date}</p>
      </div>
      <div style="margin-top: 20px; font-size: 12px; color: #666; text-align: center;">
        <p>Terms and conditions apply. This offer cannot be combined with other promotions.</p>
      </div>
    </body>
    </html>
  `;
}

function getRewardText(reward: any): string {
  switch (reward.type) {
    case 'PERCENT_OFF':
      return `${reward.value_percent}% OFF`;
    case 'AMOUNT_OFF':
      return `$${reward.value_amount?.toFixed(2)} OFF`;
    case 'FREE_ITEM':
      return `Free ${reward.item_label}`;
    case 'NONE':
      return 'Special Offer';
    default:
      return 'Special Offer';
  }
}

function getRewardDescription(reward: any): string {
  if (reward.type === 'AMOUNT_OFF' && reward.min_purchase_amount) {
    return `Min $${reward.min_purchase_amount.toFixed(2)} purchase`;
  }
  if (reward.type === 'FREE_ITEM' && reward.min_purchase_amount) {
    return `Min $${reward.min_purchase_amount.toFixed(2)} purchase`;
  }
  return '';
}

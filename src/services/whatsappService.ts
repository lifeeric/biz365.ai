// WhatsApp Business API integration
// In a real implementation, this would integrate with WhatsApp Business API
// or a service like Twilio WhatsApp API

/**
 * Send WhatsApp message
 */
export async function sendWhatsApp(to: string, message: string): Promise<void> {
  // In a real implementation, you would:
  // 1. Integrate with WhatsApp Business API
  // 2. Use Twilio WhatsApp API
  // 3. Handle message templates for business messages
  
  console.log(`[WhatsApp Mock] Sending to ${to}: ${message}`);
  
  // Mock implementation - replace with actual WhatsApp API call
  try {
    // Example with Twilio WhatsApp API:
    // const twilio = require('twilio');
    // const client = twilio(accountSid, authToken);
    // 
    // await client.messages.create({
    //   from: 'whatsapp:+14155238886', // Twilio WhatsApp sandbox number
    //   to: `whatsapp:${to}`,
    //   body: message,
    // });
    
    console.log(`WhatsApp message sent successfully to ${to}`);
  } catch (error) {
    console.error('Failed to send WhatsApp message:', error);
    throw new Error(`Failed to send WhatsApp message to ${to}`);
  }
}

/**
 * Send WhatsApp template message
 */
export async function sendWhatsAppTemplate(to: string, templateName: string, parameters: string[]): Promise<void> {
  // In a real implementation, you would:
  // 1. Use pre-approved WhatsApp message templates
  // 2. Replace template parameters with actual values
  // 3. Send through WhatsApp Business API
  
  console.log(`[WhatsApp Template Mock] Sending template "${templateName}" to ${to} with parameters:`, parameters);
  
  // Mock implementation
  try {
    console.log(`WhatsApp template message sent successfully to ${to}`);
  } catch (error) {
    console.error('Failed to send WhatsApp template message:', error);
    throw new Error(`Failed to send WhatsApp template message to ${to}`);
  }
}

/**
 * Validate WhatsApp phone number
 */
export function validateWhatsAppNumber(phoneNumber: string): boolean {
  // WhatsApp uses international phone number format
  // Must start with country code and be valid phone number
  const whatsappRegex = /^\+[1-9]\d{1,14}$/;
  return whatsappRegex.test(phoneNumber);
}

/**
 * Format phone number for WhatsApp
 */
export function formatWhatsAppNumber(phoneNumber: string): string {
  // Ensure phone number starts with +
  if (!phoneNumber.startsWith('+')) {
    // Assume US number if no country code
    if (phoneNumber.length === 10) {
      return `+1${phoneNumber}`;
    }
    return `+${phoneNumber}`;
  }
  return phoneNumber;
}

/**
 * Generate WhatsApp campaign message
 */
export function generateWhatsAppCampaignMessage(campaign: any): string {
  const { titles, reward, terms } = campaign;
  
  const rewardText = getRewardText(reward);
  const rewardDescription = getRewardDescription(reward);
  
  let message = `🍽️ *${titles.headline}*\n\n`;
  message += `${titles.subheadline}\n\n`;
  message += `🎉 *${rewardText}*\n`;
  
  if (rewardDescription) {
    message += `${rewardDescription}\n\n`;
  }
  
  message += `⏰ Expires: ${terms.expiry_date}\n\n`;
  message += `📱 Tap the link to redeem: [Campaign Link]\n\n`;
  
  if (terms.contact_number) {
    message += `📞 Questions? Call us: ${terms.contact_number}\n\n`;
  }
  
  message += `Terms apply. Cannot be combined with other offers.`;
  
  return message;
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
      return 'Special Update';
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

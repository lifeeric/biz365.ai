import { Twilio } from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_FROM_NUMBER;

// Initialize Twilio client if credentials are available
const twilio = accountSid && authToken ? new Twilio(accountSid, authToken) : null;

/**
 * Send SMS message
 */
export async function sendSMS(to: string, message: string): Promise<void> {
  if (!twilio) {
    console.log(`[SMS Mock] Sending to ${to}: ${message}`);
    return;
  }

  try {
    await twilio.messages.create({
      body: message,
      from: fromNumber,
      to: to,
    });
    
    console.log(`SMS sent successfully to ${to}`);
  } catch (error) {
    console.error('Failed to send SMS:', error);
    throw new Error(`Failed to send SMS to ${to}`);
  }
}

/**
 * Calculate SMS cost based on message length
 */
export function calculateSMSCost(message: string): number {
  // GSM-7 encoding: 160 characters per SMS
  // UCS-2 encoding: 70 characters per SMS (for emojis, special chars)
  
  const gsm7Length = message.length;
  const ucs2Length = [...message].length; // Count Unicode characters
  
  // Use UCS-2 if message contains non-GSM-7 characters
  const isUCS2 = message.length !== ucs2Length || /[^\x00-\x7F]/.test(message);
  
  const charsPerSMS = isUCS2 ? 70 : 160;
  const smsCount = Math.ceil((isUCS2 ? ucs2Length : gsm7Length) / charsPerSMS);
  
  // Assume $0.0075 per SMS (Twilio pricing)
  const costPerSMS = 0.0075;
  
  return smsCount * costPerSMS;
}

/**
 * Validate phone number format
 */
export function validatePhoneNumber(phoneNumber: string): boolean {
  // Basic US phone number validation
  const usPhoneRegex = /^\+1[2-9]\d{2}[2-9]\d{2}\d{4}$/;
  return usPhoneRegex.test(phoneNumber);
}

/**
 * Format phone number for display
 */
export function formatPhoneNumber(phoneNumber: string): string {
  // Convert +1234567890 to (123) 456-7890
  if (phoneNumber.startsWith('+1') && phoneNumber.length === 12) {
    const number = phoneNumber.substring(2);
    return `(${number.substring(0, 3)}) ${number.substring(3, 6)}-${number.substring(6)}`;
  }
  return phoneNumber;
}

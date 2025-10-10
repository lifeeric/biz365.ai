/**
 * Phone/Mobile Number Utilities
 * Handles E.164 normalization for global loyalty system
 */

/**
 * Normalize phone number to E.164 format
 * E.164: +[country code][subscriber number]
 * Example: +14155552671
 * 
 * Simple implementation - install libphonenumber-js for advanced parsing
 */
export function normalizeToE164(
  phoneNumber: string,
  defaultCountry: string = 'US'
): string | null {
  try {
    // Remove common formatting characters
    let cleaned = phoneNumber.replace(/[\s\-\(\)\.]/g, '');
    
    // If already starts with +, validate and return
    if (cleaned.startsWith('+')) {
      if (/^\+[1-9]\d{1,14}$/.test(cleaned)) {
        return cleaned;
      }
      return null;
    }
    
    // Add country code based on defaultCountry
    const countryCodes: { [key: string]: string } = {
      'US': '+1',
      'IN': '+91',
      'GB': '+44',
      'CA': '+1',
      'AU': '+61'
    };
    
    const countryCode = countryCodes[defaultCountry] || '+1';
    
    // Remove leading 0 or 1 for US/CA numbers
    if (defaultCountry === 'US' || defaultCountry === 'CA') {
      cleaned = cleaned.replace(/^[01]/, '');
    }
    
    const e164 = `${countryCode}${cleaned}`;
    
    // Validate format
    if (/^\+[1-9]\d{1,14}$/.test(e164)) {
      return e164;
    }
    
    return null;
  } catch (error) {
    console.error('[Phone Utils] Error normalizing phone number:', error);
    return null;
  }
}

/**
 * Validate E.164 format
 */
export function isValidE164(phoneNumber: string): boolean {
  const e164Regex = /^\+[1-9]\d{1,14}$/;
  return e164Regex.test(phoneNumber);
}

/**
 * Extract country code from E.164
 */
export function getCountryCode(e164Number: string): string | null {
  try {
    const match = e164Number.match(/^\+(\d{1,3})/);
    return match ? match[1] : null;
  } catch (error) {
    return null;
  }
}

/**
 * Format E.164 for display
 * Example: +14155552671 → +1 (415) 555-2671
 */
export function formatForDisplay(e164Number: string): string {
  try {
    if (!e164Number.startsWith('+')) {
      return e164Number;
    }
    
    // Simple US formatting
    if (e164Number.startsWith('+1') && e164Number.length === 12) {
      const num = e164Number.substring(2);
      return `+1 (${num.substring(0, 3)}) ${num.substring(3, 6)}-${num.substring(6)}`;
    }
    
    // Simple India formatting
    if (e164Number.startsWith('+91') && e164Number.length === 13) {
      const num = e164Number.substring(3);
      return `+91 ${num.substring(0, 5)} ${num.substring(5)}`;
    }
    
    return e164Number;
  } catch (error) {
    return e164Number;
  }
}

/**
 * Batch normalize phone numbers
 */
export function batchNormalizeToE164(
  phoneNumbers: string[],
  defaultCountry: string = 'US'
): Map<string, string | null> {
  const results = new Map<string, string | null>();
  
  for (const phone of phoneNumbers) {
    const normalized = normalizeToE164(phone, defaultCountry);
    results.set(phone, normalized);
  }
  
  return results;
}

/**
 * Get mobile operator (if available)
 */
export function getMobileOperator(e164Number: string): string | null {
  // This would require additional carrier database
  // For now, return null - can be enhanced later
  return null;
}

export default {
  normalizeToE164,
  isValidE164,
  getCountryCode,
  formatForDisplay,
  batchNormalizeToE164,
  getMobileOperator
};

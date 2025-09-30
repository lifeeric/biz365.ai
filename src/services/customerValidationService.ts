/**
 * Customer Validation & Hygiene Service
 * Handles validation, de-duplication, and data hygiene for customers
 */

import { Customer } from '../models/Customer';
import { CustomerLifecycle } from '../models/CustomerLifecycle';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface DeduplicationResult {
  isDuplicate: boolean;
  duplicateCustomer?: Customer;
  mergeSuggestion?: {
    customerId: string;
    conflicts: Array<{
      field: string;
      existingValue: any;
      newValue: any;
    }>;
  };
}

export interface ImportValidationResult {
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
  }>;
  duplicates: Array<{
    row: number;
    customerId: string;
    conflicts: Array<{
      field: string;
      existingValue: any;
      newValue: any;
    }>;
  }>;
}

class CustomerValidationService {
  /**
   * Validate phone number and convert to E.164 format
   */
  validateAndNormalizePhone(phone: string, countryCode?: string): { isValid: boolean; normalized?: string; error?: string } {
    if (!phone) {
      return { isValid: false, error: 'Phone number is required' };
    }

    // Remove all non-digit characters except +
    const cleaned = phone.replace(/[^\d+]/g, '');
    
    // If it starts with +, it's already in E.164 format
    if (cleaned.startsWith('+')) {
      const phoneNumber = cleaned.substring(1);
      if (this.isValidE164Length(phoneNumber)) {
        return { isValid: true, normalized: cleaned };
      } else {
        return { isValid: false, error: 'Invalid E.164 phone number length' };
      }
    }

    // If no country code provided, try to detect or use default
    const defaultCountryCode = countryCode || '+1'; // Default to US
    const normalized = defaultCountryCode + cleaned;
    
    if (this.isValidE164Length(cleaned)) {
      return { isValid: true, normalized };
    } else {
      return { isValid: false, error: 'Invalid phone number length for country' };
    }
  }

  /**
   * Check if phone number length is valid for E.164
   */
  private isValidE164Length(phoneNumber: string): boolean {
    // E.164 allows 7-15 digits
    return phoneNumber.length >= 7 && phoneNumber.length <= 15;
  }

  /**
   * Validate email address
   */
  validateEmail(email: string): { isValid: boolean; normalized?: string; error?: string } {
    if (!email) {
      return { isValid: false, error: 'Email is required' };
    }

    // RFC 5322 compliant email regex (simplified)
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    
    if (!emailRegex.test(email)) {
      return { isValid: false, error: 'Invalid email format' };
    }

    // Normalize: lowercase and trim
    const normalized = email.toLowerCase().trim();
    
    return { isValid: true, normalized };
  }

  /**
   * Validate date
   */
  validateDate(dateString: string, fieldName: string): { isValid: boolean; date?: Date; error?: string } {
    if (!dateString) {
      return { isValid: true }; // Optional field
    }

    const date = new Date(dateString);
    
    if (isNaN(date.getTime())) {
      return { isValid: false, error: `Invalid ${fieldName} format` };
    }

    // Check if date is in the future (for DOB, anniversary)
    if (fieldName === 'dateOfBirth' || fieldName === 'anniversaryDate') {
      if (date > new Date()) {
        return { isValid: false, error: `${fieldName} cannot be in the future` };
      }
    }

    return { isValid: true, date };
  }

  /**
   * Validate customer data
   */
  validateCustomerData(customerData: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Required fields
    if (!customerData.firstName?.trim()) {
      errors.push('First name is required');
    }
    if (!customerData.lastName?.trim()) {
      errors.push('Last name is required');
    }

    // At least one contact method required
    const hasEmail = customerData.email?.trim();
    const hasPhone = customerData.mobileNumber?.trim();
    
    if (!hasEmail && !hasPhone) {
      errors.push('At least one contact method (email or phone) is required');
    }

    // Validate email if provided
    if (hasEmail) {
      const emailValidation = this.validateEmail(customerData.email);
      if (!emailValidation.isValid) {
        errors.push(emailValidation.error!);
      }
    }

    // Validate phone if provided
    if (hasPhone) {
      const phoneValidation = this.validateAndNormalizePhone(customerData.mobileNumber, customerData.countryCode);
      if (!phoneValidation.isValid) {
        errors.push(phoneValidation.error!);
      }
    }

    // Validate WhatsApp number if provided
    if (customerData.whatsappNumber?.trim()) {
      const whatsappValidation = this.validateAndNormalizePhone(customerData.whatsappNumber, customerData.whatsappCountryCode);
      if (!whatsappValidation.isValid) {
        errors.push(`WhatsApp number: ${whatsappValidation.error}`);
      }
    }

    // Validate dates
    if (customerData.dateOfBirth) {
      const dobValidation = this.validateDate(customerData.dateOfBirth, 'dateOfBirth');
      if (!dobValidation.isValid) {
        errors.push(dobValidation.error!);
      }
    }

    if (customerData.anniversaryDate) {
      const anniversaryValidation = this.validateDate(customerData.anniversaryDate, 'anniversaryDate');
      if (!anniversaryValidation.isValid) {
        errors.push(anniversaryValidation.error!);
      }
    }

    // Validate special dates
    if (customerData.specialDates) {
      try {
        const specialDates = Array.isArray(customerData.specialDates) ? customerData.specialDates : JSON.parse(customerData.specialDates);
        specialDates.forEach((specialDate: any, index: number) => {
          if (!specialDate.label?.trim()) {
            errors.push(`Special date ${index + 1}: label is required`);
          }
          if (!specialDate.date) {
            errors.push(`Special date ${index + 1}: date is required`);
          } else {
            const dateValidation = this.validateDate(specialDate.date, `special date ${index + 1}`);
            if (!dateValidation.isValid) {
              errors.push(`Special date ${index + 1}: ${dateValidation.error}`);
            }
          }
        });
      } catch (error) {
        errors.push('Invalid special dates format');
      }
    }

    // Validate preferred contact method
    if (customerData.preferredContactMethod) {
      const validMethods = ['WhatsApp', 'Email'];
      if (!validMethods.includes(customerData.preferredContactMethod)) {
        errors.push('Preferred contact method must be either "WhatsApp" or "Email"');
      }
    }

    // Warnings
    if (customerData.firstName?.length < 2) {
      warnings.push('First name is very short');
    }
    if (customerData.lastName?.length < 2) {
      warnings.push('Last name is very short');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Check for duplicate customers
   */
  async checkDuplicate(customerData: any, organizationId: string): Promise<DeduplicationResult> {
    try {
      // Primary deduplication: email
      if (customerData.email) {
        const emailCustomer = await Customer.findOne({
          where: {
            organizationId,
            email: customerData.email.toLowerCase().trim()
          }
        });

        if (emailCustomer) {
          return {
            isDuplicate: true,
            duplicateCustomer: emailCustomer,
            mergeSuggestion: {
              customerId: emailCustomer.id,
              conflicts: this.findConflicts(customerData, emailCustomer)
            }
          };
        }
      }

      // Secondary deduplication: mobile number
      if (customerData.mobileNumber) {
        const phoneValidation = this.validateAndNormalizePhone(customerData.mobileNumber, customerData.countryCode);
        if (phoneValidation.isValid) {
          const phoneCustomer = await Customer.findOne({
            where: {
              organizationId,
              mobileNumber: phoneValidation.normalized
            }
          });

          if (phoneCustomer) {
            return {
              isDuplicate: true,
              duplicateCustomer: phoneCustomer,
              mergeSuggestion: {
                customerId: phoneCustomer.id,
                conflicts: this.findConflicts(customerData, phoneCustomer)
              }
            };
          }
        }
      }

      // Fallback deduplication: name + zip
      if (customerData.firstName && customerData.lastName && customerData.zip) {
        const nameZipCustomer = await Customer.findOne({
          where: {
            organizationId,
            firstName: customerData.firstName.trim(),
            lastName: customerData.lastName.trim(),
            zip: customerData.zip.trim()
          }
        });

        if (nameZipCustomer) {
          return {
            isDuplicate: true,
            duplicateCustomer: nameZipCustomer,
            mergeSuggestion: {
              customerId: nameZipCustomer.id,
              conflicts: this.findConflicts(customerData, nameZipCustomer)
            }
          };
        }
      }

      return { isDuplicate: false };
    } catch (error) {
      console.error('Error checking for duplicates:', error);
      throw new Error('Failed to check for duplicates');
    }
  }

  /**
   * Find conflicts between new and existing customer data
   */
  private findConflicts(newData: any, existingCustomer: Customer): Array<{ field: string; existingValue: any; newValue: any }> {
    const conflicts: Array<{ field: string; existingValue: any; newValue: any }> = [];

    const fieldsToCheck = [
      'firstName', 'lastName', 'email', 'mobileNumber', 'whatsappNumber',
      'dateOfBirth', 'anniversaryDate', 'addressLine1', 'city', 'state', 'zip',
      'companyName', 'title', 'industry'
    ];

    fieldsToCheck.forEach(field => {
      const existingValue = (existingCustomer as any)[field];
      const newValue = newData[field];

      if (existingValue && newValue && existingValue.toString().trim() !== newValue.toString().trim()) {
        conflicts.push({
          field,
          existingValue,
          newValue
        });
      }
    });

    return conflicts;
  }

  /**
   * Validate CSV import data
   */
  async validateImportData(csvData: any[], organizationId: string): Promise<ImportValidationResult> {
    const result: ImportValidationResult = {
      validRows: 0,
      invalidRows: 0,
      duplicateRows: 0,
      errors: [],
      duplicates: []
    };

    for (let i = 0; i < csvData.length; i++) {
      const row = csvData[i];
      const rowNumber = i + 1;

      // Validate row data
      const validation = this.validateCustomerData(row);
      
      if (!validation.isValid) {
        result.invalidRows++;
        validation.errors.forEach(error => {
          result.errors.push({
            row: rowNumber,
            field: 'general',
            message: error
          });
        });
        continue;
      }

      // Check for duplicates
      const duplicateCheck = await this.checkDuplicate(row, organizationId);
      
      if (duplicateCheck.isDuplicate) {
        result.duplicateRows++;
        result.duplicates.push({
          row: rowNumber,
          customerId: duplicateCheck.mergeSuggestion!.customerId,
          conflicts: duplicateCheck.mergeSuggestion!.conflicts
        });
        continue;
      }

      result.validRows++;
    }

    return result;
  }

  /**
   * Normalize customer data for storage
   */
  normalizeCustomerData(customerData: any): any {
    const normalized = { ...customerData };

    // Normalize email
    if (normalized.email) {
      normalized.email = normalized.email.toLowerCase().trim();
    }

    // Normalize phone numbers
    if (normalized.mobileNumber) {
      const phoneValidation = this.validateAndNormalizePhone(normalized.mobileNumber, normalized.countryCode);
      if (phoneValidation.isValid) {
        normalized.mobileNumber = phoneValidation.normalized;
      }
    }

    if (normalized.whatsappNumber) {
      const whatsappValidation = this.validateAndNormalizePhone(normalized.whatsappNumber, normalized.whatsappCountryCode);
      if (whatsappValidation.isValid) {
        normalized.whatsappNumber = whatsappValidation.normalized;
      }
    }

    // Normalize names
    normalized.firstName = normalized.firstName?.trim();
    normalized.lastName = normalized.lastName?.trim();

    // Normalize address
    normalized.addressLine1 = normalized.addressLine1?.trim();
    normalized.addressLine2 = normalized.addressLine2?.trim();
    normalized.city = normalized.city?.trim();
    normalized.state = normalized.state?.trim();
    normalized.zip = normalized.zip?.trim();
    normalized.country = normalized.country?.trim().toUpperCase();

    // Normalize professional fields
    normalized.companyName = normalized.companyName?.trim();
    normalized.title = normalized.title?.trim();
    normalized.industry = normalized.industry?.trim();

    return normalized;
  }

  /**
   * Log customer lifecycle activity
   */
  async logActivity(customerId: string, organizationId: string, activityType: string, title: string, description?: string, metadata?: any): Promise<void> {
    try {
      await CustomerLifecycle.create({
        customerId,
        organizationId,
        activityType: activityType as any,
        title,
        description,
        metadata
      });
    } catch (error) {
      console.error('Error logging customer activity:', error);
      // Don't throw error - logging failure shouldn't break the main operation
    }
  }
}

export default new CustomerValidationService();

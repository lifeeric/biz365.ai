import { CampaignCreationAttributes, CampaignAttributes } from '../models/Campaign';

interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// Validate campaign creation
export function validateCampaignCreation(data: any): ValidationResult {
  const errors: string[] = [];

  // Required fields
  if (!data.campaignName || typeof data.campaignName !== 'string' || data.campaignName.trim().length === 0) {
    errors.push('Campaign name is required');
  }

  if (!data.campaignTitle || typeof data.campaignTitle !== 'string' || data.campaignTitle.trim().length === 0) {
    errors.push('Campaign title is required');
  }

  if (!data.campaignDescription || typeof data.campaignDescription !== 'string' || data.campaignDescription.trim().length === 0) {
    errors.push('Campaign description is required');
  }

  // Validate reward type
  const validRewardTypes = ['no_discount', 'free_item', 'discount_price', 'discount_percentage'];
  if (!data.rewardType || !validRewardTypes.includes(data.rewardType)) {
    errors.push('Valid reward type is required');
  }

  // Validate reward configuration based on type
  if (data.rewardType && data.rewardConfig) {
    const rewardErrors = validateRewardConfig(data.rewardType, data.rewardConfig);
    errors.push(...rewardErrors);
  }

  // Validate validity mode
  const validValidityModes = ['present', 'future'];
  if (!data.validityMode || !validValidityModes.includes(data.validityMode)) {
    errors.push('Valid validity mode is required');
  }

  // Validate dates based on validity mode
  if (data.validityMode === 'present' && !data.validUpTo) {
    errors.push('Valid up to date is required for present campaigns');
  }

  if (data.validityMode === 'future') {
    if (!data.startDate || !data.endDate) {
      errors.push('Start date and end date are required for future campaigns');
    }
    if (data.startDate && data.endDate && new Date(data.startDate) >= new Date(data.endDate)) {
      errors.push('End date must be after start date');
    }
  }

  // Validate contact information
  if (data.displayContactNumber) {
    const validCountries = ['USA', 'CAN', 'IND'];
    if (!data.contactCountry || !validCountries.includes(data.contactCountry)) {
      errors.push('Valid contact country is required');
    }
    if (!data.contactNumber || typeof data.contactNumber !== 'string' || data.contactNumber.trim().length === 0) {
      errors.push('Contact number is required when display contact number is enabled');
    }
  }

  // Validate channels
  const validChannels = ['sms', 'email', 'whatsapp'];
  if (!data.channels || !Array.isArray(data.channels) || data.channels.length === 0) {
    errors.push('At least one channel is required');
  } else {
    for (const channel of data.channels) {
      if (!validChannels.includes(channel)) {
        errors.push(`Invalid channel: ${channel}`);
      }
    }
  }

  // Validate primary channel
  if (!data.primaryChannel || !validChannels.includes(data.primaryChannel)) {
    errors.push('Valid primary channel is required');
  }

  // Validate target audience
  const validAudiences = ['all', 'segments'];
  if (!data.targetAudience || !validAudiences.includes(data.targetAudience)) {
    errors.push('Valid target audience is required');
  }

  if (data.targetAudience === 'segments') {
    if (!data.selectedSegments || !Array.isArray(data.selectedSegments) || data.selectedSegments.length === 0) {
      errors.push('At least one segment must be selected when targeting specific segments');
    }
  }

  // Validate SMS content if SMS channel is selected
  if (data.channels && data.channels.includes('sms')) {
    if (!data.smsContent || typeof data.smsContent !== 'string' || data.smsContent.trim().length === 0) {
      errors.push('SMS content is required when SMS channel is selected');
    }
  }

  // Validate colors
  if (data.themeColor && !isValidHexColor(data.themeColor)) {
    errors.push('Invalid theme color format');
  }

  if (data.textColor && !isValidHexColor(data.textColor)) {
    errors.push('Invalid text color format');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Validate campaign update
export function validateCampaignUpdate(data: any): ValidationResult {
  const errors: string[] = [];

  // Validate reward type if provided
  const validRewardTypes = ['no_discount', 'free_item', 'discount_price', 'discount_percentage'];
  if (data.rewardType && !validRewardTypes.includes(data.rewardType)) {
    errors.push('Invalid reward type');
  }

  // Validate reward configuration if provided
  if (data.rewardType && data.rewardConfig) {
    const rewardErrors = validateRewardConfig(data.rewardType, data.rewardConfig);
    errors.push(...rewardErrors);
  }

  // Validate validity mode if provided
  const validValidityModes = ['present', 'future'];
  if (data.validityMode && !validValidityModes.includes(data.validityMode)) {
    errors.push('Invalid validity mode');
  }

  // Validate dates if provided
  if (data.startDate && data.endDate && new Date(data.startDate) >= new Date(data.endDate)) {
    errors.push('End date must be after start date');
  }

  // Validate channels if provided
  const validChannels = ['sms', 'email', 'whatsapp'];
  if (data.channels && Array.isArray(data.channels)) {
    for (const channel of data.channels) {
      if (!validChannels.includes(channel)) {
        errors.push(`Invalid channel: ${channel}`);
      }
    }
  }

  // Validate primary channel if provided
  if (data.primaryChannel && !validChannels.includes(data.primaryChannel)) {
    errors.push('Invalid primary channel');
  }

  // Validate target audience if provided
  const validAudiences = ['all', 'segments'];
  if (data.targetAudience && !validAudiences.includes(data.targetAudience)) {
    errors.push('Invalid target audience');
  }

  // Validate colors if provided
  if (data.themeColor && !isValidHexColor(data.themeColor)) {
    errors.push('Invalid theme color format');
  }

  if (data.textColor && !isValidHexColor(data.textColor)) {
    errors.push('Invalid text color format');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Validate reward configuration based on reward type
function validateRewardConfig(rewardType: string, rewardConfig: any): string[] {
  const errors: string[] = [];

  switch (rewardType) {
    case 'free_item':
      if (!rewardConfig.itemName || typeof rewardConfig.itemName !== 'string' || rewardConfig.itemName.trim().length === 0) {
        errors.push('Item name is required for free item campaigns');
      }
      if (rewardConfig.minimumPurchaseRequired && (!rewardConfig.minimumPurchaseAmount || rewardConfig.minimumPurchaseAmount <= 0)) {
        errors.push('Minimum purchase amount must be greater than 0 when minimum purchase is required');
      }
      break;

    case 'discount_price':
      if (!rewardConfig.discountAmount || typeof rewardConfig.discountAmount !== 'number' || rewardConfig.discountAmount <= 0) {
        errors.push('Valid discount amount is required for price discount campaigns');
      }
      const validScopes = ['entire_purchase', 'specific_item'];
      if (!rewardConfig.discountScope || !validScopes.includes(rewardConfig.discountScope)) {
        errors.push('Valid discount scope is required');
      }
      if (rewardConfig.minimumPurchaseRequired && (!rewardConfig.minimumPurchaseAmount || rewardConfig.minimumPurchaseAmount <= 0)) {
        errors.push('Minimum purchase amount must be greater than 0 when minimum purchase is required');
      }
      break;

    case 'discount_percentage':
      if (!rewardConfig.discountPercentage || typeof rewardConfig.discountPercentage !== 'number' || rewardConfig.discountPercentage <= 0 || rewardConfig.discountPercentage > 100) {
        errors.push('Valid discount percentage (1-100) is required for percentage discount campaigns');
      }
      const validPercentageScopes = ['entire_purchase', 'specific_item'];
      if (!rewardConfig.percentageScope || !validPercentageScopes.includes(rewardConfig.percentageScope)) {
        errors.push('Valid percentage scope is required');
      }
      if (rewardConfig.purchaseAboveThreshold && (!rewardConfig.purchaseAboveAmount || rewardConfig.purchaseAboveAmount <= 0)) {
        errors.push('Purchase above amount must be greater than 0 when threshold is enabled');
      }
      break;

    case 'no_discount':
      // No additional validation needed for no discount
      break;

    default:
      errors.push('Unknown reward type');
  }

  return errors;
}

// Validate hex color format
function isValidHexColor(color: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
}

// Validate logo configuration
export function validateLogoConfig(logo: any): ValidationResult {
  const errors: string[] = [];

  if (!logo.url || typeof logo.url !== 'string') {
    errors.push('Logo URL is required');
  }

  if (!logo.name || typeof logo.name !== 'string') {
    errors.push('Logo name is required');
  }

  if (!logo.type || typeof logo.type !== 'string') {
    errors.push('Logo type is required');
  }

  const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (logo.type && !validTypes.includes(logo.type)) {
    errors.push('Logo must be in JPG or PNG format');
  }

  if (logo.size && (typeof logo.size !== 'number' || logo.size > 10 * 1024 * 1024)) {
    errors.push('Logo size must be less than 10MB');
  }

  const validFrames = ['circle', 'square'];
  if (logo.frame && !validFrames.includes(logo.frame)) {
    errors.push('Logo frame must be circle or square');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Validate banner image configuration
export function validateBannerImageConfig(bannerImage: any): ValidationResult {
  const errors: string[] = [];

  if (!bannerImage.url || typeof bannerImage.url !== 'string') {
    errors.push('Banner image URL is required');
  }

  if (!bannerImage.name || typeof bannerImage.name !== 'string') {
    errors.push('Banner image name is required');
  }

  if (!bannerImage.type || typeof bannerImage.type !== 'string') {
    errors.push('Banner image type is required');
  }

  const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (bannerImage.type && !validTypes.includes(bannerImage.type)) {
    errors.push('Banner image must be in JPG or PNG format');
  }

  if (bannerImage.size && (typeof bannerImage.size !== 'number' || bannerImage.size > 5 * 1024 * 1024)) {
    errors.push('Banner image size must be less than 5MB');
  }

  if (bannerImage.scale && (typeof bannerImage.scale !== 'number' || bannerImage.scale < 0.5 || bannerImage.scale > 2)) {
    errors.push('Banner scale must be between 0.5 and 2');
  }

  if (bannerImage.rotation && (typeof bannerImage.rotation !== 'number' || bannerImage.rotation < 0 || bannerImage.rotation >= 360)) {
    errors.push('Banner rotation must be between 0 and 359 degrees');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

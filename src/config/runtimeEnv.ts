import 'dotenv/config';

/**
 * Single source of truth for all runtime environment configuration
 * Eliminates env drift and provides consistent values across the application
 */

// Helper functions for environment variable parsing
const required = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const parseCors = (value?: string): string[] => {
  if (!value) return [];
  return value.split(',').map(s => s.trim()).filter(Boolean);
};

const getBoolean = (value?: string, defaultValue = false): boolean => {
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true';
};

const getNumber = (value?: string, defaultValue = 0): number => {
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
};

// Environment detection
const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

// Domain configuration
const baseDomain = process.env.BASE_DOMAIN || (isProd ? 'biz365.ai' : 'localhost');
const apiSub = process.env.API_SUBDOMAIN || 'api';
const appSub = process.env.APP_SUBDOMAIN || 'app';
const adminSub = process.env.ADMIN_SUBDOMAIN || 'admin';

// URL construction
const apiUrl = process.env.API_URL || process.env.PUBLIC_API_URL || 
  (isProd ? `https://${apiSub}.${baseDomain}` : `http://localhost:3000`);
const appUrl = process.env.APP_URL || process.env.PUBLIC_APP_URL || 
  (isProd ? `https://${appSub}.${baseDomain}` : 'http://localhost:5174');
const adminUrl = process.env.ADMIN_URL || process.env.PUBLIC_ADMIN_URL || 
  (isProd ? `https://${adminSub}.${baseDomain}` : 'http://localhost:5175');

// CORS origins - single source of truth
const corsOrigins = (() => {
  const envOrigins = parseCors(process.env.CORS_ALLOWED_ORIGINS || process.env.CORS_ORIGIN || process.env.FRONTEND_ORIGINS || process.env.FRONTEND_URLS);
  
  if (envOrigins.length > 0) {
    return envOrigins;
  }
  
  // Default origins based on environment
  if (isProd) {
    return [
      'https://biz365.ai',
      'https://app.biz365.ai',
      'https://admin.biz365.ai',
      'https://get.biz365.ai',
      'https://api.biz365.ai'
    ];
  } else {
    return [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
      'http://localhost:3001'
    ];
  }
})();

// Cookie configuration
const jwtCookieName = process.env.JWT_COOKIE_NAME || 'bz_sess';
const cookieDomain = process.env.COOKIE_DOMAIN || (isProd ? '.biz365.ai' : undefined);

// OAuth configuration
const googleClientId = process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_OAUTH_CLIENT_ID || '';
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_OAUTH_CLIENT_SECRET || '';

// OAuth redirect URIs - single source of truth
const googleRedirectUri = `${apiUrl}/oauth/google/callback`;
const appleRedirectUri = `${apiUrl}/oauth/apple/callback`;

// OAuth success/error redirects
const successRedirectApp = process.env.OAUTH_SUCCESS_REDIRECT || `${appUrl}/dashboard`;
// Force the correct redirect URL to dashboard regardless of environment variable
const finalSuccessRedirectApp = `${appUrl}/dashboard`;

// Debug logging for redirect URLs
console.log('OAuth Redirect URLs:', {
  successRedirectApp,
  finalSuccessRedirectApp,
  appUrl,
  envVar: process.env.OAUTH_SUCCESS_REDIRECT
});
const successRedirectAdmin = process.env.OAUTH_ADMIN_SUCCESS_REDIRECT || `${adminUrl}/auth/oauth/callback`;
const errorRedirect = process.env.OAUTH_ERROR_REDIRECT || `${appUrl}/auth/error`;

// Google Business Profile OAuth (separate from user OAuth)
const googleBusinessClientId = process.env.GOOGLE_BUSINESS_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
const googleBusinessClientSecret = process.env.GOOGLE_BUSINESS_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';
const googleBusinessRedirectUri = process.env.GOOGLE_BUSINESS_REDIRECT_URI || `${apiUrl}/oauth/google/callback`;
const googleBusinessScopes = process.env.GOOGLE_BUSINESS_SCOPES || 'https://www.googleapis.com/auth/business.manage';

// Google Business Profile APIs (Updated to new endpoints)
const gbpAccountMgmtApi = process.env.GBP_ACCOUNT_MGMT_API || 'https://mybusinessaccountmanagement.googleapis.com/v1';
const gbpBusinessInfoApi = process.env.GBP_BUSINESS_INFO_API || 'https://businessprofile.googleapis.com/v1';
const gbpPerformanceApi = process.env.GBP_PERFORMANCE_API || 'https://businessprofileperformance.googleapis.com/v1';
const gbpVerificationsApi = process.env.GBP_VERIFICATIONS_API || 'https://mybusinessverifications.googleapis.com/v1';

// Google Cloud Platform Configuration
const gcpProjectId = process.env.GCP_PROJECT_ID || '';
const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY || '';

// Pub/Sub Configuration for Real-time Updates
const pubsubReviewsTopic = process.env.PUBSUB_REVIEWS_TOPIC || '';
const pubsubReviewsSubscription = process.env.PUBSUB_REVIEWS_SUBSCRIPTION || '';
const webhookPublicUrl = process.env.WEBHOOK_PUBLIC_URL || '';
const webhookAudience = process.env.WEBHOOK_AUDIENCE || '';
const pubsubPushServiceAccount = process.env.PUBSUB_PUSH_SERVICE_ACCOUNT || '';

// AI Configuration
const openRouterApiKey = process.env.OPENROUTER_API_KEY || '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';

// Stripe Payment Gateway Configuration
const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';
const stripeSecretKey = process.env.STRIPE_SECRET_KEY || '';
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const stripeApiVersion = process.env.STRIPE_API_VERSION || '2023-10-16';
const stripeSuccessRedirectUrl = process.env.STRIPE_SUCCESS_REDIRECT_URL || `${appUrl}/payment/success`;
const stripeCancelRedirectUrl = process.env.STRIPE_CANCEL_REDIRECT_URL || `${appUrl}/payment/cancel`;

// Trust proxy configuration
const trustProxy = getBoolean(process.env.TRUST_PROXY, isProd);

export const runtimeEnv = {
  // Environment
  nodeEnv,
  isProd,
  
  // URLs
  apiUrl,
  appUrl,
  adminUrl,
  
  // CORS
  allowedOrigins: corsOrigins,
  
  // Cookies
  jwtCookieName,
  cookieDomain,
  
  // OAuth
  googleClientId,
  googleClientSecret,
  googleRedirectUri,
  appleRedirectUri,
  successRedirectApp: finalSuccessRedirectApp, // Force correct redirect URL
  successRedirectAdmin,
  errorRedirect,
  
  // Google Business Profile OAuth
  googleBusinessClientId,
  googleBusinessClientSecret,
  googleBusinessRedirectUri,
  googleBusinessScopes,
  
  // Google Business Profile APIs
  gbpAccountMgmtApi,
  gbpBusinessInfoApi,
  gbpPerformanceApi,
  gbpVerificationsApi,
  
  // Pub/Sub
  gcpProjectId,
  pubsubReviewsTopic,
  pubsubReviewsSubscription,
  webhookPublicUrl,
  webhookAudience,
  pubsubPushServiceAccount,
  
  // Maps
  googleMapsApiKey,
  
  // AI Configuration
  openRouterApiKey,
  
  // Stripe Payment Gateway
  // stripePublishableKey,
  // stripeSecretKey,
  // stripeWebhookSecret,
  // stripeApiVersion,
  // stripeSuccessRedirectUrl,
  // stripeCancelRedirectUrl,
  
  // Server
  trustProxy,
  
  // Validation helpers
  validate: () => {
    const errors: string[] = [];
    
    if (isProd && !googleClientId) {
      errors.push('GOOGLE_CLIENT_ID is required in production');
    }
    
    if (isProd && !googleClientSecret) {
      errors.push('GOOGLE_CLIENT_SECRET is required in production');
    }
    
    // Stripe validation (only if enabled)
    const stripeEnabled = getBoolean(process.env.STRIPE_ENABLED, false);
    if (isProd && stripeEnabled && !stripeSecretKey) {
      errors.push('STRIPE_SECRET_KEY is required in production when Stripe is enabled');
    }
    
    if (isProd && stripeEnabled && !stripePublishableKey) {
      errors.push('STRIPE_PUBLISHABLE_KEY is required in production when Stripe is enabled');
    }
    
    if (errors.length > 0) {
      throw new Error(`Runtime environment validation failed:\n${errors.join('\n')}`);
    }
  }
};

// Validate configuration on import
try {
  runtimeEnv.validate();
} catch (error) {
  console.warn('⚠️  Runtime environment validation warning:', error instanceof Error ? error.message : String(error));
}

export default runtimeEnv;

import { pool } from '../db/database';
import { runtimeEnv } from '../config/runtimeEnv';

export interface GoogleBusinessAccount {
  id: string;
  organization_id: string;
  google_account_id: string;
  account_name: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface GoogleBusinessLocation {
  name: string;
  locationId: string;
  title: string;
  address: string;
  phoneNumber: string;
  websiteUri: string;
  primaryCategory: string;
  regularHours: any;
  specialHours: any;
  metadata: any;
}

export interface GoogleReview {
  name: string;
  reviewId: string;
  reviewer: {
    displayName: string;
    profilePhotoUrl: string;
    isAnonymous: boolean;
  };
  starRating: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE';
  comment: string;
  createTime: string;
  updateTime: string;
  reviewReply?: {
    comment: string;
    updateTime: string;
  };
}

export interface GoogleTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

export interface GoogleAccountsResponse {
  accounts: any[];
}

export interface GoogleLocationsResponse {
  locations: GoogleBusinessLocation[];
}

export interface GoogleReviewsResponse {
  reviews: GoogleReview[];
}

export class GoogleBusinessService {
  /**
   * Generate OAuth URL for Google Business Profile connection
   */
  static generateAuthUrl(organizationId: string): string {
    const params = new URLSearchParams({
      client_id: runtimeEnv.googleBusinessClientId,
      redirect_uri: runtimeEnv.googleBusinessRedirectUri,
      scope: runtimeEnv.googleBusinessScopes,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      state: `business_${organizationId}`, // Prefix with 'business_' to identify Google Business OAuth
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Handle OAuth callback - exchange code for tokens and store them
   */
  static async handleOAuthCallback(code: string, organizationId: string): Promise<void> {
    // Remove 'business_' prefix from state if present
    const cleanOrgId = organizationId.replace(/^business_/, '');
    
    // Exchange code for tokens
    await this.exchangeCodeForToken(code, cleanOrgId);
  }

  /**
   * Exchange authorization code for access token
   */
  static async exchangeCodeForToken(code: string, organizationId: string): Promise<GoogleTokenResponse> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: runtimeEnv.googleBusinessClientId,
        client_secret: runtimeEnv.googleBusinessClientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: runtimeEnv.googleBusinessRedirectUri,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    const tokenData = await response.json() as GoogleTokenResponse;
    
    // Store tokens in database
    await this.storeTokens(organizationId, tokenData);
    
    return tokenData;
  }

  /**
   * Store Google Business tokens in database
   */
  static async storeTokens(organizationId: string, tokenData: GoogleTokenResponse): Promise<void> {
    const expiresAt = new Date(Date.now() + (tokenData.expires_in * 1000));
    
    await pool.query(`
      INSERT INTO app.google_business_accounts (
        organization_id, 
        google_account_id, 
        account_name, 
        access_token, 
        refresh_token, 
        token_expires_at,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      ON CONFLICT (organization_id) 
      DO UPDATE SET 
        google_account_id = $2,
        account_name = $3,
        access_token = $4,
        refresh_token = $5,
        token_expires_at = $6,
        updated_at = NOW()
    `, [
      organizationId,
      'temp_account_id', // Will be updated when we fetch account info
      'Google Business Account',
      tokenData.access_token,
      tokenData.refresh_token,
      expiresAt
    ]);
  }

  /**
   * Get valid access token (refresh if needed)
   */
  static async getValidAccessToken(organizationId: string): Promise<string> {
    const result = await pool.query(`
      SELECT access_token, refresh_token, token_expires_at 
      FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    if (result.rows.length === 0) {
      throw new Error('Google Business account not found');
    }

    const { access_token, refresh_token, token_expires_at } = result.rows[0];
    
    // Check if token is expired (with 5 minute buffer)
    const now = new Date();
    const expiresAt = new Date(token_expires_at);
    const bufferTime = 5 * 60 * 1000; // 5 minutes

    if (now.getTime() + bufferTime >= expiresAt.getTime()) {
      // Token is expired or about to expire, refresh it
      return await this.refreshAccessToken(organizationId, refresh_token);
    }

    return access_token;
  }

  /**
   * Refresh access token
   */
  static async refreshAccessToken(organizationId: string, refreshToken: string): Promise<string> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: runtimeEnv.googleBusinessClientId,
        client_secret: runtimeEnv.googleBusinessClientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token refresh failed: ${error}`);
    }

    const tokenData = await response.json() as GoogleTokenResponse;
    const expiresAt = new Date(Date.now() + (tokenData.expires_in * 1000));

    // Update tokens in database
    await pool.query(`
      UPDATE app.google_business_accounts 
      SET access_token = $1, token_expires_at = $2, updated_at = NOW()
      WHERE organization_id = $3
    `, [tokenData.access_token, expiresAt, organizationId]);

    return tokenData.access_token;
  }

  /**
   * Get Google Business accounts for organization
   */
  static async getAccounts(organizationId: string): Promise<any[]> {
    try {
      console.log('Getting Google Business accounts for organization:', organizationId);
      
      const accessToken = await this.getValidAccessToken(organizationId);
      console.log('Access token obtained, length:', accessToken?.length || 0);
      
      const apiUrl = `${runtimeEnv.gbpAccountMgmtApi}/accounts`;
      console.log('Calling Google Business API:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('Google Business API response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Google Business API error response:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });

        // Handle rate limiting with retry
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          const retrySeconds = retryAfter ? parseInt(retryAfter) : 60;
          
          console.log(`⏰ Google Business API rate limited. Retrying after ${retrySeconds} seconds...`);
          
          await new Promise(resolve => setTimeout(resolve, retrySeconds * 1000));
          console.log('🔄 Retrying Google Business API call...');
          
          const retryResponse = await fetch(apiUrl, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
          });

          if (retryResponse.ok) {
            console.log('✅ Retry successful for Google Business API');
            const retryData = await retryResponse.json() as GoogleAccountsResponse;
            return retryData.accounts || [];
          } else {
            console.log('❌ Retry also failed for Google Business API');
          }
        }

        let errorMessage = `Google Business API error: ${response.status}`;
        
        if (response.status === 401) {
          errorMessage = 'Insufficient permissions for Google Business Profile API.';
        } else if (response.status === 403) {
          errorMessage = 'Invalid request to Google Business Profile API.';
        } else if (response.status === 429) {
          errorMessage = 'Google Business Profile API rate limit exceeded. Please try again later.';
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json() as GoogleAccountsResponse;
      console.log('Google Business API response data:', { accountCount: data.accounts?.length || 0 });
      
      return data.accounts || [];
    } catch (error) {
      console.error('Error fetching Google Business accounts:', error);
      throw error;
    }
  }

  /**
   * Get locations for a specific account
   */
  static async getLocations(organizationId: string, accountId: string): Promise<GoogleBusinessLocation[]> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(`${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch locations: ${response.statusText}`);
    }

    const data = await response.json() as GoogleLocationsResponse;
    return data.locations || [];
  }

  /**
   * Get reviews for a specific location
   */
  static async getReviews(organizationId: string, accountId: string, locationId: string): Promise<GoogleReview[]> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch reviews: ${response.statusText}`);
    }

    const data = await response.json() as GoogleReviewsResponse;
    return data.reviews || [];
  }

  /**
   * Respond to a review (Alternative method with account and location IDs)
   */
  static async respondToReview(
    organizationId: string, 
    accountId: string, 
    locationId: string, 
    reviewId: string, 
    comment: string
  ): Promise<void> {
    try {
      console.log(`🔄 Attempting to respond to review ${reviewId} for account ${accountId}, location ${locationId}`);
      
      const accessToken = await this.getValidAccessToken(organizationId);
      console.log('✅ Access token obtained successfully');

      // Use the correct API endpoint format for Google Business Profile API
      const apiUrl = `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews/${reviewId}:reply`;
      console.log(`🌐 Making API call to: ${apiUrl}`);

      const requestBody = {
        comment: comment
      };
      console.log('📝 Request body:', requestBody);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      console.log(`📊 API Response Status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Google Business Profile API Error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });
        
        // Handle specific error cases
        if (response.status === 401) {
          throw new Error('Authentication failed - token may be expired or invalid');
        } else if (response.status === 403) {
          throw new Error('Insufficient permissions to reply to reviews');
        } else if (response.status === 404) {
          throw new Error('Review not found or location not accessible');
        } else if (response.status === 400) {
          throw new Error(`Bad request: ${errorText}`);
        }
        
        throw new Error(`Google Business Profile API error: ${response.status} - ${errorText}`);
      }

      const responseData = await response.json();
      console.log('✅ Review response posted successfully:', responseData);

    } catch (error) {
      console.error('❌ Error responding to review:', {
        organizationId,
        accountId,
        locationId,
        reviewId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  /**
   * Respond to a review (Simplified method with business ID)
   */
  static async respondToReviewSimple(organizationId: string, businessId: string, reviewId: string, responseText: string): Promise<boolean> {
    try {
      console.log(`🔄 Attempting to respond to review ${reviewId} for business ${businessId}`);
      
      const accessToken = await this.getValidAccessToken(organizationId);
      console.log('✅ Access token obtained successfully');
      
      // Get accounts and locations
      const accounts = await this.getAccounts(organizationId);
      if (accounts.length === 0) {
        throw new Error('No Google Business accounts found');
      }
      console.log(`📋 Found ${accounts.length} Google Business accounts`);

      const locations = await this.getLocations(organizationId, accounts[0].name);
      const location = locations.find(loc => loc.name === businessId) || locations[0];
      
      if (!location) {
        throw new Error('Business location not found');
      }
      console.log(`📍 Using location: ${location.name} (${location.title})`);

      // Use the correct API endpoint format for Google Business Profile API
      const apiUrl = `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accounts[0].name}/locations/${location.name}/reviews/${reviewId}:reply`;
      console.log(`🌐 Making API call to: ${apiUrl}`);

      const requestBody = {
        comment: responseText
      };
      console.log('📝 Request body:', requestBody);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      console.log(`📊 API Response Status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Google Business Profile API Error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });
        
        // Handle specific error cases
        if (response.status === 401) {
          throw new Error('Authentication failed - token may be expired or invalid');
        } else if (response.status === 403) {
          throw new Error('Insufficient permissions to reply to reviews');
        } else if (response.status === 404) {
          throw new Error('Review not found or location not accessible');
        } else if (response.status === 400) {
          throw new Error(`Bad request: ${errorText}`);
        }
        
        throw new Error(`Google Business Profile API error: ${response.status} - ${errorText}`);
      }

      const responseData = await response.json();
      console.log('✅ Review response posted successfully:', responseData);
      return true;

    } catch (error) {
      console.error('❌ Error responding to review:', {
        organizationId,
        businessId,
        reviewId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }

  /**
   * Get business profile details
   */
  static async getBusinessProfile(organizationId: string, businessId: string): Promise<any> {
    try {
      const accessToken = await this.getValidAccessToken(organizationId);
      
      // First get accounts to find the right one
      const accounts = await this.getAccounts(organizationId);
      if (accounts.length === 0) {
        throw new Error('No Google Business accounts found');
      }

      // Get locations for the first account
      const locations = await this.getLocations(organizationId, accounts[0].name);
      const location = locations.find(loc => loc.name === businessId) || locations[0];
      
      if (!location) {
        throw new Error('Business location not found');
      }

      // Get detailed location information
      const response = await fetch(
        `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accounts[0].name}/locations/${location.name}`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch business profile: ${response.statusText}`);
      }

      const data = await response.json() as any;
      
      return {
        name: data.title || 'Business Profile',
        rating: parseFloat(data.regularHours?.rating) || 0,
        totalReviews: parseInt(data.regularHours?.totalReviewCount) || 0,
        address: data.storefrontAddress?.addressLines?.join(', ') || '',
        phone: data.primaryPhone || '',
        website: data.websiteUri || '',
        hours: this.formatBusinessHours(data.regularHours),
        status: data.state?.name || 'active',
        category: data.primaryCategory?.displayName || '',
        verified: data.verificationState === 'VERIFIED',
        photos: data.photos || [],
        attributes: data.attributes || []
      };
    } catch (error) {
      console.error('Error fetching business profile:', error);
      throw error;
    }
  }

  /**
   * Format business hours for display
   */
  private static formatBusinessHours(hours: any): string {
    if (!hours || !hours.openHours) {
      return 'Hours not available';
    }

    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const formattedHours = hours.openHours.map((day: any, index: number) => {
      const dayName = dayNames[index] || `Day ${index + 1}`;
      const openTime = day.openTime || 'Closed';
      const closeTime = day.closeTime || 'Closed';
      
      if (openTime === 'Closed' || closeTime === 'Closed') {
        return `${dayName}: Closed`;
      }
      
      return `${dayName}: ${openTime} - ${closeTime}`;
    });

    return formattedHours.join('\n');
  }

  /**
   * Disconnect Google Business account
   */
  static async disconnect(organizationId: string): Promise<void> {
    await pool.query(`
      DELETE FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);
  }

  // Additional methods needed for compatibility with existing routes
  static async isConnected(organizationId: string): Promise<boolean> {
    try {
      const result = await pool.query(`
        SELECT id FROM app.google_business_accounts 
        WHERE organization_id = $1
      `, [organizationId]);
      return result.rows.length > 0;
    } catch (error) {
      return false;
    }
  }

  static async getReviewStats(organizationId: string, accountId: string, locationId: string): Promise<any> {
    try {
      const reviews = await this.getReviews(organizationId, accountId, locationId);
      const totalReviews = reviews.length;
      const ratingMap = { 'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5 };
      
      const averageRating = totalReviews > 0 
        ? reviews.reduce((sum, review) => sum + ratingMap[review.starRating], 0) / totalReviews
        : 0;
      
      const ratingDistribution = reviews.reduce((dist, review) => {
        const rating = ratingMap[review.starRating];
        dist[rating] = (dist[rating] || 0) + 1;
        return dist;
      }, {} as any);

      return {
        totalReviews,
        averageRating,
        ratingDistribution,
        recentReviews: reviews.slice(0, 10)
      };
    } catch (error) {
      console.error('Error getting review stats:', error);
      return { totalReviews: 0, averageRating: 0, ratingDistribution: {}, recentReviews: [] };
    }
  }

  static async getPerformanceMetrics(organizationId: string, accountId: string, locationId: string): Promise<any> {
    // Placeholder implementation
    return {
      views: 0,
      searches: 0,
      calls: 0,
      directions: 0,
      websiteClicks: 0
    };
  }

  static async getVerificationStatus(organizationId: string, accountId: string, locationId: string): Promise<any> {
    // Placeholder implementation
    return {
      verified: false,
      status: 'pending'
    };
  }

  static async getBusinessInsights(organizationId: string, businessId: string, period: string): Promise<any> {
    // Placeholder implementation
    return {
      views: 0,
      searches: 0,
      calls: 0,
      directions: 0,
      websiteClicks: 0
    };
  }

  static async updateBusinessInfo(organizationId: string, businessId: string, updates: any): Promise<boolean> {
    // Placeholder implementation
    console.log('updateBusinessInfo called with:', { organizationId, businessId, updates });
    return true;
  }

  static async getLocationDetails(organizationId: string, businessId: string): Promise<any> {
    try {
      return await this.getBusinessProfile(organizationId, businessId);
    } catch (error) {
      console.error('Error getting location details:', error);
      return null;
    }
  }

  static async setupWebhook(accountId: string, locationId: string): Promise<boolean> {
    // Placeholder implementation
    console.log('setupWebhook called with:', { accountId, locationId });
    return true;
  }

  static async fetchGoogleReviews(organizationId: string, businessId: string, options: any = {}): Promise<any[]> {
    try {
      const accounts = await this.getAccounts(organizationId);
      if (accounts.length === 0) return [];
      
      const locations = await this.getLocations(organizationId, accounts[0].name);
      const location = locations.find(loc => loc.name === businessId) || locations[0];
      
      if (!location) return [];
      
      const reviews = await this.getReviews(organizationId, accounts[0].name, location.name);
      
      // Transform reviews to match expected format
      return reviews.map((review: any) => ({
        id: review.name?.split('/').pop() || review.reviewId,
        text: review.comment || '',
        rating: review.starRating === 'ONE' ? 1 : review.starRating === 'TWO' ? 2 : review.starRating === 'THREE' ? 3 : review.starRating === 'FOUR' ? 4 : review.starRating === 'FIVE' ? 5 : 0,
        author: {
          name: review.reviewer?.displayName || 'Anonymous',
          profilePhoto: review.reviewer?.profilePhotoUrl || '',
          isLocalGuide: false
        },
        date: review.createTime || new Date().toISOString(),
        response: review.reviewReply ? {
          text: review.reviewReply.comment,
          date: review.reviewReply.updateTime
        } : null
      }));
    } catch (error) {
      console.error('Error fetching Google reviews:', error);
      return [];
    }
  }

  static async getReviewAnalytics(organizationId: string, businessId: string, period: string): Promise<any> {
    // Placeholder implementation
    return {
      totalReviews: 0,
      averageRating: 0,
      sentimentAnalysis: { positive: 0, neutral: 0, negative: 0 }
    };
  }

  static async analyzeReviewSentiment(organizationId: string, reviews: any[]): Promise<any> {
    // Placeholder implementation
    return {
      positive: 0,
      neutral: 0,
      negative: 0,
      overallSentiment: 'neutral'
    };
  }

  static async bulkRespondToReviews(organizationId: string, businessId: string, responses: any[]): Promise<any[]> {
    const results = [];
    for (const response of responses) {
      try {
        const success = await this.respondToReviewSimple(organizationId, businessId, response.reviewId, response.responseText);
        results.push({
          reviewId: response.reviewId,
          success,
          error: success ? null : 'Failed to respond to review'
        });
      } catch (error) {
        results.push({
          reviewId: response.reviewId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
    return results;
  }

  static async exportReviews(organizationId: string, businessId: string, options: any): Promise<string> {
    // Placeholder implementation
    return 'https://example.com/export.csv';
  }

  static async getReviewTemplates(organizationId: string): Promise<any[]> {
    // Placeholder implementation
    return [];
  }

  static async createReviewTemplate(organizationId: string, template: any): Promise<any> {
    // Placeholder implementation
    return template;
  }
}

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
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(15000) // 15 second timeout
      });

      console.log('Google Business API response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Google Business API error response:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        
        // Handle 429 with Retry-After header
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          if (retryAfter) {
            const retrySeconds = parseInt(retryAfter, 10);
            console.log(`⏰ Google Business API rate limited. Retrying after ${retrySeconds} seconds...`);
            
            // Wait for the specified time
            await new Promise(resolve => setTimeout(resolve, retrySeconds * 1000));
            
            // Retry once
            console.log('🔄 Retrying Google Business API call...');
            const retryResponse = await fetch(apiUrl, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'en-US,en;q=0.9',
              },
              signal: AbortSignal.timeout(15000)
            });
            
            if (retryResponse.ok) {
              console.log('✅ Retry successful for Google Business API');
              const retryData = await retryResponse.json() as GoogleAccountsResponse;
              return retryData.accounts || [];
            }
          }
        }
        
        // Provide more specific error messages based on status code
        let errorMessage = `Google Business API error: ${response.status}`;
        let errorCode = 'GBP_API_ERROR';
        
        if (response.status === 401) {
          errorMessage = 'Google Business Profile authorization expired. Please reconnect your account.';
          errorCode = 'GBP_UNAUTHORIZED';
        } else if (response.status === 403) {
          errorMessage = 'Insufficient permissions for Google Business Profile API.';
          errorCode = 'GBP_FORBIDDEN';
        } else if (response.status === 400) {
          errorMessage = 'Invalid request to Google Business Profile API.';
          errorCode = 'GBP_BAD_REQUEST';
        } else if (response.status === 429) {
          errorMessage = 'Google Business Profile API rate limit exceeded. Please try again later.';
          errorCode = 'GBP_RATE_LIMITED';
        } else if (response.status >= 500) {
          errorMessage = 'Google Business Profile service is temporarily unavailable.';
          errorCode = 'GBP_SERVICE_UNAVAILABLE';
        }
        
        const error = new Error(errorMessage);
        (error as any).code = errorCode;
        (error as any).status = response.status;
        throw error;
      }

      const data = await response.json() as GoogleAccountsResponse;
      console.log('Google Business API response data:', { accountCount: data.accounts?.length || 0 });
      
      return data.accounts || [];
    } catch (error) {
      console.error('Error in getAccounts:', error);
      throw error;
    }
  }

  /**
   * Get business locations for an account
   */
  static async getLocations(organizationId: string, accountId: string): Promise<GoogleBusinessLocation[]> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(`${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations`, {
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
   * Get reviews for a location
   */
  static async getReviews(organizationId: string, accountId: string, locationId: string): Promise<GoogleReview[]> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews`,
      {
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
   * Respond to a review
   */
  static async respondToReview(
    organizationId: string, 
    accountId: string, 
    locationId: string, 
    reviewId: string, 
    comment: string
  ): Promise<void> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/reviews/${reviewId}/replies`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          comment: comment,
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to respond to review: ${error}`);
    }
  }

  /**
   * Get review statistics
   */
  static async getReviewStats(organizationId: string, accountId: string, locationId: string): Promise<{
    totalReviews: number;
    averageRating: number;
    ratingDistribution: { [key: string]: number };
    recentReviews: GoogleReview[];
  }> {
    const reviews = await this.getReviews(organizationId, accountId, locationId);
    
    const totalReviews = reviews.length;
    const ratingMap = { 'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5 };
    
    const ratings = reviews.map(review => ratingMap[review.starRating]);
    const averageRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    
    const ratingDistribution = reviews.reduce((acc, review) => {
      const rating = ratingMap[review.starRating];
      acc[rating] = (acc[rating] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });

    // Get recent reviews (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentReviews = reviews.filter(review => 
      new Date(review.createTime) >= thirtyDaysAgo
    );

    return {
      totalReviews,
      averageRating: Math.round(averageRating * 10) / 10, // Round to 1 decimal
      ratingDistribution,
      recentReviews,
    };
  }

  /**
   * Check if organization has Google Business connected
   */
  static async isConnected(organizationId: string): Promise<boolean> {
    const result = await pool.query(`
      SELECT id FROM app.google_business_accounts 
      WHERE organization_id = $1
    `, [organizationId]);

    return result.rows.length > 0;
  }

  /**
   * Get business performance metrics
   */
  static async getPerformanceMetrics(organizationId: string, accountId: string, locationId: string, dateRange: string = 'week'): Promise<any> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpPerformanceApi}/accounts/${accountId}/locations/${locationId}/reportInsights`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch performance metrics: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get business verification status
   */
  static async getVerificationStatus(organizationId: string, accountId: string, locationId: string): Promise<any> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpVerificationsApi}/accounts/${accountId}/locations/${locationId}/verifications`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch verification status: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Update business information
   */
  static async updateBusinessInfo(
    organizationId: string, 
    accountId: string, 
    locationId: string, 
    updates: any
  ): Promise<void> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to update business info: ${response.statusText}`);
    }
  }

  /**
   * Get business insights and analytics
   */
  static async getBusinessInsights(
    organizationId: string, 
    accountId: string, 
    locationId: string, 
    dateRange: string = 'week'
  ): Promise<any> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpPerformanceApi}/accounts/${accountId}/locations/${locationId}/reportInsights?dateRange=${dateRange}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch business insights: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get location details with Maps integration
   */
  static async getLocationDetails(organizationId: string, accountId: string, locationId: string): Promise<any> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch location details: ${response.statusText}`);
    }

    const locationData = await response.json() as any;
    
    // If we have Google Maps API key, enhance with Maps data
    if (runtimeEnv.googleMapsApiKey && locationData.address) {
      try {
        const mapsResponse = await fetch(
          `https://maps.googleapis.com/maps/api/place/details/json?place_id=${locationData.googlePlaceId}&fields=geometry,photos,reviews&key=${runtimeEnv.googleMapsApiKey}`
        );
        
        if (mapsResponse.ok) {
          const mapsData = await mapsResponse.json() as any;
          locationData.mapsData = mapsData.result;
        }
      } catch (error) {
        console.warn('Failed to fetch Maps data:', error);
      }
    }

    return locationData;
  }


  /**
   * Set up Pub/Sub webhook for real-time updates
   */
  static async setupWebhook(organizationId: string, accountId: string, locationId: string): Promise<void> {
    const accessToken = await this.getValidAccessToken(organizationId);
    
    const webhookConfig = {
      topic: runtimeEnv.pubsubReviewsTopic,
      serviceAccount: runtimeEnv.pubsubPushServiceAccount,
      webhookUrl: `${runtimeEnv.webhookPublicUrl}/${organizationId}`,
    };

    const response = await fetch(
      `${runtimeEnv.gbpBusinessInfoApi}/accounts/${accountId}/locations/${locationId}/notificationSettings`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(webhookConfig),
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to setup webhook: ${response.statusText}`);
    }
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
}

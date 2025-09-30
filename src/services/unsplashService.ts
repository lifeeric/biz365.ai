/**
 * Unsplash Service
 * Handles integration with Unsplash API for photo search and retrieval
 */

interface UnsplashPhoto {
  id: string;
  created_at: string;
  updated_at: string;
  width: number;
  height: number;
  color: string;
  likes: number;
  user: {
    id: string;
    username: string;
    name: string;
    first_name: string;
    last_name: string;
    twitter_username?: string;
    portfolio_url?: string;
    bio?: string;
    location?: string;
    profile_image: {
      small: string;
      medium: string;
      large: string;
    };
  };
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  links: {
    self: string;
    html: string;
    download: string;
    download_location: string;
  };
  location?: {
    name: string;
    city?: string;
    country?: string;
    position?: {
      latitude: number;
      longitude: number;
    };
  };
  exif?: {
    make?: string;
    model?: string;
    exposure_time?: string;
    aperture?: string;
    focal_length?: string;
    iso?: number;
  };
  views: number;
  downloads: number;
}

interface UnsplashSearchResponse {
  total: number;
  total_pages: number;
  results: UnsplashPhoto[];
}

interface UnsplashPhotoResponse {
  id: string;
  created_at: string;
  updated_at: string;
  width: number;
  height: number;
  color: string;
  likes: number;
  user: any;
  urls: any;
  links: any;
  location?: any;
  exif?: any;
  views: number;
  downloads: number;
}

class UnsplashService {
  private apiKey: string;
  private baseUrl = 'https://api.unsplash.com';

  constructor() {
    this.apiKey = process.env.UNSPLASH_ACCESS_KEY || '';
    if (!this.apiKey) {
      console.warn('Unsplash API key not configured. Photo search will be disabled.');
    }
  }

  /**
   * Search for photos on Unsplash
   */
  async searchPhotos(query: string, page: number = 1, perPage: number = 20): Promise<UnsplashSearchResponse> {
    if (!this.apiKey) {
      throw new Error('Unsplash API key not configured');
    }

    try {
      const url = `${this.baseUrl}/search/photos?query=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}&orientation=landscape`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash API error:', errorText);
        throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as any;
      return {
        total: data.total,
        total_pages: data.total_pages,
        results: data.results.map((photo: any) => this.mapPhoto(photo))
      };
    } catch (error) {
      console.error('Error searching Unsplash photos:', error);
      throw new Error('Failed to search photos');
    }
  }

  /**
   * Get a specific photo by ID
   */
  async getPhoto(photoId: string): Promise<UnsplashPhoto> {
    if (!this.apiKey) {
      throw new Error('Unsplash API key not configured');
    }

    try {
      const url = `${this.baseUrl}/photos/${photoId}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash API error:', errorText);
        throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as any;
      return this.mapPhoto(data);
    } catch (error) {
      console.error('Error getting Unsplash photo:', error);
      throw new Error('Failed to get photo');
    }
  }

  /**
   * Get random photos
   */
  async getRandomPhotos(count: number = 10, query?: string): Promise<UnsplashPhoto[]> {
    if (!this.apiKey) {
      throw new Error('Unsplash API key not configured');
    }

    try {
      let url = `${this.baseUrl}/photos/random?count=${count}&orientation=landscape`;
      if (query) {
        url += `&query=${encodeURIComponent(query)}`;
      }
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash API error:', errorText);
        throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as any;
      // Handle both single photo and array of photos
      const photos = Array.isArray(data) ? data : [data];
      return photos.map((photo: any) => this.mapPhoto(photo));
    } catch (error) {
      console.error('Error getting random Unsplash photos:', error);
      throw new Error('Failed to get random photos');
    }
  }

  /**
   * Get curated photos
   */
  async getCuratedPhotos(page: number = 1, perPage: number = 20): Promise<UnsplashSearchResponse> {
    if (!this.apiKey) {
      throw new Error('Unsplash API key not configured');
    }

    try {
      const url = `${this.baseUrl}/photos/curated?page=${page}&per_page=${perPage}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash API error:', errorText);
        throw new Error(`Unsplash API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as any;
      return {
        total: data.length,
        total_pages: Math.ceil(data.length / perPage),
        results: data.map((photo: any) => this.mapPhoto(photo))
      };
    } catch (error) {
      console.error('Error getting curated Unsplash photos:', error);
      throw new Error('Failed to get curated photos');
    }
  }

  /**
   * Track photo download for Unsplash API compliance
   */
  async trackDownload(downloadLocation: string): Promise<void> {
    if (!this.apiKey) {
      return; // Skip tracking if no API key
    }

    try {
      await fetch(downloadLocation, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });
    } catch (error) {
      console.error('Error tracking download:', error);
      // Don't throw error for download tracking failures
    }
  }

  /**
   * Map Unsplash API response to our interface
   */
  private mapPhoto(photo: any): UnsplashPhoto {
    return {
      id: photo.id,
      created_at: photo.created_at,
      updated_at: photo.updated_at,
      width: photo.width,
      height: photo.height,
      color: photo.color,
      likes: photo.likes,
      user: {
        id: photo.user.id,
        username: photo.user.username,
        name: photo.user.name,
        first_name: photo.user.first_name,
        last_name: photo.user.last_name,
        twitter_username: photo.user.twitter_username,
        portfolio_url: photo.user.portfolio_url,
        bio: photo.user.bio,
        location: photo.user.location,
        profile_image: photo.user.profile_image
      },
      urls: photo.urls,
      links: photo.links,
      location: photo.location,
      exif: photo.exif,
      views: photo.views,
      downloads: photo.downloads
    };
  }

  /**
   * Get suggested images based on campaign title
   * Automatically extracts keywords from title and searches for relevant images
   */
  async getSuggestedImages(campaignTitle: string, count: number = 12): Promise<UnsplashPhoto[]> {
    if (!this.apiKey) {
      throw new Error('Unsplash API key not configured');
    }

    try {
      // Extract keywords from campaign title
      const keywords = this.extractKeywords(campaignTitle);
      
      // Try to get images for each keyword
      let allPhotos: UnsplashPhoto[] = [];
      
      for (const keyword of keywords) {
        try {
          const result = await this.searchPhotos(keyword, 1, Math.ceil(count / keywords.length));
          allPhotos = allPhotos.concat(result.results);
          
          // If we have enough photos, break
          if (allPhotos.length >= count) {
            break;
          }
        } catch (error) {
          console.warn(`Failed to search for keyword: ${keyword}`, error);
          continue;
        }
      }
      
      // If no photos found with keywords, try the full title
      if (allPhotos.length === 0) {
        const result = await this.searchPhotos(campaignTitle, 1, count);
        allPhotos = result.results;
      }
      
      // Remove duplicates and limit to requested count
      const uniquePhotos = this.removeDuplicates(allPhotos);
      return uniquePhotos.slice(0, count);
    } catch (error) {
      console.error('Error getting suggested images:', error);
      throw new Error('Failed to get suggested images');
    }
  }

  /**
   * Extract meaningful keywords from campaign title
   */
  private extractKeywords(title: string): string[] {
    // Remove common words (stop words)
    const stopWords = ['a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'get', 'have', 'has', 'had'];
    
    // Clean and split title
    const words = title
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove special characters
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.includes(word));
    
    // Get unique words
    const uniqueWords = [...new Set(words)];
    
    // Prioritize certain keywords
    const priorityKeywords = ['sale', 'discount', 'offer', 'deal', 'special', 'new', 'free', 'buy', 'save', 'limited', 'exclusive', 'food', 'drink', 'coffee', 'tea', 'restaurant', 'shopping', 'fashion', 'beauty', 'health', 'fitness', 'travel', 'holiday', 'weekend', 'summer', 'winter', 'spring', 'fall'];
    
    const priority = uniqueWords.filter(word => priorityKeywords.includes(word));
    const regular = uniqueWords.filter(word => !priorityKeywords.includes(word));
    
    // Return priority keywords first, then regular ones
    return [...priority, ...regular].slice(0, 5); // Limit to 5 keywords max
  }

  /**
   * Remove duplicate photos by ID
   */
  private removeDuplicates(photos: UnsplashPhoto[]): UnsplashPhoto[] {
    const seen = new Set<string>();
    return photos.filter(photo => {
      if (seen.has(photo.id)) {
        return false;
      }
      seen.add(photo.id);
      return true;
    });
  }

  /**
   * Check if Unsplash API is configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Get API status
   */
  async getApiStatus(): Promise<{ configured: boolean; working: boolean; error?: string }> {
    if (!this.apiKey) {
      return { configured: false, working: false, error: 'API key not configured' };
    }

    try {
      // Test API with a simple request
      const response = await fetch(`${this.baseUrl}/photos/random?count=1`, {
        headers: {
          'Authorization': `Client-ID ${this.apiKey}`,
          'Accept-Version': 'v1'
        }
      });

      return {
        configured: true,
        working: response.ok,
        error: response.ok ? undefined : `API returned ${response.status}`
      };
    } catch (error) {
      return {
        configured: true,
        working: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export default new UnsplashService();

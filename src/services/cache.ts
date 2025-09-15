import { smartRedisService } from './smart-redis';

export class CacheService {
  private static instance: CacheService;
  private redis = smartRedisService;

  static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  // Cache user data
  async cacheUser(userId: string, userData: any, ttl: number = 300): Promise<void> {
    try {
      const key = `user:${userId}`;
      await this.redis.setCache(key, userData, ttl);
    } catch (error) {
      console.error('Cache user error:', error);
    }
  }

  async getCachedUser(userId: string): Promise<any | null> {
    try {
      const key = `user:${userId}`;
      return await this.redis.getCache(key);
    } catch (error) {
      console.error('Get cached user error:', error);
      return null;
    }
  }

  // Cache NFC tags
  async cacheNfcTags(orgId: string, tags: any[], ttl: number = 600): Promise<void> {
    try {
      const key = `nfc_tags:${orgId}`;
      await this.redis.setCache(key, tags, ttl);
    } catch (error) {
      console.error('Cache NFC tags error:', error);
    }
  }

  async getCachedNfcTags(orgId: string): Promise<any[] | null> {
    try {
      const key = `nfc_tags:${orgId}`;
      return await this.redis.getCache(key);
    } catch (error) {
      console.error('Get cached NFC tags error:', error);
      return null;
    }
  }

  // Cache NFC tag by UID
  async cacheNfcTagByUid(uid: string, tagData: any, ttl: number = 1800): Promise<void> {
    try {
      const key = `nfc_tag:${uid}`;
      await this.redis.setCache(key, tagData, ttl);
    } catch (error) {
      console.error('Cache NFC tag error:', error);
    }
  }

  async getCachedNfcTagByUid(uid: string): Promise<any | null> {
    try {
      const key = `nfc_tag:${uid}`;
      return await this.redis.getCache(key);
    } catch (error) {
      console.error('Get cached NFC tag error:', error);
      return null;
    }
  }

  // Cache analytics data
  async cacheAnalytics(orgId: string, analyticsData: any, ttl: number = 300): Promise<void> {
    try {
      const key = `analytics:${orgId}`;
      await this.redis.setCache(key, analyticsData, ttl);
    } catch (error) {
      console.error('Cache analytics error:', error);
    }
  }

  async getCachedAnalytics(orgId: string): Promise<any | null> {
    try {
      const key = `analytics:${orgId}`;
      return await this.redis.getCache(key);
    } catch (error) {
      console.error('Get cached analytics error:', error);
      return null;
    }
  }

  // Invalidate cache
  async invalidateUser(userId: string): Promise<void> {
    try {
      const key = `user:${userId}`;
      await this.redis.deleteCache(key);
    } catch (error) {
      console.error('Invalidate user cache error:', error);
    }
  }

  async invalidateNfcTags(orgId: string): Promise<void> {
    try {
      const key = `nfc_tags:${orgId}`;
      await this.redis.deleteCache(key);
    } catch (error) {
      console.error('Invalidate NFC tags cache error:', error);
    }
  }

  async invalidateNfcTag(uid: string): Promise<void> {
    try {
      const key = `nfc_tag:${uid}`;
      await this.redis.deleteCache(key);
    } catch (error) {
      console.error('Invalidate NFC tag cache error:', error);
    }
  }

  // Clear all cache
  async clearAll(): Promise<void> {
    try {
      await this.redis.clearCache();
    } catch (error) {
      console.error('Clear all cache error:', error);
    }
  }
}

export const cacheService = CacheService.getInstance();

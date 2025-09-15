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
      await this.redis.setex(key, ttl, JSON.stringify(userData));
    } catch (error) {
      console.error('Cache user error:', error);
    }
  }

  async getCachedUser(userId: string): Promise<any | null> {
    try {
      const key = `user:${userId}`;
      const cached = await this.redis.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Get cached user error:', error);
      return null;
    }
  }

  // Cache NFC tags
  async cacheNfcTags(orgId: string, tags: any[], ttl: number = 600): Promise<void> {
    try {
      const key = `nfc_tags:${orgId}`;
      await this.redis.setex(key, ttl, JSON.stringify(tags));
    } catch (error) {
      console.error('Cache NFC tags error:', error);
    }
  }

  async getCachedNfcTags(orgId: string): Promise<any[] | null> {
    try {
      const key = `nfc_tags:${orgId}`;
      const cached = await this.redis.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Get cached NFC tags error:', error);
      return null;
    }
  }

  // Cache NFC tag by UID
  async cacheNfcTagByUid(uid: string, tagData: any, ttl: number = 1800): Promise<void> {
    try {
      const key = `nfc_tag:${uid}`;
      await this.redis.setex(key, ttl, JSON.stringify(tagData));
    } catch (error) {
      console.error('Cache NFC tag error:', error);
    }
  }

  async getCachedNfcTagByUid(uid: string): Promise<any | null> {
    try {
      const key = `nfc_tag:${uid}`;
      const cached = await this.redis.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Get cached NFC tag error:', error);
      return null;
    }
  }

  // Cache analytics data
  async cacheAnalytics(orgId: string, analyticsData: any, ttl: number = 300): Promise<void> {
    try {
      const key = `analytics:${orgId}`;
      await this.redis.setex(key, ttl, JSON.stringify(analyticsData));
    } catch (error) {
      console.error('Cache analytics error:', error);
    }
  }

  async getCachedAnalytics(orgId: string): Promise<any | null> {
    try {
      const key = `analytics:${orgId}`;
      const cached = await this.redis.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Get cached analytics error:', error);
      return null;
    }
  }

  // Invalidate cache
  async invalidateUser(userId: string): Promise<void> {
    try {
      const key = `user:${userId}`;
      await this.redis.del(key);
    } catch (error) {
      console.error('Invalidate user cache error:', error);
    }
  }

  async invalidateNfcTags(orgId: string): Promise<void> {
    try {
      const key = `nfc_tags:${orgId}`;
      await this.redis.del(key);
    } catch (error) {
      console.error('Invalidate NFC tags cache error:', error);
    }
  }

  async invalidateNfcTag(uid: string): Promise<void> {
    try {
      const key = `nfc_tag:${uid}`;
      await this.redis.del(key);
    } catch (error) {
      console.error('Invalidate NFC tag cache error:', error);
    }
  }

  // Clear all cache
  async clearAll(): Promise<void> {
    try {
      await this.redis.flushall();
    } catch (error) {
      console.error('Clear all cache error:', error);
    }
  }
}

export const cacheService = CacheService.getInstance();

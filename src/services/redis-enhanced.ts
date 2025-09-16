/**
 * Enhanced Redis Service for High-Performance Caching
 * Optimized for Biz365 platform with advanced caching strategies
 */

import { createClient, RedisClientType } from 'redis';
import { env } from '../config/env';
import { fallbackRedisService } from './redis-fallback';

class EnhancedRedisService {
  private client: RedisClientType;
  private isConnected: boolean = false;
  private connectionPool: RedisClientType[] = [];
  private maxPoolSize: number = 10;
  private currentPoolIndex: number = 0;

  constructor() {
    this.client = createClient({
      url: env.redisUrl || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: (retries: number) => {
          if (retries > 10) {
            console.error('Redis connection failed after 10 retries');
            return new Error('Redis connection failed');
          }
          return Math.min(retries * 100, 3000);
        },
        connectTimeout: 5000,
        lazyConnect: true
      },
      // Performance optimizations
      commandsQueueMaxLength: 1000,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3
    });

    this.setupEventHandlers();
    this.initializeConnectionPool();
  }

  private setupEventHandlers(): void {
    this.client.on('error', (err: Error) => {
      console.error('Redis Client Error:', err);
      this.isConnected = false;
    });

    this.client.on('connect', () => {
      console.log('✅ Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('❌ Redis Client Disconnected');
      this.isConnected = false;
    });

    this.client.on('ready', () => {
      console.log('🚀 Redis Client Ready');
      this.isConnected = true;
    });
  }

  private async initializeConnectionPool(): Promise<void> {
    try {
      // Create connection pool for better performance
      for (let i = 0; i < this.maxPoolSize; i++) {
        const poolClient = createClient({
          url: env.redisUrl || 'redis://localhost:6379',
          socket: {
            reconnectStrategy: (retries: number) => Math.min(retries * 100, 3000),
            connectTimeout: 5000,
            lazyConnect: true
          }
        });
        
        poolClient.on('error', (err) => console.error(`Redis Pool Client ${i} Error:`, err));
        this.connectionPool.push(poolClient);
      }
    } catch (error) {
      console.warn('Failed to initialize Redis connection pool:', error);
    }
  }

  private getPoolClient(): RedisClientType {
    const client = this.connectionPool[this.currentPoolIndex];
    this.currentPoolIndex = (this.currentPoolIndex + 1) % this.maxPoolSize;
    return client;
  }

  /**
   * Connect to Redis with enhanced configuration
   */
  async connect(): Promise<void> {
    if (!this.isConnected) {
      try {
        await this.client.connect();
        
        // Connect pool clients
        for (const poolClient of this.connectionPool) {
          if (!poolClient.isOpen) {
            await poolClient.connect();
          }
        }
        
        console.log('🚀 Enhanced Redis service connected with connection pool');
      } catch (error) {
        console.warn('Redis connection failed, using fallback service:', error);
        return fallbackRedisService.connect();
      }
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
      
      // Disconnect pool clients
      for (const poolClient of this.connectionPool) {
        if (poolClient.isOpen) {
          await poolClient.disconnect();
        }
      }
    }
  }

  /**
   * Check if Redis is connected
   */
  isRedisConnected(): boolean {
    return this.isConnected;
  }

  // ===== ENHANCED CACHING STRATEGIES =====

  /**
   * Smart cache with automatic TTL based on data type
   */
  async setSmartCache(key: string, value: any, dataType: 'user' | 'nfc' | 'analytics' | 'otp' | 'session' = 'user'): Promise<void> {
    try {
      const ttlMap = {
        user: 300,      // 5 minutes
        nfc: 3600,      // 1 hour
        analytics: 1800, // 30 minutes
        otp: 600,       // 10 minutes
        session: 3600   // 1 hour
      };

      const ttl = ttlMap[dataType];
      const cacheKey = `smart:${dataType}:${key}`;
      
      await this.client.setEx(cacheKey, ttl, JSON.stringify({
        data: value,
        type: dataType,
        cachedAt: Date.now(),
        ttl
      }));
    } catch (error) {
      console.error('Error setting smart cache:', error);
    }
  }

  /**
   * Get smart cache with type validation
   */
  async getSmartCache(key: string, dataType: 'user' | 'nfc' | 'analytics' | 'otp' | 'session' = 'user'): Promise<any | null> {
    try {
      const cacheKey = `smart:${dataType}:${key}`;
      const cached = await this.client.get(cacheKey);
      
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.type === dataType) {
          return parsed.data;
        }
      }
      return null;
    } catch (error) {
      console.error('Error getting smart cache:', error);
      return null;
    }
  }

  /**
   * Batch cache operations for better performance
   */
  async setBatchCache(operations: Array<{ key: string; value: any; ttl: number }>): Promise<void> {
    try {
      const pipeline = this.client.multi();
      
      operations.forEach(op => {
        pipeline.setEx(`cache:${op.key}`, op.ttl, JSON.stringify(op.value));
      });
      
      await pipeline.exec();
    } catch (error) {
      console.error('Error in batch cache set:', error);
    }
  }

  /**
   * Batch get operations
   */
  async getBatchCache(keys: string[]): Promise<Record<string, any>> {
    try {
      const pipeline = this.client.multi();
      const cacheKeys = keys.map(key => `cache:${key}`);
      
      cacheKeys.forEach(key => {
        pipeline.get(key);
      });
      
      const results = await pipeline.exec();
      const response: Record<string, any> = {};
      
      results?.forEach((result, index) => {
        if (result && result[1]) {
          try {
            response[keys[index]] = JSON.parse(result[1] as string);
          } catch {
            response[keys[index]] = result[1];
          }
        }
      });
      
      return response;
    } catch (error) {
      console.error('Error in batch cache get:', error);
      return {};
    }
  }

  // ===== NFC-SPECIFIC CACHING =====

  /**
   * Cache NFC tag data for ultra-fast redirects
   */
  async cacheNFCTag(uid: string, tagData: any): Promise<void> {
    try {
      await this.client.setEx(`nfc:${uid}`, 3600, JSON.stringify({
        ...tagData,
        cachedAt: Date.now()
      }));
    } catch (error) {
      console.error('Error caching NFC tag:', error);
    }
  }

  /**
   * Get cached NFC tag data
   */
  async getCachedNFCTag(uid: string): Promise<any | null> {
    try {
      const cached = await this.client.get(`nfc:${uid}`);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Error getting cached NFC tag:', error);
      return null;
    }
  }

  /**
   * Cache user profile for fast authentication
   */
  async cacheUserProfile(userId: string, profile: any): Promise<void> {
    try {
      await this.client.setEx(`user:${userId}`, 300, JSON.stringify({
        ...profile,
        cachedAt: Date.now()
      }));
    } catch (error) {
      console.error('Error caching user profile:', error);
    }
  }

  /**
   * Get cached user profile
   */
  async getCachedUserProfile(userId: string): Promise<any | null> {
    try {
      const cached = await this.client.get(`user:${userId}`);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Error getting cached user profile:', error);
      return null;
    }
  }

  // ===== ANALYTICS CACHING =====

  /**
   * Cache analytics data with smart invalidation
   */
  async cacheAnalytics(orgId: string, dataType: string, data: any, ttl: number = 1800): Promise<void> {
    try {
      const key = `analytics:${orgId}:${dataType}`;
      await this.client.setEx(key, ttl, JSON.stringify({
        data,
        generatedAt: Date.now(),
        ttl
      }));
    } catch (error) {
      console.error('Error caching analytics:', error);
    }
  }

  /**
   * Get cached analytics data
   */
  async getCachedAnalytics(orgId: string, dataType: string): Promise<any | null> {
    try {
      const key = `analytics:${orgId}:${dataType}`;
      const cached = await this.client.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Error getting cached analytics:', error);
      return null;
    }
  }

  // ===== PERFORMANCE MONITORING =====

  /**
   * Track cache hit/miss ratios
   */
  async trackCacheStats(operation: 'hit' | 'miss', cacheType: string): Promise<void> {
    try {
      const key = `stats:cache:${cacheType}:${operation}`;
      await this.client.incr(key);
      await this.client.expire(key, 86400); // 24 hours
    } catch (error) {
      console.error('Error tracking cache stats:', error);
    }
  }

  /**
   * Get cache performance statistics
   */
  async getCacheStats(): Promise<Record<string, any>> {
    try {
      const keys = await this.client.keys('stats:cache:*');
      const stats: Record<string, any> = {};
      
      for (const key of keys) {
        const value = await this.client.get(key);
        const parts = key.split(':');
        const cacheType = parts[2];
        const operation = parts[3];
        
        if (!stats[cacheType]) {
          stats[cacheType] = { hits: 0, misses: 0 };
        }
        
        stats[cacheType][operation + 's'] = parseInt(value || '0');
      }
      
      // Calculate hit ratios
      Object.keys(stats).forEach(type => {
        const { hits, misses } = stats[type];
        const total = hits + misses;
        stats[type].hitRatio = total > 0 ? (hits / total * 100).toFixed(2) + '%' : '0%';
      });
      
      return stats;
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return {};
    }
  }

  // ===== EXISTING METHODS (ENHANCED) =====

  /**
   * Enhanced session management with automatic cleanup
   */
  async setSession(sessionId: string, userData: any, ttlSeconds: number = 3600): Promise<void> {
    try {
      await this.client.setEx(`session:${sessionId}`, ttlSeconds, JSON.stringify({
        ...userData,
        createdAt: Date.now(),
        ttl: ttlSeconds
      }));
      
      // Track session creation
      await this.trackCacheStats('hit', 'session');
    } catch (error) {
      console.error('Error setting session:', error);
      throw error;
    }
  }

  /**
   * Enhanced rate limiting with sliding window
   */
  async checkRateLimit(ip: string, limit: number, windowMs: number): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    try {
      const key = `rate_limit:${ip}`;
      const current = await this.client.incr(key);
      
      if (current === 1) {
        await this.client.expire(key, Math.ceil(windowMs / 1000));
      }

      const ttl = await this.client.ttl(key);
      const resetTime = Date.now() + (ttl * 1000);

      return {
        allowed: current <= limit,
        remaining: Math.max(0, limit - current),
        resetTime
      };
    } catch (error) {
      console.error('Error checking rate limit:', error);
      return { allowed: true, remaining: limit, resetTime: Date.now() + windowMs };
    }
  }

  /**
   * Enhanced health check with performance metrics
   */
  async healthCheck(): Promise<{ 
    status: string; 
    latency: number; 
    memory: any; 
    stats: any 
  }> {
    const start = Date.now();
    try {
      await this.client.ping();
      const latency = Date.now() - start;
      
      // Get Redis memory info
      const memory = await this.client.memoryUsage();
      
      // Get cache statistics
      const stats = await this.getCacheStats();
      
      return { 
        status: 'healthy', 
        latency,
        memory,
        stats
      };
    } catch (error) {
      return { 
        status: 'unhealthy', 
        latency: Date.now() - start,
        memory: null,
        stats: {}
      };
    }
  }

  // ===== CACHE INVALIDATION =====

  /**
   * Smart cache invalidation by pattern
   */
  async invalidateCachePattern(pattern: string): Promise<number> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        return await this.client.del(keys);
      }
      return 0;
    } catch (error) {
      console.error('Error invalidating cache pattern:', error);
      return 0;
    }
  }

  /**
   * Invalidate user-related caches
   */
  async invalidateUserCaches(userId: string): Promise<void> {
    try {
      await this.invalidateCachePattern(`user:${userId}*`);
      await this.invalidateCachePattern(`session:*${userId}*`);
    } catch (error) {
      console.error('Error invalidating user caches:', error);
    }
  }

  /**
   * Invalidate organization-related caches
   */
  async invalidateOrgCaches(orgId: string): Promise<void> {
    try {
      await this.invalidateCachePattern(`analytics:${orgId}:*`);
      await this.invalidateCachePattern(`nfc:*${orgId}*`);
    } catch (error) {
      console.error('Error invalidating org caches:', error);
    }
  }
}

// Create singleton instance
export const enhancedRedisService = new EnhancedRedisService();
export default enhancedRedisService;

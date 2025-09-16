/**
 * Caching Middleware for Enhanced Performance
 * Integrates with enhanced Redis service for smart caching
 */

import { Request, Response, NextFunction } from 'express';
import { enhancedRedisService } from '../services/redis-enhanced';

interface CacheOptions {
  ttl?: number;
  keyGenerator?: (req: Request) => string;
  skipCache?: (req: Request) => boolean;
  dataType?: 'user' | 'nfc' | 'analytics' | 'otp' | 'session';
}

/**
 * Smart caching middleware
 */
export function smartCache(options: CacheOptions = {}) {
  const {
    ttl = 300,
    keyGenerator = (req) => `${req.method}:${req.originalUrl}`,
    skipCache = () => false,
    dataType = 'user'
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    // Skip caching for certain requests
    if (skipCache(req) || req.method !== 'GET') {
      return next();
    }

    try {
      const cacheKey = keyGenerator(req);
      
      // Try to get from cache
      const cached = await enhancedRedisService.getSmartCache(cacheKey, dataType);
      
      if (cached) {
        // Track cache hit
        await enhancedRedisService.trackCacheStats('hit', dataType);
        
        return res.json({
          ...cached,
          cached: true,
          cacheTimestamp: cached.cachedAt
        });
      }

      // Track cache miss
      await enhancedRedisService.trackCacheStats('miss', dataType);

      // Store original res.json
      const originalJson = res.json.bind(res);
      
      // Override res.json to cache the response
      res.json = function(data: any) {
        // Cache the response
        enhancedRedisService.setSmartCache(cacheKey, data, dataType);
        
        // Call original res.json
        return originalJson(data);
      };

      next();
    } catch (error) {
      console.error('Cache middleware error:', error);
      next();
    }
  };
}

/**
 * NFC-specific caching middleware
 */
export function nfcCache() {
  return smartCache({
    ttl: 3600, // 1 hour
    dataType: 'nfc',
    keyGenerator: (req) => `nfc:${req.params.uid || req.params.bizcode}`,
    skipCache: (req) => req.query.nocache === 'true'
  });
}

/**
 * User profile caching middleware
 */
export function userCache() {
  return smartCache({
    ttl: 300, // 5 minutes
    dataType: 'user',
    keyGenerator: (req) => `user:${req.params.userId || (req.user as any)?.id}`,
    skipCache: (req) => req.query.refresh === 'true'
  });
}

/**
 * Analytics caching middleware
 */
export function analyticsCache() {
  return smartCache({
    ttl: 1800, // 30 minutes
    dataType: 'analytics',
    keyGenerator: (req) => `analytics:${req.params.orgId || 'default'}:${req.originalUrl}`,
    skipCache: (req) => req.query.realtime === 'true'
  });
}

/**
 * Cache invalidation middleware
 */
export function invalidateCache(pattern: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Invalidate cache after successful operations
      const originalJson = res.json.bind(res);
      
      res.json = function(data: any) {
        // Only invalidate on successful responses
        if (res.statusCode >= 200 && res.statusCode < 300) {
          enhancedRedisService.invalidateCachePattern(pattern);
        }
        
        return originalJson(data);
      };

      next();
    } catch (error) {
      console.error('Cache invalidation error:', error);
      next();
    }
  };
}

/**
 * Cache statistics endpoint
 */
export async function getCacheStats(req: Request, res: Response) {
  try {
    const stats = await enhancedRedisService.getCacheStats();
    const health = await enhancedRedisService.healthCheck();
    
    res.json({
      success: true,
      cache: stats,
      health: {
        status: health.status,
        latency: health.latency,
        memory: health.memory
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get cache statistics'
    });
  }
}

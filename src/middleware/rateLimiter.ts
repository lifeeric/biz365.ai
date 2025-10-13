/**
 * Rate Limiting Middleware
 * Implements Redis-based rate limiting with different limits for different endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { isRedisReady, getRedis } from '../lib/redis';

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

interface RateLimitOptions {
  [key: string]: RateLimitConfig;
}

// Rate limit configurations for different endpoints
const rateLimitConfigs: RateLimitOptions = {
  // Auth endpoints - rate limiting disabled for better user experience
  '/auth/request-otp': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 1000, // 1000 OTP requests per 15 minutes (effectively unlimited)
    message: 'Too many OTP requests. Please try again later.'
  },
  '/auth/verify-otp': {
    windowMs: 5 * 60 * 1000, // 5 minutes
    maxRequests: 1000, // 1000 verification attempts per 5 minutes (effectively unlimited)
    message: 'Too many verification attempts. Please try again later.'
  },
  '/auth/login': {
    windowMs: 5 * 60 * 1000, // 5 minutes
    maxRequests: 50, // 50 login attempts per 5 minutes
    message: 'Too many login attempts. Please try again later.'
  },
  '/auth/register': {
    windowMs: 5 * 60 * 1000, // 5 minutes
    maxRequests: 50, // 50 register attempts per 5 minutes
    message: 'Too many registration attempts. Please try again later.'
  },
  
  // General API endpoints
  '/api/nfc/tags': {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute
    message: 'Too many requests. Please slow down.'
  },
  '/api/analytics': {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 50, // 50 requests per minute
    message: 'Too many analytics requests. Please slow down.'
  },
  
  // Default rate limit
  'default': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 1000, // 1000 requests per 15 minutes
    message: 'Too many requests. Please try again later.'
  }
};

/**
 * Get client IP address
 */
function getClientIP(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string) ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    '127.0.0.1'
  );
}

/**
 * Get rate limit configuration for a path
 */
function getRateLimitConfig(path: string): RateLimitConfig {
  // Check for exact match first
  if (rateLimitConfigs[path]) {
    return rateLimitConfigs[path];
  }
  
  // Check for pattern matches
  for (const pattern in rateLimitConfigs) {
    if (pattern !== 'default' && path.startsWith(pattern)) {
      return rateLimitConfigs[pattern];
    }
  }
  
  // Return default configuration
  return rateLimitConfigs.default;
}

/**
 * Simple rate limiting check using Redis
 */
async function checkRateLimit(key: string, maxRequests: number, windowMs: number): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
  const redis = getRedis();
  if (!redis) {
    return { allowed: true, remaining: maxRequests, resetTime: Date.now() + windowMs };
  }

  try {
    const now = Date.now();
    const window = Math.floor(now / windowMs);
    const redisKey = `rate_limit:${key}:${window}`;
    
    const current = await redis.incr(redisKey);
    await redis.expire(redisKey, Math.ceil(windowMs / 1000));
    
    const remaining = Math.max(0, maxRequests - current);
    const resetTime = (window + 1) * windowMs;
    
    return {
      allowed: current <= maxRequests,
      remaining,
      resetTime
    };
  } catch (error) {
    console.error('Rate limit check error:', error);
    return { allowed: true, remaining: maxRequests, resetTime: Date.now() + windowMs };
  }
}

/**
 * Rate limiting middleware
 */
export function rateLimiter(req: Request, res: Response, next: NextFunction): void {
  // Check if rate limiting is enabled
  const enableRateLimit = process.env.ENABLE_RATE_LIMIT !== 'false';
  
  if (!enableRateLimit || !isRedisReady()) {
    return next();
  }

  try {
    const clientIP = getClientIP(req);
    const path = req.path;
    const config = getRateLimitConfig(path);
    
    checkRateLimit(clientIP, config.maxRequests, config.windowMs)
      .then(({ allowed, remaining, resetTime }) => {
        // Set rate limit headers
        res.set({
          'X-RateLimit-Limit': config.maxRequests.toString(),
          'X-RateLimit-Remaining': remaining.toString(),
          'X-RateLimit-Reset': new Date(resetTime).toISOString(),
          'X-RateLimit-Window': config.windowMs.toString()
        });
        
        if (!allowed) {
          // Rate limit exceeded
          res.status(429).json({
            error: 'Rate limit exceeded',
            message: config.message,
            retryAfter: Math.ceil((resetTime - Date.now()) / 1000)
          });
          return;
        }
        
        // Rate limit OK, continue
        next();
      })
      .catch(() => {
        // On error, allow the request
        next();
      });
  } catch (error) {
    // On any error, allow the request
    next();
  }
}

/**
 * Strict rate limiter for sensitive endpoints
 */
export function strictRateLimiter(maxRequests: number = 5, windowMs: number = 15 * 60 * 1000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const enableRateLimit = process.env.ENABLE_RATE_LIMIT !== 'false';
    
    if (!enableRateLimit || !isRedisReady()) {
      return next();
    }

    try {
      const clientIP = getClientIP(req);
      
      checkRateLimit(clientIP, maxRequests, windowMs)
        .then(({ allowed, remaining, resetTime }) => {
          res.set({
            'X-RateLimit-Limit': maxRequests.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': new Date(resetTime).toISOString()
          });
          
          if (!allowed) {
            res.status(429).json({
              error: 'Rate limit exceeded',
              message: 'Too many requests. Please try again later.',
              retryAfter: Math.ceil((resetTime - Date.now()) / 1000)
            });
            return;
          }
          
          next();
        })
        .catch(() => {
          next();
        });
    } catch (error) {
      next();
    }
  };
}

/**
 * IP-based rate limiter with custom key
 */
export function ipRateLimiter(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const enableRateLimit = process.env.ENABLE_RATE_LIMIT !== 'false';
    
    if (!enableRateLimit || !isRedisReady()) {
      return next();
    }

    try {
      const clientIP = getClientIP(req);
      const key = `${keyPrefix}:${clientIP}`;
      
      checkRateLimit(key, maxRequests, windowMs)
        .then(({ allowed, remaining, resetTime }) => {
          res.set({
            'X-RateLimit-Limit': maxRequests.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': new Date(resetTime).toISOString()
          });
          
          if (!allowed) {
            res.status(429).json({
              error: 'Rate limit exceeded',
              message: 'Too many requests. Please try again later.',
              retryAfter: Math.ceil((resetTime - Date.now()) / 1000)
            });
            return;
          }
          
          next();
        })
        .catch(() => {
          next();
        });
    } catch (error) {
      next();
    }
  };
}

/**
 * User-based rate limiter (requires authentication)
 */
export function userRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const enableRateLimit = process.env.ENABLE_RATE_LIMIT !== 'false';
    
    if (!enableRateLimit || !isRedisReady()) {
      return next();
    }

    try {
      const user = (req as any).user;
      
      if (!user || !user.id) {
        return next();
      }
      
      const key = `user:${user.id}`;
      
      checkRateLimit(key, maxRequests, windowMs)
        .then(({ allowed, remaining, resetTime }) => {
          res.set({
            'X-RateLimit-Limit': maxRequests.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': new Date(resetTime).toISOString()
          });
          
          if (!allowed) {
            res.status(429).json({
              error: 'Rate limit exceeded',
              message: 'Too many requests. Please try again later.',
              retryAfter: Math.ceil((resetTime - Date.now()) / 1000)
            });
            return;
          }
          
          next();
        })
        .catch(() => {
          next();
        });
    } catch (error) {
      next();
    }
  };
}

export default rateLimiter;

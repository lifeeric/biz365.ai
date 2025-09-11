/**
 * Redis Service for Session Management
 * Handles caching, session storage, and rate limiting
 */

import { createClient } from 'redis';
import { env } from '../config/env';
import { fallbackRedisService } from './redis-fallback';

type RedisClient = ReturnType<typeof createClient>;

class RedisService {
  private client: RedisClient;
  private isConnected: boolean = false;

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
        }
      }
    });

    this.client.on('error', (err: Error) => {
      console.error('Redis Client Error:', err);
      this.isConnected = false;
    });

    this.client.on('connect', () => {
      console.log('Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('Redis Client Disconnected');
      this.isConnected = false;
    });
  }

  /**
   * Connect to Redis
   */
  async connect(): Promise<void> {
    if (!this.isConnected) {
      try {
        await this.client.connect();
      } catch (error) {
        console.warn('Redis connection failed, using fallback service:', error);
        // Use fallback service when Redis is not available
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
    }
  }

  /**
   * Check if Redis is connected
   */
  isRedisConnected(): boolean {
    return this.isConnected;
  }

  // ===== SESSION MANAGEMENT =====

  /**
   * Store user session
   */
  async setSession(sessionId: string, userData: any, ttlSeconds: number = 3600): Promise<void> {
    try {
      await this.client.setEx(`session:${sessionId}`, ttlSeconds, JSON.stringify(userData));
    } catch (error) {
      console.error('Error setting session:', error);
      throw error;
    }
  }

  /**
   * Get user session
   */
  async getSession(sessionId: string): Promise<any | null> {
    try {
      const sessionData = await this.client.get(`session:${sessionId}`);
      return sessionData ? JSON.parse(sessionData) : null;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  }

  /**
   * Delete user session
   */
  async deleteSession(sessionId: string): Promise<void> {
    try {
      await this.client.del(`session:${sessionId}`);
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  }

  /**
   * Extend session TTL
   */
  async extendSession(sessionId: string, ttlSeconds: number = 3600): Promise<void> {
    try {
      await this.client.expire(`session:${sessionId}`, ttlSeconds);
    } catch (error) {
      console.error('Error extending session:', error);
    }
  }

  // ===== RATE LIMITING =====

  /**
   * Check rate limit for IP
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
      // Allow request if Redis is down
      return { allowed: true, remaining: limit, resetTime: Date.now() + windowMs };
    }
  }

  /**
   * Reset rate limit for IP
   */
  async resetRateLimit(ip: string): Promise<void> {
    try {
      await this.client.del(`rate_limit:${ip}`);
    } catch (error) {
      console.error('Error resetting rate limit:', error);
    }
  }

  // ===== CACHING =====

  /**
   * Set cache with TTL
   */
  async setCache(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    try {
      await this.client.setEx(`cache:${key}`, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      console.error('Error setting cache:', error);
    }
  }

  /**
   * Get cache
   */
  async getCache(key: string): Promise<any | null> {
    try {
      const cached = await this.client.get(`cache:${key}`);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Error getting cache:', error);
      return null;
    }
  }

  /**
   * Delete cache
   */
  async deleteCache(key: string): Promise<void> {
    try {
      await this.client.del(`cache:${key}`);
    } catch (error) {
      console.error('Error deleting cache:', error);
    }
  }

  /**
   * Clear all cache
   */
  async clearCache(): Promise<void> {
    try {
      const keys = await this.client.keys('cache:*');
      if (keys.length > 0) {
        await this.client.del(keys);
      }
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  // ===== OTP MANAGEMENT =====

  /**
   * Store OTP with TTL
   */
  async setOTP(email: string, otp: string, ttlSeconds: number = 600): Promise<void> {
    try {
      await this.client.setEx(`otp:${email}`, ttlSeconds, otp);
    } catch (error) {
      console.error('Error setting OTP:', error);
    }
  }

  /**
   * Get OTP
   */
  async getOTP(email: string): Promise<string | null> {
    try {
      return await this.client.get(`otp:${email}`);
    } catch (error) {
      console.error('Error getting OTP:', error);
      return null;
    }
  }

  /**
   * Delete OTP
   */
  async deleteOTP(email: string): Promise<void> {
    try {
      await this.client.del(`otp:${email}`);
    } catch (error) {
      console.error('Error deleting OTP:', error);
    }
  }

  // ===== ANALYTICS =====

  /**
   * Increment counter
   */
  async incrementCounter(key: string, value: number = 1): Promise<number> {
    try {
      return await this.client.incrBy(`counter:${key}`, value);
    } catch (error) {
      console.error('Error incrementing counter:', error);
      return 0;
    }
  }

  /**
   * Get counter value
   */
  async getCounter(key: string): Promise<number> {
    try {
      const value = await this.client.get(`counter:${key}`);
      return value ? parseInt(value) : 0;
    } catch (error) {
      console.error('Error getting counter:', error);
      return 0;
    }
  }

  /**
   * Set counter with TTL
   */
  async setCounter(key: string, value: number, ttlSeconds: number = 3600): Promise<void> {
    try {
      await this.client.setEx(`counter:${key}`, ttlSeconds, value.toString());
    } catch (error) {
      console.error('Error setting counter:', error);
    }
  }

  // ===== HEALTH CHECK =====

  /**
   * Health check
   */
  async healthCheck(): Promise<{ status: string; latency: number }> {
    const start = Date.now();
    try {
      await this.client.ping();
      const latency = Date.now() - start;
      return { status: 'healthy', latency };
    } catch (error) {
      return { status: 'unhealthy', latency: Date.now() - start };
    }
  }
}

// Create singleton instance
export const redisService = new RedisService();
export default redisService;

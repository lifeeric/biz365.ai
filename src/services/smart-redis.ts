/**
 * Smart Redis Service
 * Automatically falls back to in-memory when Redis is not available
 */

import { redisService } from './redis';
import { fallbackRedisService } from './redis-fallback';

class SmartRedisService {
  private useFallback: boolean = false;

  async initialize(): Promise<void> {
    try {
      await redisService.connect();
      this.useFallback = false;
      console.log('✅ Using Redis service');
    } catch (error) {
      console.warn('⚠️  Redis not available, using fallback service');
      await fallbackRedisService.connect();
      this.useFallback = true;
    }
  }

  private getService() {
    return this.useFallback ? fallbackRedisService : redisService;
  }

  // ===== SESSION MANAGEMENT =====

  async setSession(sessionId: string, userData: any, ttlSeconds: number = 3600): Promise<void> {
    return this.getService().setSession(sessionId, userData, ttlSeconds);
  }

  async getSession(sessionId: string): Promise<any | null> {
    return this.getService().getSession(sessionId);
  }

  async deleteSession(sessionId: string): Promise<void> {
    return this.getService().deleteSession(sessionId);
  }

  async extendSession(sessionId: string, ttlSeconds: number = 3600): Promise<void> {
    return this.getService().extendSession(sessionId, ttlSeconds);
  }

  // ===== RATE LIMITING =====

  async checkRateLimit(ip: string, limit: number, windowMs: number): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    return this.getService().checkRateLimit(ip, limit, windowMs);
  }

  async resetRateLimit(ip: string): Promise<void> {
    return this.getService().resetRateLimit(ip);
  }

  // ===== CACHING =====

  async setCache(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    return this.getService().setCache(key, value, ttlSeconds);
  }

  async getCache(key: string): Promise<any | null> {
    return this.getService().getCache(key);
  }

  async deleteCache(key: string): Promise<void> {
    return this.getService().deleteCache(key);
  }

  async clearCache(): Promise<void> {
    return this.getService().clearCache();
  }

  // ===== OTP MANAGEMENT =====

  async setOTP(email: string, otp: string, ttlSeconds: number = 600): Promise<void> {
    return this.getService().setOTP(email, otp, ttlSeconds);
  }

  async getOTP(email: string): Promise<string | null> {
    return this.getService().getOTP(email);
  }

  async deleteOTP(email: string): Promise<void> {
    return this.getService().deleteOTP(email);
  }

  // ===== ANALYTICS =====

  async incrementCounter(key: string, value: number = 1): Promise<number> {
    return this.getService().incrementCounter(key, value);
  }

  async getCounter(key: string): Promise<number> {
    return this.getService().getCounter(key);
  }

  async setCounter(key: string, value: number, ttlSeconds: number = 3600): Promise<void> {
    return this.getService().setCounter(key, value, ttlSeconds);
  }

  // ===== HEALTH CHECK =====

  async healthCheck(): Promise<{ status: string; latency: number }> {
    return this.getService().healthCheck();
  }

  isRedisConnected(): boolean {
    return this.getService().isRedisConnected();
  }

  async disconnect(): Promise<void> {
    if (this.useFallback) {
      return fallbackRedisService.disconnect();
    } else {
      return redisService.disconnect();
    }
  }
}

// Create singleton instance
// DISABLED: Service instance causing WRONGPASS errors
// export const smartRedisService = new SmartRedisService();
export const smartRedisService = null as any;
export default smartRedisService;

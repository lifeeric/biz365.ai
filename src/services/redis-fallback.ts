/**
 * Fallback Redis Service
 * In-memory implementation when Redis is not available
 */

class FallbackRedisService {
  private cache: Map<string, { value: any; expires: number }> = new Map();
  private counters: Map<string, number> = new Map();
  private isConnected: boolean = false;

  async connect(): Promise<void> {
    this.isConnected = true;
    console.log('⚠️  Using fallback Redis service (in-memory)');
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
    this.cache.clear();
    this.counters.clear();
  }

  isRedisConnected(): boolean {
    return this.isConnected;
  }

  // ===== SESSION MANAGEMENT =====

  async setSession(sessionId: string, userData: any, ttlSeconds: number = 3600): Promise<void> {
    const expires = Date.now() + (ttlSeconds * 1000);
    this.cache.set(`session:${sessionId}`, { value: userData, expires });
  }

  async getSession(sessionId: string): Promise<any | null> {
    const item = this.cache.get(`session:${sessionId}`);
    if (!item) return null;
    
    if (Date.now() > item.expires) {
      this.cache.delete(`session:${sessionId}`);
      return null;
    }
    
    return item.value;
  }

  async deleteSession(sessionId: string): Promise<void> {
    this.cache.delete(`session:${sessionId}`);
  }

  async extendSession(sessionId: string, ttlSeconds: number = 3600): Promise<void> {
    const item = this.cache.get(`session:${sessionId}`);
    if (item) {
      item.expires = Date.now() + (ttlSeconds * 1000);
    }
  }

  // ===== RATE LIMITING =====

  async checkRateLimit(ip: string, limit: number, windowMs: number): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    const key = `rate_limit:${ip}`;
    const current = this.counters.get(key) || 0;
    const newValue = current + 1;
    
    this.counters.set(key, newValue);
    
    // Set expiration
    setTimeout(() => {
      this.counters.delete(key);
    }, windowMs);
    
    return {
      allowed: newValue <= limit,
      remaining: Math.max(0, limit - newValue),
      resetTime: Date.now() + windowMs
    };
  }

  async resetRateLimit(ip: string): Promise<void> {
    this.counters.delete(`rate_limit:${ip}`);
  }

  // ===== CACHING =====

  async setCache(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    const expires = Date.now() + (ttlSeconds * 1000);
    this.cache.set(`cache:${key}`, { value, expires });
  }

  async getCache(key: string): Promise<any | null> {
    const item = this.cache.get(`cache:${key}`);
    if (!item) return null;
    
    if (Date.now() > item.expires) {
      this.cache.delete(`cache:${key}`);
      return null;
    }
    
    return item.value;
  }

  async deleteCache(key: string): Promise<void> {
    this.cache.delete(`cache:${key}`);
  }

  async clearCache(): Promise<void> {
    for (const [key] of this.cache) {
      if (key.startsWith('cache:')) {
        this.cache.delete(key);
      }
    }
  }

  // ===== OTP MANAGEMENT =====

  async setOTP(email: string, otp: string, ttlSeconds: number = 600): Promise<void> {
    const expires = Date.now() + (ttlSeconds * 1000);
    this.cache.set(`otp:${email}`, { value: otp, expires });
  }

  async getOTP(email: string): Promise<string | null> {
    const item = this.cache.get(`otp:${email}`);
    if (!item) return null;
    
    if (Date.now() > item.expires) {
      this.cache.delete(`otp:${email}`);
      return null;
    }
    
    return item.value;
  }

  async deleteOTP(email: string): Promise<void> {
    this.cache.delete(`otp:${email}`);
  }

  // ===== ANALYTICS =====

  async incrementCounter(key: string, value: number = 1): Promise<number> {
    const current = this.counters.get(`counter:${key}`) || 0;
    const newValue = current + value;
    this.counters.set(`counter:${key}`, newValue);
    return newValue;
  }

  async getCounter(key: string): Promise<number> {
    return this.counters.get(`counter:${key}`) || 0;
  }

  async setCounter(key: string, value: number, ttlSeconds: number = 3600): Promise<void> {
    this.counters.set(`counter:${key}`, value);
    
    // Set expiration
    setTimeout(() => {
      this.counters.delete(`counter:${key}`);
    }, ttlSeconds * 1000);
  }

  // ===== HEALTH CHECK =====

  async healthCheck(): Promise<{ status: string; latency: number }> {
    const start = Date.now();
    const latency = Date.now() - start;
    return { status: 'healthy (fallback)', latency };
  }
}

export const fallbackRedisService = new FallbackRedisService();
export default fallbackRedisService;

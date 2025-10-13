import { createClient, RedisClientType } from 'redis';

let redis: RedisClientType | null = null;
let isReady = false;

/**
 * Redis Singleton Factory
 * Creates a single Redis client instance with proper TLS configuration
 */
function createRedisClient(): RedisClientType | null {
  try {
    const redisUrl = process.env.REDIS_URL;
    
    if (redisUrl) {
      // Use REDIS_URL with TLS detection
      const config: any = { url: redisUrl };
      
      if (redisUrl.startsWith('rediss://')) {
        config.socket = { tls: {} };
      }
      
      return createClient(config);
    }
    
    // Fallback to individual Redis environment variables
    const host = process.env.REDIS_HOST || 'localhost';
    const port = parseInt(process.env.REDIS_PORT || '6379');
    const username = process.env.REDIS_USERNAME;
    const password = process.env.REDIS_PASSWORD;
    const useTls = process.env.REDIS_TLS === 'true';
    
    const config: any = {
      socket: {
        host,
        port,
        ...(useTls && { tls: {} })
      }
    };
    
    if (username) config.username = username;
    if (password) config.password = password;
    
    return createClient(config);
  } catch (error) {
    console.error('Failed to create Redis client:', error);
    return null;
  }
}

/**
 * Initialize Redis connection
 */
export async function initializeRedis(): Promise<void> {
  if (redis) return;
  
  redis = createRedisClient();
  if (!redis) return;
  
  try {
    redis.on('error', (err) => {
      console.error('Redis Client Error:', err);
      isReady = false;
    });
    
    redis.on('connect', () => {
      console.log('✅ Redis client connected');
    });
    
    redis.on('ready', () => {
      console.log('✅ Redis client ready');
      isReady = true;
    });
    
    redis.on('end', () => {
      console.log('❌ Redis client disconnected');
      isReady = false;
    });
    
    await redis.connect();
  } catch (error) {
    console.error('Redis connection failed:', error);
    redis = null;
    isReady = false;
  }
}

/**
 * Get Redis client instance
 */
export function getRedis(): RedisClientType | null {
  return redis;
}

/**
 * Check if Redis is ready
 */
export function isRedisReady(): boolean {
  return isReady && redis !== null;
}

/**
 * Disconnect Redis client
 */
export async function disconnectRedis(): Promise<void> {
  if (redis) {
    try {
      await redis.disconnect();
    } catch (error) {
      console.error('Error disconnecting Redis:', error);
    } finally {
      redis = null;
      isReady = false;
    }
  }
}

// Export the client for backward compatibility
export { redis };

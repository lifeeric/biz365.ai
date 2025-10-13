import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL || '';
let client: any = null;

async function getClient() {
  // DISABLED: Redis client causing WRONGPASS errors
  // Multiple Redis clients are conflicting with session Redis client
  console.log('⚠️  RateLimit Redis client disabled to prevent WRONGPASS errors');
  return null; // Disable Redis client
}

export async function checkQuota(key: string, limit: number, windowSec: number) {
  const c = await getClient();
  if (!c) return { ok: true, remaining: limit }; // no Redis → permissive (disabled)
  
  // This code is unreachable since getClient() always returns null
  // Keeping it for future re-enablement
  return { ok: true, remaining: limit };
}

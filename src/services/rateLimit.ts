import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL || '';
let client: any = null;

async function getClient() {
  if (!redisUrl) return null;
  if (!client) {
    client = createClient({ url: redisUrl });
    client.on('error', (e: any) => console.error('[Redis]', e));
    await client.connect();
  }
  return client;
}

export async function checkQuota(key: string, limit: number, windowSec: number) {
  const c = await getClient();
  if (!c) return { ok: true, remaining: limit }; // no Redis → permissive
  const nowBucket = Math.floor(Date.now() / (windowSec * 1000));
  const rk = `rate:${key}:${nowBucket}`;
  const count = Number(await c.incr(rk));
  if (count === 1) await c.expire(rk, windowSec);
  return { ok: count <= limit, remaining: Math.max(0, limit - count) };
}

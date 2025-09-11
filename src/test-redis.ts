/**
 * Redis Service Test
 * Simple test to verify Redis connection and functionality
 */

import { redisService } from './services/redis';

async function testRedis() {
  console.log('🧪 Testing Redis Service...');
  
  try {
    // Connect to Redis
    await redisService.connect();
    console.log('✅ Redis connection successful');
    
    // Test basic operations
    await redisService.setCache('test:key', { message: 'Hello Redis!' }, 60);
    console.log('✅ Cache set successful');
    
    const cached = await redisService.getCache('test:key');
    console.log('✅ Cache get successful:', cached);
    
    // Test rate limiting
    const rateLimit = await redisService.checkRateLimit('127.0.0.1', 10, 60000);
    console.log('✅ Rate limiting test:', rateLimit);
    
    // Test OTP management
    await redisService.setOTP('test@example.com', '123456', 300);
    const otp = await redisService.getOTP('test@example.com');
    console.log('✅ OTP management test:', otp);
    
    // Test health check
    const health = await redisService.healthCheck();
    console.log('✅ Health check:', health);
    
    // Cleanup
    await redisService.deleteCache('test:key');
    await redisService.deleteOTP('test@example.com');
    console.log('✅ Cleanup completed');
    
    console.log('🎉 All Redis tests passed!');
    
  } catch (error) {
    console.error('❌ Redis test failed:', error);
  } finally {
    await redisService.disconnect();
    console.log('🔌 Redis disconnected');
  }
}

// Run test if this file is executed directly
if (require.main === module) {
  testRedis();
}

export default testRedis;

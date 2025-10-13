#!/usr/bin/env node

/**
 * Redis Configuration Verification Script
 * 
 * This script verifies that all Redis configurations are using the correct URL
 * and that there are no conflicting Redis clients or configurations.
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Redis Configuration Verification');
console.log('=====================================\n');

// Expected Redis configuration
const EXPECTED_REDIS_URL = 'redis://default:mdUSNjZ09ZoqE4axT0PgRV4GBKMRMMwEjN843HeFBocHy52znPGa0h4muaoKbA9G@rckcckgscc8ws00o4ksk4wcw:6379/0';
const EXPECTED_REDIS_PASSWORD = 'mdUSNjZ09ZoqE4axT0PgRV4GBKMRMMwEjN843HeFBocHy52znPGa0h4muaoKbA9G';

// Files to check
const filesToCheck = [
  'docker-compose.env',
  'docker-compose.yml',
  'production.env',
  'env.production',
  'coolify.yml'
];

let allCorrect = true;

console.log('📋 Checking Redis URL configurations:\n');

filesToCheck.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    
    console.log(`📄 ${file}:`);
    
    let hasRedisUrl = false;
    let hasCorrectRedisUrl = false;
    
    lines.forEach((line, index) => {
      if (line.includes('REDIS_URL=')) {
        hasRedisUrl = true;
        const redisUrl = line.split('REDIS_URL=')[1];
        
        if (redisUrl === EXPECTED_REDIS_URL) {
          console.log(`  ✅ Line ${index + 1}: Correct Redis URL`);
          hasCorrectRedisUrl = true;
        } else {
          console.log(`  ❌ Line ${index + 1}: Incorrect Redis URL`);
          console.log(`     Expected: ${EXPECTED_REDIS_URL}`);
          console.log(`     Found:    ${redisUrl}`);
          allCorrect = false;
        }
      }
    });
    
    if (!hasRedisUrl) {
      console.log(`  ⚠️  No REDIS_URL found`);
    } else if (!hasCorrectRedisUrl) {
      allCorrect = false;
    }
    
    console.log('');
  } else {
    console.log(`📄 ${file}: ❌ File not found\n`);
    allCorrect = false;
  }
});

console.log('📋 Checking Redis service instances:\n');

// Check for disabled Redis service instances
const serviceFiles = [
  'src/services/redis.ts',
  'src/services/redis-enhanced.ts',
  'src/services/smart-redis.ts',
  'src/services/realtimeSyncService.ts',
  'src/services/rateLimit.ts'
];

serviceFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', '..', file);
  
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    
    console.log(`📄 ${file}:`);
    
    // Check if Redis client is disabled
    if (content.includes('DISABLED: Redis client') || content.includes('null as any')) {
      console.log(`  ✅ Redis client properly disabled`);
    } else if (content.includes('createClient') || content.includes('new Redis')) {
      console.log(`  ❌ Redis client still active - needs to be disabled`);
      allCorrect = false;
    } else {
      console.log(`  ✅ No Redis client found`);
    }
    
    console.log('');
  }
});

console.log('📋 Checking server.ts Redis configuration:\n');

const serverPath = path.join(__dirname, '..', '..', 'src/server.ts');
if (fs.existsSync(serverPath)) {
  const content = fs.readFileSync(serverPath, 'utf8');
  
  console.log(`📄 src/server.ts:`);
  
  if (content.includes('createClient') && content.includes('process.env.REDIS_URL')) {
    console.log(`  ✅ Session Redis client properly configured`);
  } else {
    console.log(`  ❌ Session Redis client not properly configured`);
    allCorrect = false;
  }
  
  console.log('');
}

console.log('📋 Summary:\n');

if (allCorrect) {
  console.log('✅ All Redis configurations are correct!');
  console.log('✅ Only session Redis client is active');
  console.log('✅ All service Redis clients are disabled');
  console.log('✅ Correct Redis URL is used everywhere');
  console.log('\n🎉 Ready for deployment!');
} else {
  console.log('❌ Some Redis configurations need fixing');
  console.log('❌ Please fix the issues above before deploying');
  console.log('\n🔧 Run this script again after fixing the issues');
}

console.log('\n📊 Expected Configuration:');
console.log(`Redis URL: ${EXPECTED_REDIS_URL}`);
console.log(`Redis Password: ${EXPECTED_REDIS_PASSWORD}`);
console.log(`Cookie Domain: .biz365.ai`);
console.log(`Session SameSite: none`);
console.log(`Session Secure: true`);

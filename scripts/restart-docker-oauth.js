const { execSync } = require('child_process');
const path = require('path');

async function restartDockerOAuth() {
  try {
    console.log('🐳 Restarting Docker Services for OAuth Fix...\n');

    console.log('📋 Steps to fix OAuth session issues:\n');

    console.log('1. 🔧 Stop all Docker services:');
    console.log('   docker-compose down\n');

    console.log('2. 🧹 Clear Redis cache:');
    console.log('   docker-compose exec redis redis-cli FLUSHALL');
    console.log('   # Or if Redis container is not running:');
    console.log('   docker system prune -f\n');

    console.log('3. 🚀 Restart with updated configuration:');
    console.log('   docker-compose up -d --build\n');

    console.log('4. 🧪 Test OAuth endpoints:');
    console.log('   curl -I https://api.biz365.ai/test-session');
    console.log('   curl -I https://api.biz365.ai/oauth/google\n');

    console.log('5. 🔍 Check container logs:');
    console.log('   docker-compose logs -f backend');
    console.log('   docker-compose logs -f redis\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🎯 Expected Results After Restart:\n');
    console.log('✅ Session cookies properly set with domain .biz365.ai');
    console.log('✅ OAuth state persists across Google redirects');
    console.log('✅ Redis session store working in Docker');
    console.log('✅ No more "state_not_found" errors');
    console.log('✅ /auth/me requests return 200 OK\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🔍 Debugging Commands:\n');
    console.log('Check Redis connection:');
    console.log('   docker-compose exec backend node -e "');
    console.log('     const redis = require(\'redis\');');
    console.log('     const client = redis.createClient(process.env.REDIS_URL);');
    console.log('     client.on(\'connect\', () => console.log(\'Redis connected\'));');
    console.log('     client.on(\'error\', err => console.log(\'Redis error:\', err));');
    console.log('   "\n');

    console.log('Check session cookies in browser:');
    console.log('   1. Open DevTools → Application → Cookies');
    console.log('   2. Look for cookies on .biz365.ai domain');
    console.log('   3. Verify connect.sid cookie exists\n');

    console.log('Test OAuth flow:');
    console.log('   1. Open incognito browser');
    console.log('   2. Go to https://app.biz365.ai');
    console.log('   3. Try Google sign-in');
    console.log('   4. Check Network tab for proper redirects\n');

    console.log('✅ Docker restart instructions completed!\n');
    console.log('🚀 Run these commands to fix the OAuth issues.\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

restartDockerOAuth();

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function fixSessionCookies() {
  try {
    console.log('🍪 Fixing Session Cookie Issues for OAuth...\n');

    console.log('🔍 Current Session Configuration Analysis:');
    console.log(`   NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`   COOKIE_DOMAIN: ${process.env.COOKIE_DOMAIN}`);
    console.log(`   API_URL: ${process.env.PUBLIC_API_URL}`);
    console.log(`   APP_URL: ${process.env.PUBLIC_APP_URL}`);
    console.log(`   REDIS_URL: ${process.env.REDIS_URL}`);
    console.log(`   TRUST_PROXY: ${process.env.TRUST_PROXY}\n`);

    // Check if we're in a Docker environment
    const isDocker = process.env.NODE_ENV === 'production' && process.env.REDIS_URL;
    console.log(`   Docker Environment: ${isDocker ? 'YES' : 'NO'}\n`);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // The main issue: Session cookies not being shared across OAuth redirects
    console.log('🚨 ROOT CAUSE ANALYSIS:\n');
    console.log('   The `state_not_found` error occurs because:');
    console.log('   1. User starts OAuth → session stores OAuth state');
    console.log('   2. Google redirects back → NEW session created');
    console.log('   3. OAuth state is lost → `state_not_found` error');
    console.log('   4. User gets 401 errors → authentication fails\n');

    console.log('🔧 SPECIFIC FIXES NEEDED:\n');

    console.log('   1. 🍪 Session Cookie Configuration:');
    console.log('      Current: Cookie domain should be `.biz365.ai`');
    console.log('      Issue: Cookies not persisting across OAuth redirects');
    console.log('      Fix: Ensure `sameSite=none` and `secure=true` for production\n');

    console.log('   2. 🔄 Session Store Configuration:');
    if (isDocker) {
      console.log('      Using Redis store in Docker');
      console.log('      Fix: Verify Redis connectivity and session persistence');
    } else {
      console.log('      Using memory store (development)');
      console.log('      Issue: Memory store doesn\'t persist across redirects');
      console.log('      Fix: Switch to Redis store or fix cookie configuration\n');
    }

    console.log('   3. 🌐 Cross-Domain Cookie Issues:');
    console.log('      OAuth flow: app.biz365.ai → accounts.google.com → api.biz365.ai');
    console.log('      Issue: Cookies not being sent/received across domains');
    console.log('      Fix: Proper CORS and cookie configuration\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('💡 IMMEDIATE FIXES TO APPLY:\n');

    console.log('   1. 🐳 Docker Compose Fix:');
    console.log('      # Add to docker-compose.yml:');
    console.log('      backend:');
    console.log('        environment:');
    console.log('          - SESSION_SECURE=true');
    console.log('          - SESSION_SAME_SITE=none');
    console.log('          - REDIS_URL=redis://redis:6379  # Use container name\n');

    console.log('   2. 🔧 Server Configuration Fix:');
    console.log('      # Update session configuration in server.ts:');
    console.log('      cookie: {');
    console.log('        secure: true,  // Always true in production');
    console.log('        httpOnly: true,');
    console.log('        maxAge: 24 * 60 * 60 * 1000,');
    console.log('        sameSite: "none",  // Required for cross-domain OAuth');
    console.log('        domain: ".biz365.ai",');
    console.log('        path: "/"');
    console.log('      }\n');

    console.log('   3. 🚀 Quick Test Fix:');
    console.log('      # Test with incognito mode:');
    console.log('      1. Open incognito browser');
    console.log('      2. Go to https://app.biz365.ai');
    console.log('      3. Try Google sign-in');
    console.log('      4. Check if cookies are set correctly\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🧪 DEBUGGING STEPS:\n');

    console.log('   1. Check Session Cookies in Browser:');
    console.log('      - Open DevTools → Application → Cookies');
    console.log('      - Look for cookies on `.biz365.ai` domain');
    console.log('      - Verify `connect.sid` cookie exists\n');

    console.log('   2. Test OAuth Flow Manually:');
    console.log('      - Visit: https://api.biz365.ai/oauth/google');
    console.log('      - Check if session cookie is set');
    console.log('      - Complete OAuth flow and check callback\n');

    console.log('   3. Check Redis Sessions (if using Docker):');
    console.log('      docker-compose exec redis redis-cli');
    console.log('      KEYS *sess*');
    console.log('      # Should see session keys\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🎯 EXPECTED BEHAVIOR AFTER FIX:\n');
    console.log('   1. OAuth initiation → Session cookie set with OAuth state');
    console.log('   2. Google redirect → Session cookie preserved');
    console.log('   3. OAuth callback → OAuth state found in session');
    console.log('   4. User authenticated → JWT token created');
    console.log('   5. /auth/me requests → 200 OK responses\n');

    console.log('✅ Session cookie analysis completed!\n');

  } catch (error) {
    console.error('❌ Error analyzing session cookies:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

fixSessionCookies();

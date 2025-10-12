const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function dockerOAuthDebug() {
  try {
    console.log('🐳 Docker OAuth Debug Analysis...\n');

    // Check Docker environment variables
    console.log('📊 Docker Environment Configuration:');
    console.log(`   NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`   API_URL: ${process.env.API_URL}`);
    console.log(`   APP_URL: ${process.env.APP_URL}`);
    console.log(`   PUBLIC_API_URL: ${process.env.PUBLIC_API_URL}`);
    console.log(`   PUBLIC_APP_URL: ${process.env.PUBLIC_APP_URL}`);
    console.log(`   COOKIE_DOMAIN: ${process.env.COOKIE_DOMAIN}`);
    console.log(`   GOOGLE_CLIENT_ID: ${process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET'}`);
    console.log(`   GOOGLE_CLIENT_SECRET: ${process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET'}`);
    console.log(`   REDIS_URL: ${process.env.REDIS_URL}`);
    console.log(`   TRUST_PROXY: ${process.env.TRUST_PROXY}\n`);

    // Construct OAuth URLs
    const apiUrl = process.env.PUBLIC_API_URL || process.env.API_URL;
    const appUrl = process.env.PUBLIC_APP_URL || process.env.APP_URL;
    const googleRedirectUri = `${apiUrl}/oauth/google/callback`;
    const successRedirect = process.env.OAUTH_SUCCESS_REDIRECT;
    const errorRedirect = process.env.OAUTH_ERROR_REDIRECT;

    console.log('🔗 OAuth URLs:');
    console.log(`   Google Redirect URI: ${googleRedirectUri}`);
    console.log(`   Success Redirect: ${successRedirect}`);
    console.log(`   Error Redirect: ${errorRedirect}\n`);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check Docker-specific issues
    console.log('🐳 Docker-Specific OAuth Issues:\n');

    const dockerIssues = [];

    // Check if URLs are properly configured
    if (!apiUrl) {
      dockerIssues.push('API_URL or PUBLIC_API_URL is not set');
    }
    if (!appUrl) {
      dockerIssues.push('APP_URL or PUBLIC_APP_URL is not set');
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      dockerIssues.push('GOOGLE_CLIENT_ID is not set');
    }
    if (!process.env.GOOGLE_CLIENT_SECRET) {
      dockerIssues.push('GOOGLE_CLIENT_SECRET is not set');
    }

    // Check Redis configuration for sessions
    if (process.env.NODE_ENV === 'production' && !process.env.REDIS_URL) {
      dockerIssues.push('REDIS_URL not configured for production sessions');
    }

    // Check TRUST_PROXY setting
    if (process.env.NODE_ENV === 'production' && process.env.TRUST_PROXY !== 'true') {
      dockerIssues.push('TRUST_PROXY should be true in production for proper IP handling');
    }

    if (dockerIssues.length > 0) {
      console.log('   ❌ Docker Configuration Issues:');
      dockerIssues.forEach(issue => console.log(`      - ${issue}`));
    } else {
      console.log('   ✅ Docker configuration looks correct');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check recent OAuth attempts
    console.log('📊 Recent OAuth Activity:');
    
    try {
      const recentErrors = await pool.query(`
        SELECT 
          error_type,
          error_message,
          session_id,
          request_path,
          created_at
        FROM app.oauth_errors
        WHERE created_at > NOW() - INTERVAL '1 hour'
        ORDER BY created_at DESC
        LIMIT 5
      `);

      if (recentErrors.rows.length > 0) {
        console.log('   Recent OAuth errors:');
        recentErrors.rows.forEach((error, idx) => {
          console.log(`\n   ${idx + 1}. ${error.error_type}`);
          console.log(`      Message: ${error.error_message}`);
          console.log(`      Path: ${error.request_path}`);
          console.log(`      Session: ${error.session_id?.slice(0, 8)}...`);
          console.log(`      Time: ${error.created_at}`);
        });
      } else {
        console.log('   ✅ No recent OAuth errors');
      }
    } catch (error) {
      console.log('   ⚠️  Could not check OAuth errors:', error.message);
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Docker-specific recommendations
    console.log('🐳 Docker OAuth Fixes:\n');

    console.log('   1. 🔧 Restart Docker Services:');
    console.log('      docker-compose down');
    console.log('      docker-compose up -d --build');

    console.log('\n   2. 🍪 Clear Session Storage:');
    console.log('      # If using Redis in Docker:');
    console.log('      docker-compose exec redis redis-cli FLUSHALL');
    console.log('      # Or restart Redis container:');
    console.log('      docker-compose restart redis');

    console.log('\n   3. 🌐 Check Docker Networking:');
    console.log('      # Verify containers can reach each other:');
    console.log('      docker-compose exec backend ping redis');
    console.log('      docker-compose exec backend ping postgres');

    console.log('\n   4. 📋 Verify Environment Variables:');
    console.log('      docker-compose exec backend env | grep -E "(API_URL|GOOGLE_|OAUTH_)"');

    console.log('\n   5. 🔍 Check Container Logs:');
    console.log('      docker-compose logs -f backend');
    console.log('      docker-compose logs -f redis');

    console.log('\n   6. 🧪 Test OAuth Endpoints:');
    console.log(`      curl -I ${apiUrl}/oauth/google`);
    console.log(`      curl -I ${apiUrl}/test-session`);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Google Console verification
    console.log('🔧 Google Console Verification Required:\n');
    console.log('   Authorized JavaScript origins:');
    console.log('   - https://app.biz365.ai');
    console.log('   - https://admin.biz365.ai');
    console.log('   - https://biz365.ai');
    console.log('   - https://get.biz365.ai');
    console.log('\n   Authorized redirect URIs:');
    console.log(`   - ${googleRedirectUri}`);

    console.log('\n✅ Docker OAuth debug completed!\n');

  } catch (error) {
    console.error('❌ Error during Docker OAuth debug:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

dockerOAuthDebug();

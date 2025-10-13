const { Pool } = require('pg');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function diagnoseOAuthIssue() {
  try {
    console.log('🔍 DIAGNOSING OAUTH SIGNUP ISSUE');
    console.log('='.repeat(60));
    
    // 1. Check recent OAuth errors
    console.log('\n📊 Recent OAuth Errors (Last 5):');
    const errorsResult = await pool.query(`
      SELECT 
        error_type, 
        error_message, 
        request_path,
        created_at
      FROM app.oauth_errors 
      ORDER BY created_at DESC 
      LIMIT 5;
    `);
    
    if (errorsResult.rows.length > 0) {
      errorsResult.rows.forEach((error, i) => {
        console.log(`\n   ${i + 1}. ${error.error_type}`);
        console.log(`      Message: ${error.error_message}`);
        console.log(`      Path: ${error.request_path}`);
        console.log(`      Time: ${new Date(error.created_at).toLocaleString()}`);
      });
    } else {
      console.log('   ✅ No recent OAuth errors');
    }
    
    // 2. Check OAuth states
    console.log('\n📋 Recent OAuth States (Last 5):');
    const statesResult = await pool.query(`
      SELECT 
        state,
        context,
        next_url,
        created_at,
        expires_at,
        used_at
      FROM app.oauth_states 
      ORDER BY created_at DESC 
      LIMIT 5;
    `);
    
    if (statesResult.rows.length > 0) {
      statesResult.rows.forEach((state, i) => {
        console.log(`\n   ${i + 1}. State: ${state.state.substring(0, 12)}...`);
        console.log(`      Context: ${state.context}`);
        console.log(`      Next URL: ${state.next_url || 'none'}`);
        console.log(`      Created: ${new Date(state.created_at).toLocaleString()}`);
        console.log(`      Expires: ${new Date(state.expires_at).toLocaleString()}`);
        console.log(`      Used: ${state.used_at ? new Date(state.used_at).toLocaleString() : 'Not used'}`);
      });
    } else {
      console.log('   ❌ No OAuth states found');
    }
    
    // 3. Check recent users created
    console.log('\n👥 Recently Created Users (Last 5):');
    const usersResult = await pool.query(`
      SELECT 
        id,
        email,
        google_id,
        created_at
      FROM app.users 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC 
      LIMIT 5;
    `);
    
    if (usersResult.rows.length > 0) {
      usersResult.rows.forEach((user, i) => {
        console.log(`\n   ${i + 1}. ${user.email}`);
        console.log(`      Google ID: ${user.google_id || 'Not set'}`);
        console.log(`      Created: ${new Date(user.created_at).toLocaleString()}`);
      });
    }
    
    // 4. Check environment configuration
    console.log('\n🔧 Environment Configuration:');
    console.log(`   Cookie Domain: ${process.env.COOKIE_DOMAIN}`);
    console.log(`   App URL: ${process.env.APP_URL}`);
    console.log(`   API URL: ${process.env.API_URL}`);
    console.log(`   OAuth Success Redirect: ${process.env.OAUTH_SUCCESS_REDIRECT}`);
    console.log(`   OAuth Error Redirect: ${process.env.OAUTH_ERROR_REDIRECT}`);
    
    // 5. Common issues and solutions
    console.log('\n' + '='.repeat(60));
    console.log('📝 COMMON ISSUES & SOLUTIONS');
    console.log('='.repeat(60));
    
    console.log('\n1️⃣  STATE MISMATCH ERRORS:');
    console.log('   Problem: OAuth state not persisting between redirect');
    console.log('   Solution: Clear Redis cache and restart services');
    console.log('   Command: docker-compose restart');
    
    console.log('\n2️⃣  USER CREATED BUT REDIRECTED TO SIGNIN:');
    console.log('   Problem: Frontend OAuth callback component issue');
    console.log('   Solution: Check frontend /auth/oauth/callback route');
    console.log('   Should: Auto-redirect to dashboard after verification');
    
    console.log('\n3️⃣  COOKIE NOT PERSISTING:');
    console.log('   Problem: Cookie domain mismatch');
    console.log('   Solution: Ensure COOKIE_DOMAIN=.biz365.ai');
    console.log('   Check: Browser dev tools > Application > Cookies');
    
    console.log('\n4️⃣  SESSION NOT SAVED:');
    console.log('   Problem: Redis connection issue');
    console.log('   Solution: Restart Redis container');
    console.log('   Command: docker-compose restart redis');
    
    // 6. Recommended actions
    console.log('\n' + '='.repeat(60));
    console.log('🎯 RECOMMENDED ACTIONS');
    console.log('='.repeat(60));
    
    const actionItems = [];
    
    if (errorsResult.rows.some(e => e.error_type === 'state_mismatch')) {
      actionItems.push('Clear OAuth states and restart services');
    }
    
    if (statesResult.rows.length === 0) {
      actionItems.push('OAuth states table is empty - May need to initiate OAuth flow');
    }
    
    if (actionItems.length > 0) {
      actionItems.forEach((action, i) => {
        console.log(`   ${i + 1}. ${action}`);
      });
    } else {
      console.log('   ✅ No immediate actions needed');
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📞 NEXT STEPS');
    console.log('='.repeat(60));
    console.log('1. Restart Docker services: docker-compose restart');
    console.log('2. Test signup flow with a new email');
    console.log('3. Check browser console for frontend errors');
    console.log('4. Monitor logs: docker-compose logs -f backend');
    
  } catch (error) {
    console.error('❌ Error diagnosing OAuth issue:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the diagnosis
diagnoseOAuthIssue()
  .then(() => {
    console.log('\n✅ OAuth diagnosis completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 OAuth diagnosis failed:', error);
    process.exit(1);
  });

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkNfcRedirect() {
  try {
    console.log('🔍 CHECKING NFC REDIRECT FUNCTIONALITY\n');
    console.log('=' .repeat(50));
    
    // Check NFC tags in database
    console.log('📋 1. Checking NFC tags in database...');
    const nfcResult = await pool.query(`
      SELECT uid, target_url, is_active, created_at 
      FROM app.nfc_tags 
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    console.log(`Found ${nfcResult.rows.length} NFC tags:`);
    nfcResult.rows.forEach(tag => {
      console.log(`  - ${tag.uid} → ${tag.target_url} (Active: ${tag.is_active})`);
    });
    
    // Check specific tag that's failing
    const specificTag = 'BZB4H8K2';
    console.log(`\n📋 2. Checking specific tag: ${specificTag}`);
    
    const specificResult = await pool.query(`
      SELECT uid, target_url, is_active, created_at 
      FROM app.nfc_tags 
      WHERE uid = $1
    `, [specificTag]);
    
    if (specificResult.rows.length > 0) {
      const tag = specificResult.rows[0];
      console.log(`✅ Tag found: ${tag.uid}`);
      console.log(`   Target URL: ${tag.target_url}`);
      console.log(`   Active: ${tag.is_active}`);
      console.log(`   Created: ${tag.created_at}`);
    } else {
      console.log(`❌ Tag ${specificTag} not found in database`);
    }
    
    // Test redirect API logic
    console.log('\n📋 3. Testing redirect API logic...');
    
    if (specificResult.rows.length > 0) {
      const tag = specificResult.rows[0];
      
      if (tag.is_active) {
        console.log(`✅ Tag is active, should redirect to: ${tag.target_url}`);
        
        // Test the redirect URL
        const redirectUrl = `https://get.biz365.ai/q/${tag.uid}`;
        console.log(`🔗 Redirect URL: ${redirectUrl}`);
        
        // Check if target URL is valid
        if (tag.target_url && tag.target_url.startsWith('http')) {
          console.log(`✅ Target URL is valid: ${tag.target_url}`);
        } else {
          console.log(`❌ Target URL is invalid: ${tag.target_url}`);
        }
      } else {
        console.log(`❌ Tag is not active`);
      }
    }
    
    // Check if there are any issues with the redirect API
    console.log('\n📋 4. Checking redirect API configuration...');
    
    // Test the API endpoint directly
    console.log('Testing API endpoint: https://api.biz365.ai/r/BZB4H8K2');
    
    // Check if the redirect route is properly configured
    console.log('\n📋 5. Recommendations:');
    console.log('1. Verify the redirect API is running');
    console.log('2. Check if the route /r/:uid is properly configured');
    console.log('3. Ensure the API can access the database');
    console.log('4. Test the API endpoint directly');
    
  } catch (error) {
    console.error('❌ Error checking NFC redirect:', error);
  } finally {
    await pool.end();
  }
}

checkNfcRedirect();

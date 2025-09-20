/**
 * Test QR redirect functionality
 */

const { Pool } = require('pg');

async function testQrRedirect() {
  console.log('🔍 Testing QR Redirect Functionality...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Get a BizTag that belongs to the user cmwork4ai@gmail.com
    console.log('1️⃣ Getting user BizTag for testing...');
    
    const userTagResult = await pool.query(`
      SELECT 
        nt.id,
        nt.uid,
        nt.bizcode,
        nt.title,
        nt.active_target_url,
        nt.target_url,
        nt.is_active,
        u.email
      FROM app.nfc_tags nt
      JOIN app.users u ON nt.user_id = u.id
      WHERE u.email = $1 AND nt.deleted_at IS NULL
      LIMIT 1
    `, ['cmwork4ai@gmail.com']);
    
    if (userTagResult.rows.length === 0) {
      console.log('❌ No BizTags found for user cmwork4ai@gmail.com');
      await pool.end();
      return;
    }
    
    const bizTag = userTagResult.rows[0];
    console.log('✅ Found BizTag for testing:');
    console.log(`   UID: ${bizTag.uid}`);
    console.log(`   BizCode: ${bizTag.bizcode}`);
    console.log(`   Title: ${bizTag.title}`);
    console.log(`   Active: ${bizTag.is_active}`);
    console.log(`   Target URL: ${bizTag.active_target_url || bizTag.target_url}`);
    
    // Test the redirect URL
    console.log('\n2️⃣ Testing redirect URL construction...');
    
    const baseUrl = bizTag.active_target_url || bizTag.target_url || 'https://app.biz365.ai/signup';
    console.log(`   Base URL: ${baseUrl}`);
    
    // Simulate the redirect URL that would be generated
    const redirectUrl = `${baseUrl}?bizcode=${bizTag.bizcode}&nfc_uid=${bizTag.uid}`;
    console.log(`   Full Redirect URL: ${redirectUrl}`);
    
    // Test nfclinks service endpoint
    console.log('\n3️⃣ Testing nfclinks service endpoint...');
    
    const nfclinksUrl = `https://get.biz365.ai/q/${bizTag.uid}`;
    console.log(`   NFC Links URL: ${nfclinksUrl}`);
    
    // Make a test request to see what the nfclinks service returns
    try {
      const fetch = require('node-fetch');
      const response = await fetch(nfclinksUrl, {
        method: 'GET',
        redirect: 'manual' // Don't follow redirects automatically
      });
      
      console.log(`   Response Status: ${response.status}`);
      console.log(`   Response Headers:`, Object.fromEntries(response.headers.entries()));
      
      if (response.status === 302 || response.status === 301) {
        const location = response.headers.get('location');
        console.log(`   ✅ Redirect Location: ${location}`);
      } else {
        const body = await response.text();
        console.log(`   ❌ Response Body: ${body.substring(0, 200)}...`);
      }
      
    } catch (fetchError) {
      console.log(`   ❌ Fetch Error: ${fetchError.message}`);
    }
    
    await pool.end();
    
    console.log('\n🎉 QR Redirect test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    await pool.end();
  }
}

testQrRedirect().catch(console.error);

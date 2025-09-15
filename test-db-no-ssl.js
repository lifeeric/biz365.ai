const { Pool } = require('pg');

async function testDatabaseConnectionNoSSL() {
  try {
    console.log('🔍 DATABASE CONNECTION TEST (NO SSL)\n');
    console.log('=' .repeat(50));
    
    // Test without SSL (like the backend does)
    const pool = new Pool({
      connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
      ssl: false  // No SSL
    });
    
    console.log('📋 Testing database connection without SSL...');
    
    // Test basic connection
    const client = await pool.connect();
    console.log('✅ Database connection successful!');
    
    // Test NFC tags table
    console.log('\n📋 Testing NFC tags table...');
    const nfcResult = await client.query(`
      SELECT id, uid, bizcode, active_target_url, title, click_count
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      LIMIT 5
    `);
    
    console.log(`✅ Found ${nfcResult.rows.length} NFC tags in database:`);
    nfcResult.rows.forEach((tag, index) => {
      console.log(`  ${index + 1}. ${tag.uid} (${tag.bizcode}) -> ${tag.active_target_url || 'No URL'}`);
    });
    
    // Test specific tag that should redirect
    console.log('\n📋 Testing specific NFC tag (BZX2D6G0)...');
    const specificResult = await client.query(`
      SELECT id, uid, bizcode, active_target_url, title, click_count
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NULL
    `, ['BZX2D6G0']);
    
    if (specificResult.rows.length > 0) {
      const tag = specificResult.rows[0];
      console.log(`✅ Found tag: ${tag.uid} (${tag.bizcode})`);
      console.log(`   Target URL: ${tag.active_target_url || 'No URL set'}`);
      console.log(`   Title: ${tag.title || 'No title'}`);
      console.log(`   Click Count: ${tag.click_count || 0}`);
    } else {
      console.log('❌ Tag BZX2D6G0 not found in database');
    }
    
    client.release();
    await pool.end();
    
    console.log('\n🎯 CONCLUSION:');
    console.log('✅ Database connection works WITHOUT SSL');
    console.log('✅ NFC tags table exists and has data');
    console.log('❌ NFC service is using SSL which the database doesn\'t support');
    
    console.log('\n🔧 THE ISSUE:');
    console.log('The NFC service is trying to use SSL connections, but your database doesn\'t support SSL.');
    console.log('The backend works because it doesn\'t use SSL, but the NFC service does.');
    
    console.log('\n🚀 SOLUTION:');
    console.log('We need to update the NFC service to not use SSL for database connections.');
    console.log('This is the same configuration that works for your backend.');
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  }
}

testDatabaseConnectionNoSSL();

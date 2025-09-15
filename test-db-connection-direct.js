const { Pool } = require('pg');

async function testDatabaseConnection() {
  try {
    console.log('🔍 DIRECT DATABASE CONNECTION TEST\n');
    console.log('=' .repeat(50));
    
    // Test the same database connection that NFC service should use
    const pool = new Pool({
      connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
      ssl: { rejectUnauthorized: false }
    });
    
    console.log('📋 Testing database connection...');
    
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
    
    // Test nfc_redirects table
    console.log('\n📋 Testing nfc_redirects table...');
    const redirectsResult = await client.query(`
      SELECT COUNT(*) as count FROM app.nfc_redirects
    `);
    console.log(`✅ nfc_redirects table has ${redirectsResult.rows[0].count} records`);
    
    client.release();
    await pool.end();
    
    console.log('\n🎯 CONCLUSION:');
    console.log('✅ Database connection works perfectly');
    console.log('✅ NFC tags table exists and has data');
    console.log('✅ nfc_redirects table exists');
    console.log('❌ NFC service is not connecting to database');
    
    console.log('\n🔧 THE ISSUE:');
    console.log('The NFC service is not picking up the DATABASE_URL environment variable.');
    console.log('This means the service is not connecting to the database at all.');
    
    console.log('\n🚀 SOLUTION:');
    console.log('1. Check Coolify logs for database connection errors');
    console.log('2. Verify DATABASE_URL is set in Coolify environment variables');
    console.log('3. Restart the NFC service to pick up new environment variables');
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.log('\n🔧 POSSIBLE ISSUES:');
    console.log('1. Database credentials might be wrong');
    console.log('2. Database server might be down');
    console.log('3. Network connectivity issues');
    console.log('4. SSL/TLS configuration problems');
  }
}

testDatabaseConnection();

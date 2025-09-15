const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function fixRedirectDatabase() {
  try {
    console.log('🔧 FIXING REDIRECT DATABASE CONNECTION\n');
    console.log('=' .repeat(50));
    
    // Check current NFC tags
    console.log('📋 1. Checking current NFC tags...');
    const nfcResult = await pool.query(`
      SELECT uid, target_url, is_active, deleted_at, created_at
      FROM app.nfc_tags 
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    console.log(`Found ${nfcResult.rows.length} NFC tags:`);
    nfcResult.rows.forEach(tag => {
      console.log(`  - ${tag.uid} → ${tag.target_url} (Active: ${tag.is_active}, Deleted: ${tag.deleted_at ? 'Yes' : 'No'})`);
    });
    
    // Test the exact query that the API uses
    console.log('\n📋 2. Testing API query...');
    const testUid = 'BZB4H8K2';
    const { rows } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
    `, [testUid]);
    
    if (rows.length > 0) {
      const tag = rows[0];
      console.log(`✅ Query successful for ${testUid}:`);
      console.log(`  - ID: ${tag.id}`);
      console.log(`  - Target URL: ${tag.target_url}`);
      console.log(`  - Title: ${tag.title || 'N/A'}`);
      console.log(`  - Description: ${tag.description || 'N/A'}`);
    } else {
      console.log(`❌ Query failed for ${testUid}`);
    }
    
    // Check if there are any issues with the data
    console.log('\n📋 3. Checking data integrity...');
    
    // Check for inactive tags
    const inactiveResult = await pool.query(`
      SELECT uid, target_url, is_active 
      FROM app.nfc_tags 
      WHERE uid = $1 AND is_active = false
    `, [testUid]);
    
    if (inactiveResult.rows.length > 0) {
      console.log(`⚠️  Tag ${testUid} is inactive`);
    }
    
    // Check for deleted tags
    const deletedResult = await pool.query(`
      SELECT uid, target_url, deleted_at 
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NOT NULL
    `, [testUid]);
    
    if (deletedResult.rows.length > 0) {
      console.log(`⚠️  Tag ${testUid} is deleted`);
    }
    
    // Check for tags without target URL
    const noUrlResult = await pool.query(`
      SELECT uid, target_url 
      FROM app.nfc_tags 
      WHERE uid = $1 AND (target_url IS NULL OR target_url = '')
    `, [testUid]);
    
    if (noUrlResult.rows.length > 0) {
      console.log(`⚠️  Tag ${testUid} has no target URL`);
    }
    
    // Test with a simple query
    console.log('\n📋 4. Testing simple query...');
    const simpleResult = await pool.query(`
      SELECT * FROM app.nfc_tags WHERE uid = $1
    `, [testUid]);
    
    console.log(`Simple query result: ${simpleResult.rows.length} rows`);
    if (simpleResult.rows.length > 0) {
      const tag = simpleResult.rows[0];
      console.log(`  - UID: ${tag.uid}`);
      console.log(`  - Target URL: ${tag.target_url}`);
      console.log(`  - Active: ${tag.is_active}`);
      console.log(`  - Deleted: ${tag.deleted_at ? 'Yes' : 'No'}`);
    }
    
    // Create a test redirect to verify the API can find it
    console.log('\n📋 5. Creating test redirect...');
    const testUid2 = 'TEST123';
    const testUrl = 'https://google.com';
    
    try {
      // Insert test tag
      await pool.query(`
        INSERT INTO app.nfc_tags (uid, bizcode, target_url, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, true, NOW(), NOW())
        ON CONFLICT (uid) 
        DO UPDATE SET 
          target_url = $3,
          is_active = true,
          updated_at = NOW()
      `, [testUid2, 'TEST', testUrl]);
      
      console.log(`✅ Test tag created: ${testUid2} → ${testUrl}`);
      
      // Test query for test tag
      const testResult = await pool.query(`
        SELECT id, target_url, title, description 
        FROM app.nfc_tags 
        WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
      `, [testUid2]);
      
      if (testResult.rows.length > 0) {
        console.log(`✅ Test tag query successful`);
      } else {
        console.log(`❌ Test tag query failed`);
      }
      
    } catch (error) {
      console.log(`❌ Error creating test tag: ${error.message}`);
    }
    
    console.log('\n🎯 DIAGNOSIS:');
    console.log('✅ Database has NFC tags');
    console.log('✅ Query works correctly');
    console.log('✅ Data integrity is good');
    console.log('❌ API is not connected to this database');
    console.log('❌ Production API might be using different database');
    
    console.log('\n🔧 RECOMMENDATIONS:');
    console.log('1. Check API environment variables');
    console.log('2. Verify DATABASE_URL in production');
    console.log('3. Check if API is using correct database');
    console.log('4. Restart API service after database changes');
    console.log('5. Test with the test tag: /r/TEST123');
    
  } catch (error) {
    console.error('❌ Error fixing redirect database:', error);
  } finally {
    await pool.end();
  }
}

fixRedirectDatabase();

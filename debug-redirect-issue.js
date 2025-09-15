const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function debugRedirectIssue() {
  try {
    console.log('🔍 DEBUGGING REDIRECT ISSUE\n');
    console.log('=' .repeat(50));
    
    // Test the exact query used in redirect.ts
    console.log('📋 1. Testing redirect query with exact parameters...');
    const uid = 'BZB4H8K2';
    
    console.log(`Querying for UID: ${uid}`);
    const { rows } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
    `, [uid]);
    
    console.log(`Rows found: ${rows.length}`);
    
    if (rows.length > 0) {
      const tag = rows[0];
      console.log('✅ Tag found in database:');
      console.log(`  - ID: ${tag.id}`);
      console.log(`  - UID: ${uid}`);
      console.log(`  - Target URL: ${tag.target_url}`);
      console.log(`  - Title: ${tag.title || 'N/A'}`);
      console.log(`  - Description: ${tag.description || 'N/A'}`);
      
      // Test the redirect logic
      if (tag.target_url) {
        console.log(`✅ Tag is configured - should redirect to: ${tag.target_url}`);
      } else {
        console.log(`❌ Tag has no target URL`);
      }
    } else {
      console.log('❌ No tag found with that UID');
      
      // Check what UIDs exist
      console.log('\n📋 2. Checking available UIDs...');
      const allTags = await pool.query(`
        SELECT uid, target_url, is_active, deleted_at 
        FROM app.nfc_tags 
        ORDER BY created_at DESC 
        LIMIT 10
      `);
      
      console.log('Available tags:');
      allTags.rows.forEach(tag => {
        console.log(`  - ${tag.uid} → ${tag.target_url} (Active: ${tag.is_active}, Deleted: ${tag.deleted_at ? 'Yes' : 'No'})`);
      });
    }
    
    // Test with different UID formats
    console.log('\n📋 3. Testing different UID formats...');
    const testUids = ['BZB4H8K2', 'bzb4h8k2', 'BZB4H8K2 ', ' BZB4H8K2'];
    
    for (const testUid of testUids) {
      const { rows } = await pool.query(`
        SELECT id, target_url, title, description 
        FROM app.nfc_tags 
        WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
      `, [testUid]);
      
      console.log(`UID "${testUid}": ${rows.length} rows found`);
    }
    
    // Check if there are any issues with the query
    console.log('\n📋 4. Testing query variations...');
    
    // Test without deleted_at check
    const { rows: rows2 } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND is_active=true
    `, [uid]);
    
    console.log(`Without deleted_at check: ${rows2.length} rows found`);
    
    // Test without is_active check
    const { rows: rows3 } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND deleted_at IS NULL
    `, [uid]);
    
    console.log(`Without is_active check: ${rows3.length} rows found`);
    
    // Test basic query
    const { rows: rows4 } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1
    `, [uid]);
    
    console.log(`Basic query (uid only): ${rows4.length} rows found`);
    
    console.log('\n🎯 DIAGNOSIS:');
    if (rows.length > 0) {
      console.log('✅ Database query works correctly');
      console.log('✅ Tag exists and is active');
      console.log('✅ Target URL is configured');
      console.log('❌ Issue is likely in the API server deployment');
      console.log('❌ API might be using different database or connection');
    } else {
      console.log('❌ Database query is not finding the tag');
      console.log('❌ Check if the tag exists and is active');
    }
    
    console.log('\n🔧 RECOMMENDATIONS:');
    console.log('1. Check if API is using the correct database');
    console.log('2. Verify database connection in production');
    console.log('3. Check if the redirect routes are properly deployed');
    console.log('4. Test with a simple redirect route first');
    
  } catch (error) {
    console.error('❌ Error debugging redirect issue:', error);
  } finally {
    await pool.end();
  }
}

debugRedirectIssue();

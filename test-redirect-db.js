const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function testRedirectDatabase() {
  try {
    console.log('🧪 TESTING REDIRECT DATABASE CONNECTION\n');
    console.log('=' .repeat(50));
    
    // Test the exact query used in redirect.ts
    console.log('📋 1. Testing redirect query...');
    const uid = 'BZB4H8K2';
    
    const { rows } = await pool.query(`
      SELECT id, target_url, title, description 
      FROM app.nfc_tags 
      WHERE uid=$1 AND deleted_at IS NULL AND is_active=true
    `, [uid]);
    
    console.log(`Query result for UID: ${uid}`);
    console.log(`Rows found: ${rows.length}`);
    
    if (rows.length > 0) {
      const tag = rows[0];
      console.log('✅ Tag found:');
      console.log(`  - ID: ${tag.id}`);
      console.log(`  - Target URL: ${tag.target_url}`);
      console.log(`  - Title: ${tag.title || 'N/A'}`);
      console.log(`  - Description: ${tag.description || 'N/A'}`);
      
      // Test the redirect logic
      const url = tag.target_url;
      if (!url) {
        console.log('❌ Tag not configured - no target URL');
      } else {
        console.log(`✅ Tag is configured - should redirect to: ${url}`);
      }
    } else {
      console.log('❌ No tag found with that UID');
      
      // Let's check what UIDs exist
      console.log('\n📋 2. Checking available UIDs...');
      const allTags = await pool.query(`
        SELECT uid, target_url, is_active, deleted_at 
        FROM app.nfc_tags 
        ORDER BY created_at DESC 
        LIMIT 5
      `);
      
      console.log('Available tags:');
      allTags.rows.forEach(tag => {
        console.log(`  - ${tag.uid} → ${tag.target_url} (Active: ${tag.is_active}, Deleted: ${tag.deleted_at ? 'Yes' : 'No'})`);
      });
    }
    
    // Test the scan recording query
    console.log('\n📋 3. Testing scan recording query...');
    if (rows.length > 0) {
      const tag = rows[0];
      try {
        await pool.query(
          `INSERT INTO app.nfc_scans(nfc_tag_id, resolved_url, client_ip, user_agent, scan_timestamp)
           VALUES ($1,$2,$3,$4, NOW())`,
          [tag.id, tag.target_url, '127.0.0.1', 'Test Browser']
        );
        console.log('✅ Scan recording query works');
      } catch (error) {
        console.log('❌ Scan recording query failed:', error.message);
      }
    }
    
    console.log('\n🎯 DIAGNOSIS:');
    if (rows.length > 0) {
      console.log('✅ Database query works correctly');
      console.log('✅ Tag exists and is active');
      console.log('✅ Target URL is configured');
      console.log('❌ Issue is likely in the API server or cache service');
    } else {
      console.log('❌ Database query is not finding the tag');
      console.log('❌ Check if the tag exists and is active');
    }
    
  } catch (error) {
    console.error('❌ Error testing redirect database:', error);
  } finally {
    await pool.end();
  }
}

testRedirectDatabase();

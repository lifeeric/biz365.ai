const { Pool } = require('pg');

async function checkTagDatabase() {
  try {
    console.log('🔍 CHECKING NFC TAG DATABASE\n');
    console.log('=' .repeat(50));
    
    const pool = new Pool({
      connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
      ssl: false
    });
    
    const client = await pool.connect();
    console.log('✅ Database connection successful!');
    
    // Check all NFC tags
    console.log('\n📋 ALL NFC TAGS IN DATABASE:');
    const allTagsResult = await client.query(`
      SELECT id, uid, bizcode, active_target_url, title, click_count
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
    `);
    
    allTagsResult.rows.forEach((tag, index) => {
      console.log(`  ${index + 1}. ${tag.uid} (${tag.bizcode})`);
      console.log(`     Target URL: ${tag.active_target_url || 'No URL set'}`);
      console.log(`     Title: ${tag.title || 'No title'}`);
      console.log(`     Click Count: ${tag.click_count || 0}`);
      console.log('');
    });
    
    // Check specific tag BZB4H8K2
    console.log('🎯 CHECKING SPECIFIC TAG BZB4H8K2:');
    const specificResult = await client.query(`
      SELECT id, uid, bizcode, active_target_url, title, click_count, created_at, updated_at
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NULL
    `, ['BZB4H8K2']);
    
    if (specificResult.rows.length > 0) {
      const tag = specificResult.rows[0];
      console.log(`✅ Found tag: ${tag.uid} (${tag.bizcode})`);
      console.log(`   ID: ${tag.id}`);
      console.log(`   Target URL: ${tag.active_target_url || 'No URL set'}`);
      console.log(`   Title: ${tag.title || 'No title'}`);
      console.log(`   Click Count: ${tag.click_count || 0}`);
      console.log(`   Created: ${tag.created_at}`);
      console.log(`   Updated: ${tag.updated_at}`);
      
      // Update the tag to redirect to Instagram
      const instagramUrl = 'https://www.instagram.com/khu_shisoni74?igsh=MTRrZTlhYTd6dHBuMw%3D%3D&utm_source=qr';
      console.log(`\n🔧 UPDATING TAG TO REDIRECT TO INSTAGRAM:`);
      console.log(`   New URL: ${instagramUrl}`);
      
      const updateResult = await client.query(`
        UPDATE app.nfc_tags 
        SET active_target_url = $1, 
            title = $2,
            updated_at = NOW()
        WHERE id = $3
        RETURNING id, uid, active_target_url, title
      `, [instagramUrl, 'Instagram Profile - khu_shisoni74', tag.id]);
      
      if (updateResult.rows.length > 0) {
        const updatedTag = updateResult.rows[0];
        console.log(`✅ Tag updated successfully!`);
        console.log(`   UID: ${updatedTag.uid}`);
        console.log(`   New Target URL: ${updatedTag.active_target_url}`);
        console.log(`   New Title: ${updatedTag.title}`);
      } else {
        console.log('❌ Failed to update tag');
      }
      
    } else {
      console.log('❌ Tag BZB4H8K2 not found in database');
    }
    
    client.release();
    await pool.end();
    
    console.log('\n🎯 NEXT STEPS:');
    console.log('1. Test the updated NFC tag');
    console.log('2. Verify it redirects to Instagram');
    console.log('3. Check if click tracking works');
    
  } catch (error) {
    console.error('❌ Database operation failed:', error.message);
  }
}

checkTagDatabase();

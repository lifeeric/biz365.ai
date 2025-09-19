const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkNfcTag() {
  try {
    console.log('🔍 Checking NFC tag BZKCWARX...');
    
    // Check if the tag exists
    const result = await pool.query(`
      SELECT id, uid, bizcode, title, description, active_target_url, target_url, 
             click_count, last_clicked, organization_id, created_at, updated_at
      FROM app.nfc_tags 
      WHERE bizcode = 'BZKCWARX' AND deleted_at IS NULL
    `);
    
    if (result.rows.length === 0) {
      console.log('❌ NFC tag BZKCWARX not found in database');
      
      // Check if there are any similar tags
      const similarResult = await pool.query(`
        SELECT bizcode, title, active_target_url, target_url
        FROM app.nfc_tags 
        WHERE bizcode ILIKE '%BZKCWARX%' AND deleted_at IS NULL
        LIMIT 5
      `);
      
      console.log('🔍 Similar tags found:', similarResult.rows);
    } else {
      const tag = result.rows[0];
      console.log('✅ NFC tag found:', {
        id: tag.id,
        uid: tag.uid,
        bizcode: tag.bizcode,
        title: tag.title,
        active_target_url: tag.active_target_url,
        target_url: tag.target_url,
        click_count: tag.click_count,
        organization_id: tag.organization_id
      });
    }
    
    // Check all NFC tags to see what's available
    const allTagsResult = await pool.query(`
      SELECT bizcode, title, active_target_url, target_url, organization_id
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    console.log('📊 Recent NFC tags:', allTagsResult.rows);
    
  } catch (error) {
    console.error('❌ Error checking NFC tag:', error);
  } finally {
    await pool.end();
  }
}

checkNfcTag();

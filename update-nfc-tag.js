const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function updateNFCTag() {
  try {
    console.log('🏷️ UPDATING NFC TAG REDIRECT\n');
    console.log('=' .repeat(50));
    
    const tagUID = 'BZX2D6G0';
    const newRedirectURL = 'https://corementors.in';
    
    // First, check if the tag exists
    console.log(`📋 Checking if tag ${tagUID} exists...`);
    const checkResult = await pool.query(`
      SELECT id, uid, bizcode, target_url, is_active, organization_id
      FROM app.nfc_tags 
      WHERE uid = $1
    `, [tagUID]);
    
    if (checkResult.rows.length === 0) {
      console.log(`❌ Tag ${tagUID} not found in database`);
      return;
    }
    
    const tag = checkResult.rows[0];
    console.log(`✅ Tag found: ${tag.uid} (${tag.bizcode})`);
    console.log(`   Current URL: ${tag.target_url || 'Not set'}`);
    console.log(`   Active: ${tag.is_active ? 'Yes' : 'No'}`);
    console.log(`   Organization ID: ${tag.organization_id}`);
    
    // Update the tag with new redirect URL
    console.log(`\n📋 Updating tag to redirect to: ${newRedirectURL}`);
    const updateResult = await pool.query(`
      UPDATE app.nfc_tags 
      SET target_url = $1, updated_at = NOW()
      WHERE uid = $2
      RETURNING uid, bizcode, target_url, is_active, updated_at
    `, [newRedirectURL, tagUID]);
    
    if (updateResult.rows.length > 0) {
      const updatedTag = updateResult.rows[0];
      console.log(`✅ Tag updated successfully!`);
      console.log(`   UID: ${updatedTag.uid}`);
      console.log(`   BizCode: ${updatedTag.bizcode}`);
      console.log(`   New URL: ${updatedTag.target_url}`);
      console.log(`   Active: ${updatedTag.is_active ? 'Yes' : 'No'}`);
      console.log(`   Updated: ${updatedTag.updated_at}`);
      
      // Test the redirect URL
      console.log(`\n🔗 Test the redirect:`);
      console.log(`   https://api.biz365.ai/nfc/r/${tagUID}`);
      console.log(`   Should redirect to: ${newRedirectURL}`);
      
    } else {
      console.log(`❌ Failed to update tag`);
    }
    
    // Verify the update
    console.log(`\n📋 Verifying update...`);
    const verifyResult = await pool.query(`
      SELECT uid, bizcode, target_url, is_active, updated_at
      FROM app.nfc_tags 
      WHERE uid = $1
    `, [tagUID]);
    
    if (verifyResult.rows.length > 0) {
      const verifiedTag = verifyResult.rows[0];
      console.log(`✅ Verification successful:`);
      console.log(`   UID: ${verifiedTag.uid}`);
      console.log(`   BizCode: ${verifiedTag.bizcode}`);
      console.log(`   Target URL: ${verifiedTag.target_url}`);
      console.log(`   Active: ${verifiedTag.is_active ? 'Yes' : 'No'}`);
      console.log(`   Updated: ${verifiedTag.updated_at}`);
    }
    
  } catch (error) {
    console.error('❌ Error updating NFC tag:', error);
  } finally {
    await pool.end();
  }
}

updateNFCTag();

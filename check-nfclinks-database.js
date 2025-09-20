/**
 * Check if nfclinks service can find the NFC tags
 */

const { Pool } = require('pg');

async function checkNfclinksDatabase() {
  console.log('🔍 Checking nfclinks Database Connection...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Check if the NFC tag exists in the database
    console.log('1️⃣ Checking NFC tag BZKTRXZL in database...');
    
    const tagResult = await pool.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        active_target_url,
        target_url,
        is_active,
        user_id,
        created_at
      FROM app.nfc_tags 
      WHERE uid = $1 AND deleted_at IS NULL
    `, ['BZKTRXZL']);
    
    if (tagResult.rows.length === 0) {
      console.log('❌ NFC tag BZKTRXZL not found in database');
      
      // Check if there are any NFC tags with similar UIDs
      const similarTagsResult = await pool.query(`
        SELECT uid, bizcode, title
        FROM app.nfc_tags 
        WHERE uid LIKE 'BZK%' AND deleted_at IS NULL
        LIMIT 5
      `);
      
      console.log('📋 Similar tags found:');
      similarTagsResult.rows.forEach(tag => {
        console.log(`   ${tag.uid} - ${tag.title}`);
      });
      
      await pool.end();
      return;
    }
    
    const nfcTag = tagResult.rows[0];
    console.log('✅ NFC tag found in database:');
    console.log(`   ID: ${nfcTag.id}`);
    console.log(`   UID: ${nfcTag.uid}`);
    console.log(`   BizCode: ${nfcTag.bizcode}`);
    console.log(`   Title: ${nfcTag.title}`);
    console.log(`   Active: ${nfcTag.is_active}`);
    console.log(`   Active Target URL: ${nfcTag.active_target_url}`);
    console.log(`   Target URL: ${nfcTag.target_url}`);
    console.log(`   User ID: ${nfcTag.user_id}`);
    
    // Check the nfclinks service configuration
    console.log('\n2️⃣ Checking nfclinks service configuration...');
    
    // The nfclinks service should be able to find this tag
    // Let's check if there might be a database connection issue
    
    // Test the exact query that nfclinks service uses
    console.log('\n3️⃣ Testing nfclinks query pattern...');
    
    const nfclinksQueryResult = await pool.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        active_target_url,
        target_url,
        is_active,
        organization_id,
        click_count,
        last_clicked,
        created_at,
        updated_at
      FROM app.nfc_tags 
      WHERE uid = $1 AND is_active = true AND deleted_at IS NULL
    `, ['BZKTRXZL']);
    
    if (nfclinksQueryResult.rows.length > 0) {
      console.log('✅ nfclinks query pattern works correctly');
      const tag = nfclinksQueryResult.rows[0];
      console.log(`   Found tag: ${tag.uid} - ${tag.title}`);
    } else {
      console.log('❌ nfclinks query pattern failed');
      console.log('   This suggests the nfclinks service might have a different database connection');
    }
    
    // Check if nfclinks service is running and accessible
    console.log('\n4️⃣ Checking nfclinks service status...');
    
    try {
      const fetch = require('node-fetch');
      const healthResponse = await fetch('https://get.biz365.ai/health', {
        method: 'GET',
        timeout: 5000
      });
      
      console.log(`   Health check status: ${healthResponse.status}`);
      
      if (healthResponse.status === 200) {
        const healthData = await healthResponse.json();
        console.log(`   Service status: ${JSON.stringify(healthData)}`);
      }
      
    } catch (healthError) {
      console.log(`   ❌ Health check failed: ${healthError.message}`);
    }
    
    await pool.end();
    
    console.log('\n🎉 nfclinks database check completed!');
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkNfclinksDatabase().catch(console.error);

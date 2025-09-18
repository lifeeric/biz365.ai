const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function checkNfcTags() {
  try {
    console.log('Checking NFC tags in database...');
    await pool.query('SELECT 1');
    console.log('✓ Database connection successful');

    // Check NFC tags table structure
    console.log('\n📋 Checking NFC tags table structure...');
    const tableInfo = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position
    `);
    
    console.log('NFC Tags Table Structure:');
    tableInfo.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
    });

    // Check existing NFC tags
    console.log('\n📊 Checking existing NFC tags...');
    const nfcTags = await pool.query(`
      SELECT 
        id, uid, bizcode, title, description, 
        active_target_url, target_url,
        is_active, click_count, created_at
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    console.log(`Found ${nfcTags.rows.length} NFC tags:`);
    nfcTags.rows.forEach((tag, index) => {
      console.log(`\n${index + 1}. UID: ${tag.uid}`);
      console.log(`   BizCode: ${tag.bizcode}`);
      console.log(`   Title: ${tag.title || 'Untitled'}`);
      console.log(`   Active URL: ${tag.active_target_url || 'None'}`);
      console.log(`   Target URL: ${tag.target_url || 'None'}`);
      console.log(`   Active: ${tag.is_active}`);
      console.log(`   Clicks: ${tag.click_count || 0}`);
      console.log(`   Created: ${tag.created_at}`);
    });

    // Check NFC redirects
    console.log('\n📈 Checking NFC redirects...');
    const redirects = await pool.query(`
      SELECT COUNT(*) as total_redirects
      FROM app.nfc_redirects
    `);
    
    console.log(`Total redirects recorded: ${redirects.rows[0].total_redirects}`);

    // Check recent redirects
    const recentRedirects = await pool.query(`
      SELECT 
        nr.resolved_url,
        nt.bizcode,
        nr.created_at
      FROM app.nfc_redirects nr
      JOIN app.nfc_tags nt ON nt.id = nr.nfc_tag_id
      ORDER BY nr.created_at DESC
      LIMIT 5
    `);
    
    console.log('\nRecent redirects:');
    recentRedirects.rows.forEach((redirect, index) => {
      console.log(`${index + 1}. ${redirect.bizcode} -> ${redirect.resolved_url} (${redirect.created_at})`);
    });

    console.log('\n✅ NFC tags check completed successfully!');

  } catch (error) {
    console.error('❌ Error checking NFC tags:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

checkNfcTags();

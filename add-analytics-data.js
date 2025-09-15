const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function addAnalyticsData() {
  try {
    console.log('📊 ADDING ANALYTICS DATA\n');
    console.log('=' .repeat(50));
    
    // Get NFC tags
    const nfcTags = await pool.query('SELECT id, uid FROM app.nfc_tags LIMIT 10');
    
    if (nfcTags.rows.length === 0) {
      console.log('❌ No NFC tags found');
      return;
    }
    
    console.log(`📋 Found ${nfcTags.rows.length} NFC tags`);
    
    // Add scan data
    let scanCount = 0;
    for (let i = 0; i < 30; i++) {
      const randomTag = nfcTags.rows[Math.floor(Math.random() * nfcTags.rows.length)];
      try {
        await pool.query(`
          INSERT INTO app.nfc_scans (nfc_tag_id, scanned_at, ip_address, user_agent) VALUES
          ($1, NOW() - INTERVAL '${i} hours', $2, $3)
        `, [
          randomTag.id,
          `192.168.1.${Math.floor(Math.random() * 255)}`,
          'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)'
        ]);
        scanCount++;
      } catch (error) {
        console.log(`⚠️  Failed to create scan for tag ${randomTag.uid}: ${error.message}`);
      }
    }
    
    console.log(`✅ Created ${scanCount} NFC scans`);
    
    // Verify data
    const totalScans = await pool.query('SELECT COUNT(*) as total FROM app.nfc_scans');
    const totalTags = await pool.query('SELECT COUNT(*) as total FROM app.nfc_tags');
    
    console.log('\n📊 FINAL SUMMARY:');
    console.log(`✅ Total NFC Tags: ${totalTags.rows[0].total}`);
    console.log(`✅ Total NFC Scans: ${totalScans.rows[0].total}`);
    
    console.log('\n🎯 Your BizTag Management dashboard should now show:');
    console.log('- Total Tags: 50');
    console.log('- Configured: 50 (all active)');
    console.log('- Pending: 0');
    console.log('- Total Clicks: 30+');
    
  } catch (error) {
    console.error('❌ Error adding analytics:', error);
  } finally {
    await pool.end();
  }
}

addAnalyticsData();

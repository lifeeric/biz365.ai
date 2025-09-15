const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkDatabaseStatus() {
  try {
    console.log('🔍 Database Connection Status Check...\n');
    
    // Check basic connection
    const timeResult = await pool.query('SELECT NOW() as current_time, version() as postgres_version');
    console.log('✅ Database Connection: ACTIVE');
    console.log(`   Time: ${timeResult.rows[0].current_time}`);
    console.log(`   Version: ${timeResult.rows[0].postgres_version.split(' ')[0]}\n`);
    
    // Check users table
    const usersResult = await pool.query('SELECT COUNT(*) as total_users FROM app.users');
    console.log('👥 Users Table:');
    console.log(`   Total Users: ${usersResult.rows[0].total_users}`);
    
    // Check admin user
    const adminResult = await pool.query(`
      SELECT email, first_name, last_name, onboarding_completed 
      FROM app.users 
      WHERE email = 'admin@biz365.ai' 
      LIMIT 1
    `);
    
    if (adminResult.rows.length > 0) {
      const admin = adminResult.rows[0];
      console.log(`   Admin User: ${admin.email} (${admin.first_name} ${admin.last_name})`);
      console.log(`   Onboarding: ${admin.onboarding_completed ? 'Completed' : 'Pending'}`);
    } else {
      console.log('   Admin User: Not found');
    }
    
    // Check NFC tags table
    const nfcResult = await pool.query('SELECT COUNT(*) as total_nfc_tags FROM app.nfc_tags');
    console.log('\n🏷️ NFC Tags Table:');
    console.log(`   Total NFC Tags: ${nfcResult.rows[0].total_nfc_tags}`);
    
    // Check active NFC tags
    const activeNfcResult = await pool.query(`
      SELECT COUNT(*) as active_tags 
      FROM app.nfc_tags 
      WHERE is_active = true
    `);
    console.log(`   Active Tags: ${activeNfcResult.rows[0].active_tags}`);
    
    // Show sample NFC tags
    const sampleTags = await pool.query(`
      SELECT uid, bizcode, target_url, is_active 
      FROM app.nfc_tags 
      ORDER BY created_at DESC 
      LIMIT 3
    `);
    
    console.log('\n📋 Sample NFC Tags:');
    sampleTags.rows.forEach((tag, index) => {
      console.log(`   ${index + 1}. ${tag.bizcode} -> ${tag.uid}`);
      console.log(`      Target: ${tag.target_url}`);
      console.log(`      Active: ${tag.is_active ? 'Yes' : 'No'}`);
    });
    
    // Check NFC scans table
    const scansResult = await pool.query('SELECT COUNT(*) as total_scans FROM app.nfc_scans');
    console.log('\n📊 NFC Scans Table:');
    console.log(`   Total Scans: ${scansResult.rows[0].total_scans}`);
    
    console.log('\n✅ Database Status: FULLY CONNECTED AND OPERATIONAL');
    
  } catch (error) {
    console.error('❌ Database Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabaseStatus();

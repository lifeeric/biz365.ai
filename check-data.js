const { pool } = require('./dist/db/database.js');

async function checkData() {
  try {
    console.log('🔍 Checking user data with organization_id...\n');
    
    // Check data statistics
    const result = await pool.query(`
      SELECT COUNT(*) as total, 
             COUNT(organization_id) as with_org_id,
             COUNT(CASE WHEN organization_id = id THEN 1 END) as org_id_equals_id
      FROM app.users
    `);
    
    console.log('📊 USER DATA STATUS:');
    console.log(`  - Total users: ${result.rows[0].total}`);
    console.log(`  - Users with organization_id: ${result.rows[0].with_org_id}`);
    console.log(`  - Users where organization_id = id: ${result.rows[0].org_id_equals_id}`);
    
    // Show sample data
    const sample = await pool.query(`
      SELECT id, email, organization_id 
      FROM app.users 
      LIMIT 3
    `);
    
    console.log('\n📋 SAMPLE DATA:');
    sample.rows.forEach(row => {
      console.log(`  - ${row.email}: org_id = ${row.organization_id}`);
    });
    
    // Check if we need to set organization_id = id
    if (result.rows[0].with_org_id < result.rows[0].total) {
      console.log('\n⚠️  Some users missing organization_id - updating...');
      await pool.query('UPDATE app.users SET organization_id = id WHERE organization_id IS NULL');
      console.log('✅ Updated organization_id for all users');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkData();

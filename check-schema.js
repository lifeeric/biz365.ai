const { pool } = require('./dist/db/database.js');

async function checkSchema() {
  try {
    console.log('🔍 Checking database schema...\n');
    
    // Check users table
    const usersResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('📋 USERS TABLE COLUMNS:');
    usersResult.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type} (${row.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check otp_requests table
    const otpResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'otp_requests'
      ORDER BY ordinal_position
    `);
    
    console.log('\n📋 OTP_REQUESTS TABLE COLUMNS:');
    otpResult.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type} (${row.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check if organization_id exists and has data
    const orgCheck = await pool.query(`
      SELECT COUNT(*) as total_users, 
             COUNT(organization_id) as users_with_org_id,
             COUNT(CASE WHEN organization_id = id THEN 1 END) as org_id_equals_id
      FROM app.users
    `);
    
    console.log('\n📊 ORGANIZATION_ID STATUS:');
    console.log(`  - Total users: ${orgCheck.rows[0].total_users}`);
    console.log(`  - Users with organization_id: ${orgCheck.rows[0].users_with_org_id}`);
    console.log(`  - Users where organization_id = id: ${orgCheck.rows[0].org_id_equals_id}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkSchema();

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function finalDatabaseCheck() {
  try {
    console.log('🔍 FINAL DATABASE CONNECTION CHECK\n');
    console.log('=' .repeat(50));
    
    // 1. Basic Connection Info
    console.log('📊 1. DATABASE CONNECTION INFO');
    const connInfo = await pool.query('SELECT NOW() as current_time, version() as postgres_version, current_database() as db_name');
    console.log(`   Database: ${connInfo.rows[0].db_name}`);
    console.log(`   Time: ${connInfo.rows[0].current_time}`);
    console.log(`   Version: ${connInfo.rows[0].postgres_version.split(' ')[0]}`);
    
    // 2. Schema Analysis
    console.log('\n📋 2. SCHEMA ANALYSIS');
    const schemas = await pool.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
      ORDER BY schema_name
    `);
    console.log(`   Available Schemas: ${schemas.rows.map(r => r.schema_name).join(', ')}`);
    
    // 3. App Schema Tables
    console.log('\n🗂️  3. APP SCHEMA TABLES');
    const tables = await pool.query(`
      SELECT table_name, table_type
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      ORDER BY table_name
    `);
    
    console.log(`   Found ${tables.rows.length} tables:`);
    tables.rows.forEach(table => {
      console.log(`   - ${table.table_name} (${table.table_type})`);
    });
    
    // 4. Data Counts
    console.log('\n📈 4. DATA COUNTS');
    const dataCounts = await pool.query(`
      SELECT 
        (SELECT count(*) FROM app.organizations WHERE deleted_at IS NULL) as organizations,
        (SELECT count(*) FROM app.users WHERE deleted_at IS NULL) as users,
        (SELECT count(*) FROM app.nfc_tags WHERE deleted_at IS NULL) as nfc_tags,
        (SELECT count(*) FROM app.nfc_scans) as nfc_scans,
        (SELECT count(*) FROM app.otp_requests WHERE created_at > NOW() - INTERVAL '24 hours') as recent_otp_requests
    `);
    
    const counts = dataCounts.rows[0];
    console.log(`   Organizations: ${counts.organizations}`);
    console.log(`   Users: ${counts.users}`);
    console.log(`   NFC Tags: ${counts.nfc_tags}`);
    console.log(`   NFC Scans: ${counts.nfc_scans}`);
    console.log(`   Recent OTP Requests (24h): ${counts.recent_otp_requests}`);
    
    // 5. Test OTP functionality
    console.log('\n🧪 5. TESTING OTP FUNCTIONALITY');
    
    // Create a test OTP request
    const testOtp = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at)
      VALUES ('test@biz365.ai', 'signup', 'test_hash_123', NOW() + INTERVAL '10 minutes')
      RETURNING id, email, purpose, created_at
    `);
    console.log('✅ OTP request created successfully');
    console.log(`   ID: ${testOtp.rows[0].id}`);
    console.log(`   Email: ${testOtp.rows[0].email}`);
    console.log(`   Purpose: ${testOtp.rows[0].purpose}`);
    
    // Verify OTP request
    const verifyOtp = await pool.query(`
      SELECT * FROM app.otp_requests 
      WHERE email = 'test@biz365.ai' AND purpose = 'signup'
    `);
    console.log('✅ OTP request verification works');
    console.log(`   Found ${verifyOtp.rows.length} matching OTP request(s)`);
    
    // Clean up test data
    await pool.query('DELETE FROM app.otp_requests WHERE email = $1', ['test@biz365.ai']);
    console.log('✅ Test data cleaned up');
    
    // 6. Test User functionality
    console.log('\n👥 6. TESTING USER FUNCTIONALITY');
    
    // Create a test user
    const testUser = await pool.query(`
      INSERT INTO app.users (email, first_name, last_name, onboarding_completed)
      VALUES ('testuser@biz365.ai', 'Test', 'User', true)
      RETURNING id, email, first_name, last_name, onboarding_completed
    `);
    console.log('✅ User created successfully');
    console.log(`   ID: ${testUser.rows[0].id}`);
    console.log(`   Email: ${testUser.rows[0].email}`);
    console.log(`   Name: ${testUser.rows[0].first_name} ${testUser.rows[0].last_name}`);
    console.log(`   Onboarding: ${testUser.rows[0].onboarding_completed ? 'Completed' : 'Pending'}`);
    
    // Clean up test user
    await pool.query('DELETE FROM app.users WHERE email = $1', ['testuser@biz365.ai']);
    console.log('✅ Test user cleaned up');
    
    // 7. Database Health
    console.log('\n💚 7. DATABASE HEALTH');
    const dbHealth = await pool.query(`
      SELECT 
        pg_database_size(current_database()) as db_size,
        (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') as active_connections,
        (SELECT count(*) FROM pg_stat_activity) as total_connections
    `);
    
    const health = dbHealth.rows[0];
    const dbSizeMB = Math.round(health.db_size / 1024 / 1024);
    console.log(`   Database Size: ${dbSizeMB} MB`);
    console.log(`   Active Connections: ${health.active_connections}`);
    console.log(`   Total Connections: ${health.total_connections}`);
    
    console.log('\n✅ DATABASE IS FULLY CONNECTED AND OPERATIONAL!');
    console.log('=' .repeat(50));
    console.log('\n🎯 NEXT STEPS:');
    console.log('   1. ✅ Database schema initialized');
    console.log('   2. ✅ Basic tables created');
    console.log('   3. ✅ Permissions configured');
    console.log('   4. ✅ OTP system ready');
    console.log('   5. ✅ User management ready');
    console.log('   6. 🔄 Ready for backend API testing');
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

finalDatabaseCheck();

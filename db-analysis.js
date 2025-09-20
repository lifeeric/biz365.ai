const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function analyzeDatabase() {
  try {
    console.log('🔍 COMPREHENSIVE DATABASE ANALYSIS\n');
    console.log('=' .repeat(50));
    
    // 1. Basic Connection Info
    console.log('\n📊 1. DATABASE CONNECTION INFO');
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
    
    if (tables.rows.length > 0) {
      console.log(`   Found ${tables.rows.length} tables:`);
      tables.rows.forEach(table => {
        console.log(`   - ${table.table_name} (${table.table_type})`);
      });
    } else {
      console.log('   No tables found in app schema');
    }
    
    // 4. Data Counts
    console.log('\n📈 4. DATA COUNTS');
    const dataCounts = await pool.query(`
      SELECT 
        (SELECT count(*) FROM app.organizations WHERE deleted_at IS NULL) as organizations,
        (SELECT count(*) FROM app.users WHERE deleted_at IS NULL) as users,
        (SELECT count(*) FROM app.stores WHERE deleted_at IS NULL) as stores,
        (SELECT count(*) FROM app.nfc_tags WHERE deleted_at IS NULL) as nfc_tags,
        (SELECT count(*) FROM app.campaigns WHERE deleted_at IS NULL) as campaigns,
        (SELECT count(*) FROM app.otp_requests WHERE created_at > NOW() - INTERVAL '24 hours') as recent_otp_requests
    `);
    
    const counts = dataCounts.rows[0];
    console.log(`   Organizations: ${counts.organizations}`);
    console.log(`   Users: ${counts.users}`);
    console.log(`   Stores: ${counts.stores}`);
    console.log(`   NFC Tags: ${counts.nfc_tags}`);
    console.log(`   Campaigns: ${counts.campaigns}`);
    console.log(`   Recent OTP Requests (24h): ${counts.recent_otp_requests}`);
    
    // 5. User Analysis
    console.log('\n👥 5. USER ANALYSIS');
    const userStats = await pool.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN onboarding_completed = true THEN 1 END) as completed_onboarding,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_users,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '7 days' THEN 1 END) as new_users_7d
      FROM app.users
    `);
    
    const userStatsData = userStats.rows[0];
    console.log(`   Total Users: ${userStatsData.total_users}`);
    console.log(`   Completed Onboarding: ${userStatsData.completed_onboarding}`);
    console.log(`   Active Users: ${userStatsData.active_users}`);
    console.log(`   New Users (7 days): ${userStatsData.new_users_7d}`);
    
    // 6. NFC Tags Analysis
    console.log('\n🏷️  6. NFC TAGS ANALYSIS');
    const nfcStats = await pool.query(`
      SELECT 
        COUNT(*) as total_tags,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_tags,
        COUNT(CASE WHEN target_url IS NOT NULL AND target_url != '' THEN 1 END) as configured_tags,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '7 days' THEN 1 END) as new_tags_7d
      FROM app.nfc_tags
    `);
    
    const nfcStatsData = nfcStats.rows[0];
    console.log(`   Total Tags: ${nfcStatsData.total_tags}`);
    console.log(`   Active Tags: ${nfcStatsData.active_tags}`);
    console.log(`   Configured Tags: ${nfcStatsData.configured_tags}`);
    console.log(`   New Tags (7 days): ${nfcStatsData.new_tags_7d}`);
    
    // 7. Recent Activity
    console.log('\n📊 7. RECENT ACTIVITY');
    const recentActivity = await pool.query(`
      SELECT 
        'otp_requests' as activity_type,
        COUNT(*) as count,
        MAX(created_at) as last_activity
      FROM app.otp_requests 
      WHERE created_at > NOW() - INTERVAL '24 hours'
      UNION ALL
      SELECT 
        'nfc_scans' as activity_type,
        COUNT(*) as count,
        MAX(occurred_at) as last_activity
      FROM app.nfc_scans 
      WHERE occurred_at > NOW() - INTERVAL '24 hours'
    `);
    
    if (recentActivity.rows.length > 0) {
      recentActivity.rows.forEach(activity => {
        console.log(`   ${activity.activity_type}: ${activity.count} (last: ${activity.last_activity})`);
      });
    } else {
      console.log('   No recent activity in the last 24 hours');
    }
    
    // 8. Database Health
    console.log('\n💚 8. DATABASE HEALTH');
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
    
    console.log('\n✅ DATABASE ANALYSIS COMPLETED SUCCESSFULLY');
    console.log('=' .repeat(50));
    
  } catch (error) {
    console.error('❌ Database Analysis Failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

analyzeDatabase();

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function optimizeDatabase() {
  try {
    console.log('🚀 Database Performance Optimization...\n');
    
    // 1. Create essential indexes for faster queries
    console.log('1️⃣ Creating performance indexes...');
    
    const indexes = [
      // Users table indexes
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email ON app.users(email)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON app.users(created_at)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_onboarding_completed ON app.users(onboarding_completed)",
      
      // NFC tags indexes
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_uid ON app.nfc_tags(uid)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_bizcode ON app.nfc_tags(bizcode)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_is_active ON app.nfc_tags(is_active)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_tags_created_at ON app.nfc_tags(created_at)",
      
      // NFC scans indexes
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_scans_tag_id ON app.nfc_scans(nfc_tag_id)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_nfc_scans_timestamp ON app.nfc_scans(scan_timestamp)",
      
      // Onboarding steps indexes
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_onboarding_user_id ON app.user_onboarding_steps(user_id)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_onboarding_step_name ON app.user_onboarding_steps(step_name)",
      
      // OTP requests indexes
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_email ON app.otp_requests(email)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_expires_at ON app.otp_requests(expires_at)",
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_created_at ON app.otp_requests(created_at)"
    ];
    
    for (const indexQuery of indexes) {
      try {
        await pool.query(indexQuery);
        console.log(`   ✅ Created index: ${indexQuery.split('idx_')[1].split(' ON')[0]}`);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`   ⚠️ Index already exists: ${indexQuery.split('idx_')[1].split(' ON')[0]}`);
        } else {
          console.log(`   ❌ Error creating index: ${error.message}`);
        }
      }
    }
    
    // 2. Analyze tables for better query planning
    console.log('\n2️⃣ Analyzing tables for query optimization...');
    const tables = ['users', 'nfc_tags', 'nfc_scans', 'user_onboarding_steps', 'otp_requests'];
    
    for (const table of tables) {
      try {
        await pool.query(`ANALYZE app.${table}`);
        console.log(`   ✅ Analyzed app.${table}`);
      } catch (error) {
        console.log(`   ❌ Error analyzing app.${table}: ${error.message}`);
      }
    }
    
    // 3. Test query performance
    console.log('\n3️⃣ Testing optimized query performance...');
    
    const testQueries = [
      {
        name: 'User by email lookup',
        query: "SELECT * FROM app.users WHERE email = 'admin@biz365.ai'"
      },
      {
        name: 'Active NFC tags count',
        query: 'SELECT COUNT(*) FROM app.nfc_tags WHERE is_active = true'
      },
      {
        name: 'NFC tag by UID lookup',
        query: "SELECT * FROM app.nfc_tags WHERE uid = 'BZBUKT6U'"
      },
      {
        name: 'User onboarding data',
        query: `
          SELECT u.*, o.step_data 
          FROM app.users u 
          LEFT JOIN app.user_onboarding_steps o ON u.id = o.user_id 
          WHERE u.email = 'admin@biz365.ai'
        `
      }
    ];
    
    for (const test of testQueries) {
      const startTime = Date.now();
      await pool.query(test.query);
      const queryTime = Date.now() - startTime;
      console.log(`   ${test.name}: ${queryTime}ms`);
    }
    
    // 4. Check current indexes
    console.log('\n4️⃣ Current database indexes:');
    const currentIndexes = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        indexname,
        indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app'
      ORDER BY tablename, indexname
    `);
    
    console.log('📋 Indexes created:');
    currentIndexes.rows.forEach(idx => {
      console.log(`   ${idx.tablename}.${idx.indexname}`);
    });
    
    console.log('\n✅ Database optimization complete!');
    console.log('🚀 Performance should be significantly improved now.');
    
  } catch (error) {
    console.error('❌ Optimization Error:', error.message);
  } finally {
    await pool.end();
  }
}

optimizeDatabase();

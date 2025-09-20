const { Pool } = require('pg');

// Connect as postgres user (superuser)
const pool = new Pool({
  connectionString: 'postgresql://postgres:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function initializeSimpleTables() {
  try {
    console.log('🚀 INITIALIZING DATABASE WITH SIMPLE TABLES\n');
    console.log('=' .repeat(50));
    
    // Test connection
    console.log('🔌 Testing connection as postgres user...');
    const connTest = await pool.query('SELECT current_user, current_database()');
    console.log(`✅ Connected as: ${connTest.rows[0].current_user}`);
    console.log(`✅ Database: ${connTest.rows[0].current_database}`);
    
    // Step 1: Create app schema
    console.log('\n📋 Step 1: Creating app schema...');
    await pool.query('CREATE SCHEMA IF NOT EXISTS app');
    console.log('✅ App schema created');
    
    // Step 2: Grant permissions to biz365_user
    console.log('📋 Step 2: Granting permissions to biz365_user...');
    await pool.query('GRANT USAGE ON SCHEMA app TO biz365_user');
    await pool.query('GRANT CREATE ON SCHEMA app TO biz365_user');
    console.log('✅ Permissions granted to biz365_user');
    
    // Step 3: Create users table (simplified)
    console.log('📋 Step 3: Creating users table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        mobile VARCHAR(20),
        country_code VARCHAR(10),
        password_hash VARCHAR(255),
        email_verified_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        last_login_at TIMESTAMP WITH TIME ZONE,
        deleted_at TIMESTAMP WITH TIME ZONE,
        onboarding_completed BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE
      )
    `);
    console.log('✅ Users table created');
    
    // Step 4: Create otp_requests table
    console.log('📋 Step 4: Creating OTP requests table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.otp_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) NOT NULL,
        purpose VARCHAR(50) NOT NULL DEFAULT 'login',
        otp_hash VARCHAR(255) NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 5,
        verified_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ OTP requests table created');
    
    // Step 5: Create organizations table
    console.log('📋 Step 5: Creating organizations table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.organizations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        is_demo BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        deleted_at TIMESTAMP WITH TIME ZONE
      )
    `);
    console.log('✅ Organizations table created');
    
    // Step 6: Create NFC tags table
    console.log('📋 Step 6: Creating NFC tags table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.nfc_tags (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        uid VARCHAR(50) UNIQUE NOT NULL,
        bizcode VARCHAR(20) UNIQUE NOT NULL,
        target_url TEXT,
        organization_id UUID REFERENCES app.organizations(id),
        is_active BOOLEAN DEFAULT TRUE,
        last_provisioned_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        deleted_at TIMESTAMP WITH TIME ZONE
      )
    `);
    console.log('✅ NFC tags table created');
    
    // Step 7: Create NFC scans table
    console.log('📋 Step 7: Creating NFC scans table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.nfc_scans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nfc_tag_id UUID REFERENCES app.nfc_tags(id),
        scanned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        ip_address INET,
        user_agent TEXT,
        referer TEXT,
        occurred_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ NFC scans table created');
    
    // Step 8: Create basic indexes
    console.log('📋 Step 8: Creating indexes...');
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_users_email ON app.users(email)',
      'CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users(deleted_at)',
      'CREATE INDEX IF NOT EXISTS idx_otp_requests_email_purpose ON app.otp_requests(email, purpose)',
      'CREATE INDEX IF NOT EXISTS idx_otp_requests_expires_at ON app.otp_requests(expires_at)',
      'CREATE INDEX IF NOT EXISTS idx_nfc_tags_uid ON app.nfc_tags(uid)',
      'CREATE INDEX IF NOT EXISTS idx_nfc_tags_bizcode ON app.nfc_tags(bizcode)',
      'CREATE INDEX IF NOT EXISTS idx_nfc_tags_active ON app.nfc_tags(is_active)'
    ];
    
    for (const indexSQL of indexes) {
      await pool.query(indexSQL);
    }
    console.log('✅ Indexes created');
    
    // Step 9: Grant table permissions to biz365_user
    console.log('📋 Step 9: Granting table permissions to biz365_user...');
    const tables = ['users', 'otp_requests', 'organizations', 'nfc_tags', 'nfc_scans'];
    for (const table of tables) {
      await pool.query(`GRANT ALL PRIVILEGES ON app.${table} TO biz365_user`);
    }
    console.log('✅ Table permissions granted to biz365_user');
    
    // Step 10: Verify setup
    console.log('\n🔍 Verifying database setup...');
    
    const tablesCheck = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      ORDER BY table_name
    `);
    
    console.log(`✅ Database initialized with ${tablesCheck.rows.length} tables:`);
    tablesCheck.rows.forEach(table => {
      console.log(`   - ${table.table_name}`);
    });
    
    // Test with biz365_user
    console.log('\n🧪 Testing with biz365_user...');
    const biz365Pool = new Pool({
      connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
      ssl: false
    });
    
    try {
      const testQuery = await biz365Pool.query('SELECT COUNT(*) as count FROM app.users');
      console.log(`✅ biz365_user can access tables: ${testQuery.rows[0].count} users`);
      
      // Test OTP request creation
      const testOtp = await biz365Pool.query(`
        INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at)
        VALUES ('test@example.com', 'test', 'test_hash', NOW() + INTERVAL '10 minutes')
        RETURNING id
      `);
      console.log('✅ biz365_user can create OTP requests');
      
      // Clean up test data
      await biz365Pool.query('DELETE FROM app.otp_requests WHERE email = $1', ['test@example.com']);
      console.log('✅ Test data cleaned up');
      
    } finally {
      await biz365Pool.end();
    }
    
    console.log('\n🎉 DATABASE INITIALIZATION COMPLETED SUCCESSFULLY!');
    console.log('=' .repeat(50));
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    console.error('   Error Code:', error.code);
  } finally {
    await pool.end();
  }
}

initializeSimpleTables();

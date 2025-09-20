/**
 * Create oauth_errors table for OAuth error logging
 */

const { Pool } = require('pg');

async function createOAuthErrorsTable() {
  console.log('🔧 Creating oauth_errors table...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Create oauth_errors table
    console.log('1️⃣ Creating oauth_errors table...');
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app.oauth_errors (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        provider VARCHAR(20) NOT NULL,
        error_code VARCHAR(50) NOT NULL,
        error_description TEXT,
        user_email VARCHAR(255),
        organization_name VARCHAR(255),
        request_data JSONB,
        response_data JSONB,
        resolved BOOLEAN DEFAULT FALSE,
        resolved_at TIMESTAMP WITH TIME ZONE,
        resolved_by UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    
    console.log('✅ oauth_errors table created');
    
    // Create indexes for better performance
    console.log('\n2️⃣ Creating indexes...');
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_oauth_errors_provider ON app.oauth_errors(provider)
    `);
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_oauth_errors_error_code ON app.oauth_errors(error_code)
    `);
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_oauth_errors_created_at ON app.oauth_errors(created_at)
    `);
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_oauth_errors_resolved ON app.oauth_errors(resolved)
    `);
    
    console.log('✅ Indexes created');
    
    // Test the table
    console.log('\n3️⃣ Testing table...');
    
    const testResult = await pool.query(`
      SELECT COUNT(*) as count FROM app.oauth_errors
    `);
    
    console.log(`✅ Table test successful - ${testResult.rows[0].count} records`);
    
    await pool.end();
    
    console.log('\n🎉 oauth_errors table setup completed!');
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    await pool.end();
  }
}

createOAuthErrorsTable().catch(console.error);

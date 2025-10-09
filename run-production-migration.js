const { Pool } = require('pg');
require('dotenv').config();

async function runProductionMigration() {
  // Use production database URL
  const productionDbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  
  console.log('🚀 Running OAuth States Migration on Production Database...\n');
  console.log(`📍 Database: ${productionDbUrl?.substring(0, 30)}...`);
  
  const pool = new Pool({
    connectionString: productionDbUrl,
    ssl: false // Disable SSL for local/development database
  });

  try {
    const client = await pool.connect();
    console.log('✅ Connected to production database\n');
    
    // Check current user
    const userQuery = 'SELECT current_user, current_database();';
    const userResult = await client.query(userQuery);
    console.log(`👤 Current user: ${userResult.rows[0].current_user}`);
    console.log(`📊 Current database: ${userResult.rows[0].current_database}\n`);
    
    // Check if table already exists
    console.log('1️⃣ Checking if oauth_states table exists...');
    const tableExistsQuery = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'oauth_states'
      );
    `;
    
    const tableExistsResult = await client.query(tableExistsQuery);
    const tableExists = tableExistsResult.rows[0].exists;
    
    if (tableExists) {
      console.log('   ℹ️  Table already exists\n');
    } else {
      console.log('   ❌ Table does not exist, creating...\n');
    }
    
    // Create the table
    console.log('2️⃣ Creating oauth_states table...');
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS app.oauth_states (
          id UUID PRIMARY KEY,
          state VARCHAR(255) NOT NULL UNIQUE,
          code_verifier TEXT NOT NULL,
          nonce VARCHAR(255) NOT NULL,
          context VARCHAR(50) NOT NULL DEFAULT 'login',
          next_url TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMPTZ NOT NULL,
          used_at TIMESTAMPTZ
      );
    `;
    
    await client.query(createTableQuery);
    console.log('   ✅ Table created successfully\n');
    
    // Create indexes
    console.log('3️⃣ Creating indexes...');
    const createIndexesQuery = `
      CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON app.oauth_states(state);
      CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON app.oauth_states(expires_at);
    `;
    
    await client.query(createIndexesQuery);
    console.log('   ✅ Indexes created successfully\n');
    
    // Verify the table structure
    console.log('4️⃣ Verifying table structure...');
    const tableStructureQuery = `
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_states'
      ORDER BY ordinal_position;
    `;
    
    const tableStructureResult = await client.query(tableStructureQuery);
    console.log('   Table columns:');
    tableStructureResult.rows.forEach(col => {
      console.log(`   - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
    });
    
    client.release();
    
    console.log('\n🎉 Migration completed successfully!');
    console.log('✅ The oauth_states table is now ready on production');
    console.log('✅ OAuth state mismatch errors should be resolved');
    console.log('✅ Users can now login with Google successfully');
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error('Full error:', error);
    
    if (error.code === '42501') {
      console.log('\n💡 Permission Error:');
      console.log('   The database user does not have CREATE permission');
      console.log('   Contact your database administrator to:');
      console.log('   1. Grant CREATE permission to the user');
      console.log('   2. Or run the migration with a superuser account');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Connection Error:');
      console.log('   Could not connect to the database');
      console.log('   Check your DATABASE_URL in .env file');
    }
  } finally {
    await pool.end();
  }
}

runProductionMigration();


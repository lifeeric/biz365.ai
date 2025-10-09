const { Pool } = require('pg');
require('dotenv').config();

async function checkPermissionsAndCreateTable() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    console.log('🔍 Checking database permissions and creating table...\n');
    
    const client = await pool.connect();
    
    // Check current user and permissions
    const userQuery = 'SELECT current_user, current_database();';
    const userResult = await client.query(userQuery);
    console.log(`Current user: ${userResult.rows[0].current_user}`);
    console.log(`Current database: ${userResult.rows[0].current_database}`);
    
    // Check if table exists
    const tableExistsQuery = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' AND table_name = 'oauth_states'
      );
    `;
    
    const tableExistsResult = await client.query(tableExistsQuery);
    console.log(`OAuth states table exists: ${tableExistsResult.rows[0].exists}`);
    
    if (!tableExistsResult.rows[0].exists) {
      console.log('\n🔧 Table does not exist, trying to create it...');
      
      // Try creating in public schema instead
      const createInPublicQuery = `
        CREATE TABLE IF NOT EXISTS public.oauth_states (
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
      
      try {
        await client.query(createInPublicQuery);
        console.log('✅ OAuth states table created in public schema');
        
        // Create indexes
        await client.query(`
          CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON public.oauth_states(state);
          CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON public.oauth_states(expires_at);
        `);
        console.log('✅ Indexes created');
        
      } catch (createError) {
        console.error('❌ Failed to create table:', createError.message);
        console.log('\n💡 Solution: The database user needs CREATE permissions');
        console.log('   Contact your database administrator to grant CREATE permissions');
        console.log('   Or run the migration manually with a user that has CREATE permissions');
      }
    } else {
      console.log('✅ OAuth states table already exists');
    }
    
    client.release();
    
  } catch (error) {
    console.error('❌ Permission check failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkPermissionsAndCreateTable();

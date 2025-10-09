const { Pool } = require('pg');
require('dotenv').config();

async function runOAuthStatesMigration() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    console.log('🔧 Running OAuth states migration...\n');
    
    const client = await pool.connect();
    
    // Create the table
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
    console.log('✅ OAuth states table created/verified');
    
    // Create indexes
    const createIndexesQuery = `
      CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON app.oauth_states(state);
      CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON app.oauth_states(expires_at);
    `;
    
    await client.query(createIndexesQuery);
    console.log('✅ Indexes created/verified');
    
    // Test insertion
    const testInsertQuery = `
      INSERT INTO app.oauth_states (id, state, code_verifier, nonce, context, next_url, created_at, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW() + INTERVAL '10 minutes')
      ON CONFLICT (state) DO NOTHING
      RETURNING id;
    `;
    
    const testState = 'test-state-' + Date.now();
    const testResult = await client.query(testInsertQuery, [
      'test-id-' + Date.now(),
      testState,
      'test-code-verifier',
      'test-nonce',
      'test',
      null
    ]);
    
    if (testResult.rows.length > 0) {
      console.log('✅ Test insertion successful');
      
      // Clean up test data
      await client.query('DELETE FROM app.oauth_states WHERE state = $1', [testState]);
      console.log('✅ Test data cleaned up');
    } else {
      console.log('ℹ️ Test insertion skipped (conflict)');
    }
    
    client.release();
    console.log('\n✅ Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

runOAuthStatesMigration();

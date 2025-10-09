const { Pool } = require('pg');
require('dotenv').config();

async function checkOAuthStates() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    console.log('🔍 Checking OAuth states in database...\n');
    
    const client = await pool.connect();
    
    // Check if oauth_states table exists and has data
    const statesQuery = `
      SELECT id, state, context, created_at, expires_at, used_at
      FROM app.oauth_states 
      ORDER BY created_at DESC 
      LIMIT 5;
    `;
    
    const statesResult = await client.query(statesQuery);
    
    if (statesResult.rows.length > 0) {
      console.log('✅ OAuth states found in database:');
      statesResult.rows.forEach((state, index) => {
        console.log(`   ${index + 1}. State: ${state.state.substring(0, 10)}...`);
        console.log(`      Context: ${state.context}`);
        console.log(`      Created: ${state.created_at}`);
        console.log(`      Expires: ${state.expires_at}`);
        console.log(`      Used: ${state.used_at || 'Not used'}`);
        console.log('');
      });
    } else {
      console.log('ℹ️ No OAuth states found in database yet');
    }
    
    // Check table structure
    console.log('📋 OAuth states table structure:');
    const tableQuery = `
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_states'
      ORDER BY ordinal_position;
    `;
    
    const tableResult = await client.query(tableQuery);
    tableResult.rows.forEach(col => {
      console.log(`   - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
    });
    
    client.release();
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkOAuthStates();

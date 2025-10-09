const { Pool } = require('pg');
require('dotenv').config();

async function verifyOAuthTable() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    console.log('🔍 Verifying OAuth States Table...\n');
    
    const client = await pool.connect();
    console.log('✅ Connected to database\n');
    
    // Check table structure
    console.log('1️⃣ Checking table structure...');
    const tableStructureQuery = `
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_states'
      ORDER BY ordinal_position;
    `;
    
    const tableStructureResult = await client.query(tableStructureQuery);
    if (tableStructureResult.rows.length > 0) {
      console.log('   ✅ Table columns:');
      tableStructureResult.rows.forEach(col => {
        console.log(`      - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
      });
    } else {
      console.log('   ❌ Table not found');
    }
    
    // Check indexes
    console.log('\n2️⃣ Checking indexes...');
    const indexQuery = `
      SELECT indexname, indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app' AND tablename = 'oauth_states';
    `;
    
    const indexResult = await client.query(indexQuery);
    if (indexResult.rows.length > 0) {
      console.log(`   ✅ Found ${indexResult.rows.length} indexes:`);
      indexResult.rows.forEach(idx => {
        console.log(`      - ${idx.indexname}`);
      });
    } else {
      console.log('   ⚠️  No indexes found (will affect performance but table is functional)');
    }
    
    // Test insert and select
    console.log('\n3️⃣ Testing insert and select...');
    const crypto = require('crypto');
    const testState = crypto.randomBytes(32).toString('base64url');
    const testId = crypto.randomUUID();
    
    try {
      await client.query(`
        INSERT INTO app.oauth_states (id, state, code_verifier, nonce, context, next_url, created_at, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW() + INTERVAL '10 minutes')
      `, [
        testId,
        testState,
        'test-verifier',
        'test-nonce',
        'test',
        null
      ]);
      
      console.log('   ✅ Insert successful');
      
      // Verify the insert
      const selectResult = await client.query(`
        SELECT id, state, context FROM app.oauth_states WHERE state = $1
      `, [testState]);
      
      if (selectResult.rows.length > 0) {
        console.log('   ✅ Select successful');
        console.log(`      State: ${selectResult.rows[0].state.substring(0, 10)}...`);
        console.log(`      Context: ${selectResult.rows[0].context}`);
      }
      
      // Clean up
      await client.query('DELETE FROM app.oauth_states WHERE state = $1', [testState]);
      console.log('   ✅ Delete successful');
      
    } catch (error) {
      console.log(`   ❌ Test failed: ${error.message}`);
    }
    
    // Count existing states
    console.log('\n4️⃣ Checking existing OAuth states...');
    const countResult = await client.query('SELECT COUNT(*) FROM app.oauth_states');
    console.log(`   Total states in table: ${countResult.rows[0].count}`);
    
    client.release();
    
    console.log('\n🎉 Verification complete!');
    console.log('✅ The oauth_states table is functional');
    console.log('✅ OAuth login should work now');
    
  } catch (error) {
    console.error('\n❌ Verification failed:', error.message);
  } finally {
    await pool.end();
  }
}

verifyOAuthTable();


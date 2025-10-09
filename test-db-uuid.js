const { Pool } = require('pg');
const crypto = require('crypto');
require('dotenv').config();

async function testDatabaseInsertionWithProperUUID() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    console.log('🧪 Testing database insertion with proper UUID...\n');
    
    const client = await pool.connect();
    
    // Generate proper UUID and test data
    const testState = crypto.randomBytes(32).toString('base64url');
    const testId = crypto.randomUUID();
    const testCodeVerifier = crypto.randomBytes(32).toString('base64url');
    const testNonce = crypto.randomBytes(16).toString('base64url');
    
    console.log('1️⃣ Generated test data:');
    console.log(`   State: ${testState.substring(0, 10)}...`);
    console.log(`   ID: ${testId}`);
    console.log(`   Code verifier: ${testCodeVerifier.substring(0, 10)}...`);
    console.log(`   Nonce: ${testNonce.substring(0, 10)}...`);
    
    const insertQuery = `
      INSERT INTO app.oauth_states (id, state, code_verifier, nonce, context, next_url, created_at, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW() + INTERVAL '10 minutes')
    `;
    
    try {
      const result = await client.query(insertQuery, [
        testId,
        testState,
        testCodeVerifier,
        testNonce,
        'test',
        null
      ]);
      
      console.log('✅ Database insertion successful!');
      console.log(`   Rows affected: ${result.rowCount}`);
      
      // Verify the insertion
      const verifyQuery = `
        SELECT id, state, context, created_at, expires_at
        FROM app.oauth_states 
        WHERE state = $1;
      `;
      
      const verifyResult = await client.query(verifyQuery, [testState]);
      
      if (verifyResult.rows.length > 0) {
        console.log('✅ Verification successful!');
        console.log(`   Stored state: ${verifyResult.rows[0].state}`);
        console.log(`   Stored context: ${verifyResult.rows[0].context}`);
        console.log(`   Stored created_at: ${verifyResult.rows[0].created_at}`);
      } else {
        console.log('❌ Verification failed - state not found');
      }
      
      // Clean up
      await client.query('DELETE FROM app.oauth_states WHERE state = $1', [testState]);
      console.log('✅ Test data cleaned up');
      
    } catch (insertError) {
      console.error('❌ Database insertion failed:', insertError.message);
      console.error('   Error code:', insertError.code);
      console.error('   Error detail:', insertError.detail);
      console.error('   Error hint:', insertError.hint);
      
      if (insertError.code === '42501') {
        console.log('\n💡 Permission error detected!');
        console.log('   The database user does not have INSERT permission on app.oauth_states');
        console.log('   Solution: Grant INSERT permission to biz365_user on app.oauth_states table');
      } else if (insertError.code === '23505') {
        console.log('\n💡 Unique constraint violation detected!');
        console.log('   The state already exists in the database');
        console.log('   Solution: Use ON CONFLICT DO NOTHING or generate unique states');
      }
    }
    
    client.release();
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testDatabaseInsertionWithProperUUID();

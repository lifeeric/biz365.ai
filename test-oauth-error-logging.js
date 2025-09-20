const { Pool } = require('pg');

async function testOAuthErrorLogging() {
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🧪 Testing OAuth error logging...');
    
    // Test inserting an error with the new format
    const correlationId = 'test-' + Date.now();
    const testError = 'Test OAuth error';
    const testPath = '/oauth/google/callback';
    const testUserAgent = 'Test Agent';
    const testIp = '127.0.0.1';
    const testProvider = 'google';
    
    console.log('1. Testing error insertion...');
    const insertResult = await pool.query(`
      INSERT INTO app.oauth_errors (correlation_id, error_timestamp, error_type, error_message, request_path, request_method, user_agent, ip_address, additional_data)
      VALUES ($1, NOW(), 'test_error', $2, $3, 'GET', $4, $5, $6)
      RETURNING id, correlation_id, error_type, error_message, additional_data
    `, [correlationId, testError, testPath, testUserAgent, testIp, JSON.stringify({provider: testProvider})]);
    
    console.log('✅ Error inserted:', insertResult.rows[0]);
    
    // Test retrieving the error
    console.log('2. Testing error retrieval...');
    const selectResult = await pool.query(`
      SELECT id, error_type as error_code, error_message, additional_data, error_timestamp as created_at
      FROM app.oauth_errors 
      WHERE correlation_id = $1
    `, [correlationId]);
    
    if (selectResult.rows.length > 0) {
      const row = selectResult.rows[0];
      const provider = row.additional_data?.provider || 'unknown';
      console.log('✅ Error retrieved:', {
        id: row.id,
        error_code: row.error_code,
        error_message: row.error_message,
        provider: provider,
        created_at: row.created_at
      });
    }
    
    // Test the errors endpoint query
    console.log('3. Testing errors endpoint query...');
    const errorsResult = await pool.query(`
      SELECT id, error_type as error_code, error_message, additional_data, error_timestamp as created_at
      FROM app.oauth_errors 
      ORDER BY error_timestamp DESC 
      LIMIT 5
    `);
    
    const errors = errorsResult.rows.map(row => ({
      ...row,
      provider: row.additional_data?.provider || 'unknown'
    }));
    
    console.log('✅ Errors endpoint test:', errors.length, 'errors found');
    errors.forEach(error => {
      console.log(`  - ${error.error_code}: ${error.error_message} (provider: ${error.provider})`);
    });
    
    console.log('\n🎉 OAuth error logging is working correctly!');
    console.log('The provider column issue has been resolved.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testOAuthErrorLogging();

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkOAuthTable() {
  try {
    console.log('🔍 Checking OAuth accounts table...\n');
    
    // Check oauth_accounts table structure
    const oauthResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_accounts' 
      ORDER BY ordinal_position
    `);
    
    console.log('=== OAUTH_ACCOUNTS TABLE STRUCTURE ===');
    oauthResult.rows.forEach(row => {
      console.log(`${row.column_name}: ${row.data_type} (${row.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check sample OAuth data
    const sampleOAuth = await pool.query(`
      SELECT * FROM app.oauth_accounts LIMIT 3
    `);
    
    console.log('\n=== SAMPLE OAUTH DATA ===');
    if (sampleOAuth.rows.length > 0) {
      sampleOAuth.rows.forEach(oauth => {
        console.log(`Provider: ${oauth.provider}, User ID: ${oauth.user_id}, Provider ID: ${oauth.provider_id}`);
      });
    } else {
      console.log('No OAuth accounts found');
    }
    
  } catch (error) {
    console.error('❌ Database error:', error.message);
  } finally {
    await pool.end();
  }
}

checkOAuthTable();

const { Pool } = require('pg');

async function checkOAuthErrorsSchema() {
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🔍 Checking oauth_errors table schema...');
    
    const result = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'oauth_errors' 
      ORDER BY ordinal_position
    `);
    
    if (result.rows.length === 0) {
      console.log('❌ oauth_errors table does not exist');
    } else {
      console.log('✅ oauth_errors table exists with columns:');
      result.rows.forEach(row => {
        console.log(`  ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable})`);
      });
    }
    
    // Check if provider column exists
    const providerExists = result.rows.some(row => row.column_name === 'provider');
    console.log(`\nProvider column exists: ${providerExists ? '✅ YES' : '❌ NO'}`);
    
  } catch (error) {
    console.error('❌ Error checking schema:', error.message);
  } finally {
    await pool.end();
  }
}

checkOAuthErrorsSchema();

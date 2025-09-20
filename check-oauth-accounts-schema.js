/**
 * Check oauth_accounts table schema
 */

const { Pool } = require('pg');

async function checkOAuthAccountsSchema() {
  console.log('🔍 Checking oauth_accounts table schema...');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Check current oauth_accounts table schema
    const oauthSchema = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'oauth_accounts'
      ORDER BY ordinal_position;
    `);
    
    console.log('📋 Current oauth_accounts table schema:');
    oauthSchema.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
    });
    
    // Check for required columns
    const requiredColumns = ['created_at', 'updated_at', 'name_at_provider', 'avatar_url', 'access_token', 'last_used_at'];
    const existingColumns = oauthSchema.rows.map(col => col.column_name);
    
    console.log('\n🔍 Checking required columns:');
    for (const col of requiredColumns) {
      const exists = existingColumns.includes(col);
      console.log(`  ${col}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkOAuthAccountsSchema().catch(console.error);

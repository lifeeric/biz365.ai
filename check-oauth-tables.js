/**
 * Check if OAuth required tables exist
 */

const { Pool } = require('pg');

async function checkOAuthTables() {
  console.log('🔍 Checking OAuth Required Tables...');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Check if organizations table exists
    const orgTableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'organizations'
      );
    `);
    console.log('Organizations table exists:', orgTableCheck.rows[0].exists);
    
    // Check if organization_members table exists
    const orgMembersTableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'organization_members'
      );
    `);
    console.log('Organization members table exists:', orgMembersTableCheck.rows[0].exists);
    
    // Check if oauth_accounts table exists
    const oauthAccountsTableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'oauth_accounts'
      );
    `);
    console.log('OAuth accounts table exists:', oauthAccountsTableCheck.rows[0].exists);
    
    // If organizations table exists, check its schema
    if (orgTableCheck.rows[0].exists) {
      const orgSchema = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'organizations'
        ORDER BY ordinal_position;
      `);
      console.log('\n📋 Organizations table schema:');
      orgSchema.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    }
    
    // If organization_members table exists, check its schema
    if (orgMembersTableCheck.rows[0].exists) {
      const orgMembersSchema = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'organization_members'
        ORDER BY ordinal_position;
      `);
      console.log('\n📋 Organization members table schema:');
      orgMembersSchema.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    }
    
    // If oauth_accounts table exists, check its schema
    if (oauthAccountsTableCheck.rows[0].exists) {
      const oauthAccountsSchema = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'oauth_accounts'
        ORDER BY ordinal_position;
      `);
      console.log('\n📋 OAuth accounts table schema:');
      oauthAccountsSchema.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkOAuthTables().catch(console.error);

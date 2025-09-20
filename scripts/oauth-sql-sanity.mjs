import 'dotenv/config';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkOAuthSQLSanity() {
  console.log('🔍 OAuth SQL Schema Sanity Checks');
  console.log('==================================');

  try {
    // Check if users table has deleted_at column
    console.log('\n1️⃣ Checking users table schema...');
    const usersColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    const hasDeletedAt = usersColumns.rows.some(col => col.column_name === 'deleted_at');
    console.log(`   deleted_at column exists: ${hasDeletedAt ? '✅ YES' : '❌ NO'}`);
    
    const hasGoogleId = usersColumns.rows.some(col => col.column_name === 'google_id');
    console.log(`   google_id column exists: ${hasGoogleId ? '✅ YES' : '❌ NO'}`);
    
    const hasAppleId = usersColumns.rows.some(col => col.column_name === 'apple_id');
    console.log(`   apple_id column exists: ${hasAppleId ? '✅ YES' : '❌ NO'}`);

    // Check oauth_accounts unique constraint
    console.log('\n2️⃣ Checking oauth_accounts constraints...');
    const oauthIndexes = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'app' AND tablename = 'oauth_accounts'
    `);
    
    const hasUniqueConstraint = oauthIndexes.rows.some(idx => 
      idx.indexdef.includes('UNIQUE') && 
      idx.indexdef.includes('provider') && 
      idx.indexdef.includes('provider_user_id')
    );
    console.log(`   Unique constraint on (provider, provider_user_id): ${hasUniqueConstraint ? '✅ YES' : '❌ NO'}`);

    // Check organization_members table
    console.log('\n3️⃣ Checking organization_members table...');
    const orgMembersColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'organization_members'
      ORDER BY ordinal_position
    `);
    
    const requiredOrgMembersColumns = ['organization_id', 'user_id', 'role', 'status', 'joined_at'];
    requiredOrgMembersColumns.forEach(col => {
      const exists = orgMembersColumns.rows.some(row => row.column_name === col);
      console.log(`   ${col}: ${exists ? '✅ YES' : '❌ NO'}`);
    });

    // Check organizations table
    console.log('\n4️⃣ Checking organizations table...');
    const orgsColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = 'organizations'
      ORDER BY ordinal_position
    `);
    
    const requiredOrgColumns = ['id', 'name', 'is_demo', 'created_at', 'updated_at'];
    requiredOrgColumns.forEach(col => {
      const exists = orgsColumns.rows.some(row => row.column_name === col);
      console.log(`   ${col}: ${exists ? '✅ YES' : '❌ NO'}`);
    });

    // Test a sample OAuth flow query
    console.log('\n5️⃣ Testing OAuth flow queries...');
    
    // Test user lookup with deleted_at
    try {
      await pool.query(`
        SELECT u.*, om.organization_id, om.role
        FROM app.users u
        LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
        WHERE u.email = $1 AND (u.deleted_at IS NULL OR TRUE)
        LIMIT 1
      `, ['test@example.com']);
      console.log('   User lookup with deleted_at: ✅ WORKS');
    } catch (e) {
      console.log('   User lookup with deleted_at: ❌ FAILED -', e.message);
    }

    // Test OAuth account upsert
    try {
      await pool.query(`
        INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, email_at_provider, name_at_provider, avatar_url, access_token, linked_at, last_used_at, created_at, updated_at)
        VALUES ($1, 'google', $2, $3, $4, $5, $6, NOW(), NOW(), NOW(), NOW())
        ON CONFLICT (provider, provider_user_id)
        DO UPDATE SET access_token = EXCLUDED.access_token, name_at_provider = EXCLUDED.name_at_provider, avatar_url = EXCLUDED.avatar_url, last_used_at = NOW(), updated_at = NOW()
      `, ['00000000-0000-0000-0000-000000000000', 'test123', 'test@example.com', 'Test User', null, 'test_token']);
      console.log('   OAuth account upsert: ✅ WORKS');
      
      // Clean up test data
      await pool.query(`DELETE FROM app.oauth_accounts WHERE provider_user_id = 'test123'`);
    } catch (e) {
      console.log('   OAuth account upsert: ❌ FAILED -', e.message);
    }

    console.log('\n🎉 SQL sanity checks completed!');
    
  } catch (error) {
    console.error('❌ SQL sanity check failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkOAuthSQLSanity().catch(console.error);

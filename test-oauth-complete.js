const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function testOAuthComplete() {
  console.log('🧪 TESTING COMPLETE OAUTH FUNCTIONALITY\n');
  console.log('='.repeat(70));
  
  try {
    // PHASE 1: Test Database Connection
    console.log('\n1️⃣ TESTING DATABASE CONNECTION');
    console.log('-'.repeat(50));
    
    await testDatabaseConnection();
    
    // PHASE 2: Test OAuth Tables
    console.log('\n2️⃣ TESTING OAUTH TABLES');
    console.log('-'.repeat(50));
    
    await testOAuthTables();
    
    // PHASE 3: Test OAuth User Creation
    console.log('\n3️⃣ TESTING OAUTH USER CREATION');
    console.log('-'.repeat(50));
    
    await testOAuthUserCreation();
    
    // PHASE 4: Test OAuth Account Linking
    console.log('\n4️⃣ TESTING OAUTH ACCOUNT LINKING');
    console.log('-'.repeat(50));
    
    await testOAuthAccountLinking();
    
    // PHASE 5: Test Organization Management
    console.log('\n5️⃣ TESTING ORGANIZATION MANAGEMENT');
    console.log('-'.repeat(50));
    
    await testOrganizationManagement();
    
    // PHASE 6: Test OAuth Queries
    console.log('\n6️⃣ TESTING OAUTH QUERIES');
    console.log('-'.repeat(50));
    
    await testOAuthQueries();
    
    // PHASE 7: Cleanup Test Data
    console.log('\n7️⃣ CLEANING UP TEST DATA');
    console.log('-'.repeat(50));
    
    await cleanupTestData();
    
    console.log('\n✅ OAUTH TESTING COMPLETED SUCCESSFULLY!');
    console.log('='.repeat(70));
    
  } catch (error) {
    console.error('❌ OAuth testing failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

async function testDatabaseConnection() {
  console.log('Testing database connection...');
  
  try {
    const result = await pool.query('SELECT NOW() as current_time');
    console.log('✅ Database connection successful');
    console.log(`   Current time: ${result.rows[0].current_time}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    throw error;
  }
}

async function testOAuthTables() {
  console.log('Testing OAuth tables...');
  
  const tables = [
    'app.users',
    'app.organizations',
    'app.organization_members',
    'app.oauth_accounts'
  ];
  
  for (const table of tables) {
    try {
      const result = await pool.query(`SELECT COUNT(*) as count FROM ${table}`);
      console.log(`✅ ${table}: ${result.rows[0].count} rows`);
    } catch (error) {
      console.error(`❌ ${table}: ${error.message}`);
      throw error;
    }
  }
}

async function testOAuthUserCreation() {
  console.log('Testing OAuth user creation...');
  
  const testUser = {
    email: 'test-oauth@example.com',
    firstName: 'Test',
    lastName: 'User',
    googleId: 'test-google-123',
    appleId: 'test-apple-456'
  };
  
  try {
    // Create test user
    const userResult = await pool.query(`
      INSERT INTO app.users (
        email, first_name, last_name, name, full_name,
        google_id, apple_id, email_verified_at, onboarding_completed,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), FALSE, NOW(), NOW())
      RETURNING id, email, first_name, last_name, google_id, apple_id
    `, [
      testUser.email,
      testUser.firstName,
      testUser.lastName,
      `${testUser.firstName} ${testUser.lastName}`,
      `${testUser.firstName} ${testUser.lastName}`,
      testUser.googleId,
      testUser.appleId
    ]);
    
    const user = userResult.rows[0];
    console.log('✅ Test user created successfully');
    console.log(`   User ID: ${user.id}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Google ID: ${user.google_id}`);
    console.log(`   Apple ID: ${user.apple_id}`);
    
    return user;
  } catch (error) {
    console.error('❌ User creation failed:', error.message);
    throw error;
  }
}

async function testOAuthAccountLinking() {
  console.log('Testing OAuth account linking...');
  
  // Get the test user
  const userResult = await pool.query(`
    SELECT id FROM app.users WHERE email = 'test-oauth@example.com'
  `);
  
  if (userResult.rows.length === 0) {
    throw new Error('Test user not found');
  }
  
  const userId = userResult.rows[0].id;
  
  try {
    // Test Google OAuth account linking
    const googleResult = await pool.query(`
      INSERT INTO app.oauth_accounts (
        user_id, provider, provider_user_id, email_at_provider,
        name_at_provider, avatar_url, access_token, linked_at, last_used_at,
        created_at, updated_at
      ) VALUES ($1, 'google', $2, $3, $4, $5, $6, NOW(), NOW(), NOW(), NOW())
      RETURNING id, provider, provider_user_id
    `, [
      userId,
      'test-google-123',
      'test-oauth@example.com',
      'Test User',
      'https://example.com/avatar.jpg',
      'test-access-token-123'
    ]);
    
    console.log('✅ Google OAuth account linked successfully');
    console.log(`   Account ID: ${googleResult.rows[0].id}`);
    console.log(`   Provider: ${googleResult.rows[0].provider}`);
    console.log(`   Provider User ID: ${googleResult.rows[0].provider_user_id}`);
    
    // Test Apple OAuth account linking
    const appleResult = await pool.query(`
      INSERT INTO app.oauth_accounts (
        user_id, provider, provider_user_id, email_at_provider,
        name_at_provider, access_token, linked_at, last_used_at,
        created_at, updated_at
      ) VALUES ($1, 'apple', $2, $3, $4, $5, NOW(), NOW(), NOW(), NOW())
      RETURNING id, provider, provider_user_id
    `, [
      userId,
      'test-apple-456',
      'test-oauth@example.com',
      'Test User',
      'test-apple-access-token-456'
    ]);
    
    console.log('✅ Apple OAuth account linked successfully');
    console.log(`   Account ID: ${appleResult.rows[0].id}`);
    console.log(`   Provider: ${appleResult.rows[0].provider}`);
    console.log(`   Provider User ID: ${appleResult.rows[0].provider_user_id}`);
    
  } catch (error) {
    console.error('❌ OAuth account linking failed:', error.message);
    throw error;
  }
}

async function testOrganizationManagement() {
  console.log('Testing organization management...');
  
  // Get the test user
  const userResult = await pool.query(`
    SELECT id FROM app.users WHERE email = 'test-oauth@example.com'
  `);
  
  if (userResult.rows.length === 0) {
    throw new Error('Test user not found');
  }
  
  const userId = userResult.rows[0].id;
  
  try {
    // Create test organization
    const orgResult = await pool.query(`
      INSERT INTO app.organizations (name, slug, is_demo, created_at, updated_at)
      VALUES ($1, $2, FALSE, NOW(), NOW())
      RETURNING id, name, slug
    `, ['Test Organization', 'test-org-123']);
    
    const organization = orgResult.rows[0];
    console.log('✅ Test organization created successfully');
    console.log(`   Organization ID: ${organization.id}`);
    console.log(`   Name: ${organization.name}`);
    console.log(`   Slug: ${organization.slug}`);
    
    // Add user to organization
    const memberResult = await pool.query(`
      INSERT INTO app.organization_members (
        organization_id, user_id, role, status, joined_at, created_at, updated_at
      ) VALUES ($1, $2, 'owner', 'active', NOW(), NOW(), NOW())
      RETURNING id, role, status
    `, [organization.id, userId]);
    
    console.log('✅ User added to organization successfully');
    console.log(`   Member ID: ${memberResult.rows[0].id}`);
    console.log(`   Role: ${memberResult.rows[0].role}`);
    console.log(`   Status: ${memberResult.rows[0].status}`);
    
  } catch (error) {
    console.error('❌ Organization management failed:', error.message);
    throw error;
  }
}

async function testOAuthQueries() {
  console.log('Testing OAuth queries...');
  
  try {
    // Test user lookup by Google ID
    const googleUserResult = await pool.query(`
      SELECT u.*, om.organization_id, om.role
      FROM app.users u
      LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
      WHERE u.google_id = $1 AND u.deleted_at IS NULL
    `, ['test-google-123']);
    
    if (googleUserResult.rows.length > 0) {
      console.log('✅ Google user lookup successful');
      console.log(`   Found user: ${googleUserResult.rows[0].email}`);
    } else {
      console.log('❌ Google user lookup failed');
    }
    
    // Test user lookup by Apple ID
    const appleUserResult = await pool.query(`
      SELECT u.*, om.organization_id, om.role
      FROM app.users u
      LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
      WHERE u.apple_id = $1 AND u.deleted_at IS NULL
    `, ['test-apple-456']);
    
    if (appleUserResult.rows.length > 0) {
      console.log('✅ Apple user lookup successful');
      console.log(`   Found user: ${appleUserResult.rows[0].email}`);
    } else {
      console.log('❌ Apple user lookup failed');
    }
    
    // Test OAuth accounts lookup
    const oauthAccountsResult = await pool.query(`
      SELECT u.*, 
             json_agg(
               CASE WHEN oa.provider IS NOT NULL 
               THEN json_build_object('provider', oa.provider, 'linked_at', oa.linked_at, 'name_at_provider', oa.name_at_provider)
               ELSE NULL END
             ) FILTER (WHERE oa.provider IS NOT NULL) as oauth_accounts
      FROM app.users u
      LEFT JOIN app.oauth_accounts oa ON oa.user_id = u.id
      WHERE u.email = $1 AND u.deleted_at IS NULL
      GROUP BY u.id
    `, ['test-oauth@example.com']);
    
    if (oauthAccountsResult.rows.length > 0) {
      console.log('✅ OAuth accounts lookup successful');
      console.log(`   OAuth accounts: ${JSON.stringify(oauthAccountsResult.rows[0].oauth_accounts)}`);
    } else {
      console.log('❌ OAuth accounts lookup failed');
    }
    
  } catch (error) {
    console.error('❌ OAuth queries failed:', error.message);
    throw error;
  }
}

async function cleanupTestData() {
  console.log('Cleaning up test data...');
  
  try {
    // Delete OAuth accounts
    await pool.query(`
      DELETE FROM app.oauth_accounts 
      WHERE email_at_provider = 'test-oauth@example.com'
    `);
    console.log('✅ OAuth accounts cleaned up');
    
    // Delete organization members
    await pool.query(`
      DELETE FROM app.organization_members 
      WHERE user_id IN (
        SELECT id FROM app.users WHERE email = 'test-oauth@example.com'
      )
    `);
    console.log('✅ Organization members cleaned up');
    
    // Delete organizations
    await pool.query(`
      DELETE FROM app.organizations 
      WHERE slug = 'test-org-123'
    `);
    console.log('✅ Organizations cleaned up');
    
    // Delete test user
    await pool.query(`
      DELETE FROM app.users 
      WHERE email = 'test-oauth@example.com'
    `);
    console.log('✅ Test user cleaned up');
    
  } catch (error) {
    console.error('❌ Cleanup failed:', error.message);
    throw error;
  }
}

// Run the test
testOAuthComplete().catch(console.error);

/**
 * Test OAuth callback logic
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

async function testOAuthCallback() {
  console.log('🚀 Testing OAuth Callback Logic...\n');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    // Simulate Google OAuth data
    const googleUser = {
      id: '123456789',
      email: 'test-oauth@example.com',
      name: 'Test OAuth User',
      picture: 'https://example.com/avatar.jpg'
    };
    
    const accessToken = 'fake-access-token';
    const JWT_SECRET = '315d9888830a05e474b5fc657b0c96cb5b7e8130f84dbf5c4ab550a938ac1e8af7be0f301f82a07ac720420875b7b979e8e0d62';
    
    console.log('1️⃣ Simulating Google OAuth user data...');
    console.log('  Email:', googleUser.email);
    console.log('  Name:', googleUser.name);
    console.log('  Google ID:', googleUser.id);
    
    console.log('\n2️⃣ Checking if user exists...');
    
    // Find or create user (simulating OAuth callback logic)
    const userResult = await pool.query(`
      SELECT u.*, om.organization_id, om.role 
      FROM app.users u
      LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [googleUser.email]);
    
    let user = userResult.rows[0];
    
    if (!user) {
      console.log('  User not found, creating new user...');
      
      // Create new user
      const newUserResult = await pool.query(`
        INSERT INTO app.users (email, first_name, last_name, email_verified_at, onboarding_completed, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), TRUE, NOW(), NOW())
        RETURNING *
      `, [googleUser.email, googleUser.name.split(' ')[0] || googleUser.name, googleUser.name.split(' ').slice(1).join(' ') || '']);
      
      user = newUserResult.rows[0];
      console.log('  ✅ User created:', user.email);
      
      // Create default organization for new user
      console.log('  Creating organization...');
      const orgResult = await pool.query(`
        INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
        VALUES ($1, FALSE, NOW(), NOW())
        RETURNING *
      `, [`${googleUser.name}'s Organization`]);
      
      const organization = orgResult.rows[0];
      console.log('  ✅ Organization created:', organization.name);
      
      // Add user as owner of organization
      await pool.query(`
        INSERT INTO app.organization_members (organization_id, user_id, role, status, joined_at, created_at, updated_at)
        VALUES ($1, $2, 'owner', 'active', NOW(), NOW(), NOW())
      `, [organization.id, user.id]);
      
      user.organization_id = organization.id;
      user.role = 'owner';
      console.log('  ✅ User added as organization owner');
    } else {
      console.log('  ✅ User found:', user.email);
    }
    
    console.log('\n3️⃣ Upserting OAuth account...');
    
    // Upsert OAuth account
    await pool.query(`
      INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, email_at_provider, name_at_provider, avatar_url, access_token, linked_at, last_used_at, created_at, updated_at)
      VALUES ($1, 'google', $2, $3, $4, $5, $6, NOW(), NOW(), NOW(), NOW())
      ON CONFLICT (provider, provider_user_id) 
      DO UPDATE SET 
        access_token = EXCLUDED.access_token,
        name_at_provider = EXCLUDED.name_at_provider,
        avatar_url = EXCLUDED.avatar_url,
        last_used_at = NOW(),
        updated_at = NOW()
    `, [user.id, googleUser.id, googleUser.email, googleUser.name, googleUser.picture, accessToken]);
    
    console.log('  ✅ OAuth account upserted');
    
    console.log('\n4️⃣ Generating JWT token...');
    
    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email,
        firstName: user.first_name || googleUser.name.split(' ')[0] || 'User',
        orgId: user.organization_id || user.id,
        role: user.role || 'owner'
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    console.log('  ✅ JWT Token generated');
    console.log('  Token length:', token.length);
    
    console.log('\n5️⃣ Updating user login info...');
    
    // Update user login info
    await pool.query(`
      UPDATE app.users 
      SET last_login_at = NOW()
      WHERE id = $1
    `, [user.id]);
    
    console.log('  ✅ User login info updated');
    
    console.log('\n🎯 OAuth Callback Test Results:');
    console.log('✅ User lookup/creation: SUCCESS');
    console.log('✅ Organization creation: SUCCESS');
    console.log('✅ OAuth account upsert: SUCCESS');
    console.log('✅ JWT token generation: SUCCESS');
    console.log('✅ User login update: SUCCESS');
    
    console.log('\n🔑 Test OAuth user created:');
    console.log('  Email:', user.email);
    console.log('  Name:', user.first_name, user.last_name);
    console.log('  Organization:', user.organization_id);
    console.log('  Role:', user.role);
    
    await pool.end();
    return true;
    
  } catch (error) {
    console.error('❌ OAuth callback test failed:', error.message);
    console.error('Stack trace:', error.stack);
    await pool.end();
    return false;
  }
}

testOAuthCallback().catch(console.error);

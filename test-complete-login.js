/**
 * Test complete login flow with token generation
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

async function testCompleteLogin() {
  console.log('🚀 Testing Complete Login Flow...\n');
  
  const pool = new Pool({
    host: '89.117.75.191',
    port: 5432,
    database: 'biz365',
    user: 'biz365_user',
    password: 'asdfghjkl',
    ssl: false
  });
  
  try {
    const email = 'admin@biz365.ai';
    const password = 'admin123';
    const JWT_SECRET = '315d9888830a05e474b5fc657b0c96cb5b7e8130f84dbf5c4ab550a938ac1e8af7be0f301f82a07ac720420875b7b979e8e0d62';
    
    console.log('1️⃣ Finding user in database...');
    
    // Find user (simulating backend login endpoint)
    const userResult = await pool.query(`
      SELECT id, email, password_hash, first_name, last_name,
             email_verified_at, created_at, last_login_at
      FROM app.users 
      WHERE email = $1
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found');
      await pool.end();
      return false;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:', user.email);
    console.log('   ID:', user.id);
    console.log('   Name:', user.first_name, user.last_name);
    console.log('   Has password_hash:', !!user.password_hash);
    
    console.log('\n2️⃣ Verifying password...');
    
    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    console.log('✅ Password verification:', isValidPassword ? 'SUCCESS' : 'FAILED');
    
    if (!isValidPassword) {
      console.log('❌ Password verification failed');
      await pool.end();
      return false;
    }
    
    console.log('\n3️⃣ Generating JWT token...');
    
    // Generate JWT token (simulating backend)
    const token = jwt.sign({
      userId: user.id.toString(),
      email: user.email,
      firstName: user.first_name || 'User',
      orgId: user.id.toString(), // Use user ID as orgId since user = organization
      role: 'user'
    }, JWT_SECRET, {
      expiresIn: '7d',
    });
    
    console.log('✅ JWT Token generated successfully');
    console.log('   Token length:', token.length);
    console.log('   Token preview:', token.substring(0, 50) + '...');
    
    console.log('\n4️⃣ Verifying JWT token...');
    
    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('✅ JWT Token verified successfully');
    console.log('   Decoded payload:', {
      userId: decoded.userId,
      email: decoded.email,
      firstName: decoded.firstName,
      orgId: decoded.orgId,
      role: decoded.role
    });
    
    console.log('\n5️⃣ Simulating API request with token...');
    
    // Simulate API request with token
    const authHeader = `Bearer ${token}`;
    console.log('   Authorization header:', authHeader.substring(0, 50) + '...');
    
    // Extract token from header
    const tokenFromHeader = authHeader.replace('Bearer ', '');
    console.log('   Token extracted from header:', tokenFromHeader === token ? 'SUCCESS' : 'FAILED');
    
    console.log('\n🎯 Complete Login Flow Test Results:');
    console.log('✅ User lookup: SUCCESS');
    console.log('✅ Password verification: SUCCESS');
    console.log('✅ JWT token generation: SUCCESS');
    console.log('✅ JWT token verification: SUCCESS');
    console.log('✅ API request simulation: SUCCESS');
    
    console.log('\n🔑 Login credentials for testing:');
    console.log('   Email: admin@biz365.ai');
    console.log('   Password: admin123');
    
    await pool.end();
    return true;
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    await pool.end();
    return false;
  }
}

testCompleteLogin().catch(console.error);

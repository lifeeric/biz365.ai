/**
 * Debug script to test login token generation
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Test JWT token generation
function testJWTGeneration() {
  console.log('🔍 Testing JWT Token Generation...');
  
  const JWT_SECRET = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
  const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
  
  console.log('JWT_SECRET:', JWT_SECRET ? 'SET' : 'NOT SET');
  console.log('JWT_EXPIRES_IN:', JWT_EXPIRES_IN);
  
  const payload = {
    userId: 'test-user-id',
    email: 'test@example.com',
    firstName: 'Test',
    orgId: 'test-org',
    role: 'user'
  };
  
  try {
    const token = jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });
    
    console.log('✅ JWT Token generated successfully');
    console.log('Token length:', token.length);
    console.log('Token preview:', token.substring(0, 50) + '...');
    
    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('✅ JWT Token verified successfully');
    console.log('Decoded payload:', decoded);
    
    return true;
  } catch (error) {
    console.error('❌ JWT Token generation failed:', error.message);
    return false;
  }
}

// Test password hashing
async function testPasswordHashing() {
  console.log('\n🔍 Testing Password Hashing...');
  
  const testPassword = 'admin123';
  const testHash = '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'; // admin123
  
  try {
    const isValid = await bcrypt.compare(testPassword, testHash);
    console.log('✅ Password comparison successful');
    console.log('Password match:', isValid);
    
    return isValid;
  } catch (error) {
    console.error('❌ Password comparison failed:', error.message);
    return false;
  }
}

// Test database connection
async function testDatabaseConnection() {
  console.log('\n🔍 Testing Database Connection...');
  
  try {
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });
    
    const result = await pool.query('SELECT NOW() as current_time');
    console.log('✅ Database connection successful');
    console.log('Current time:', result.rows[0].current_time);
    
    // Test users table
    const userResult = await pool.query('SELECT COUNT(*) as user_count FROM app.users');
    console.log('Users in database:', userResult.rows[0].user_count);
    
    await pool.end();
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    return false;
  }
}

// Test login endpoint simulation
async function testLoginEndpoint() {
  console.log('\n🔍 Testing Login Endpoint Simulation...');
  
  try {
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });
    
    // Test with admin credentials
    const email = 'admin@biz365.ai';
    const password = 'admin123';
    
    console.log('Testing login for:', email);
    
    // Find user
    const userResult = await pool.query(`
      SELECT id, email, password_hash, first_name, last_name, name,
             email_verified_at, created_at, last_login_at
      FROM app.users 
      WHERE email = $1
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found in database');
      await pool.end();
      return false;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:', user.email);
    console.log('User ID:', user.id);
    console.log('Has password_hash:', !!user.password_hash);
    
    // Verify password
    const bcrypt = require('bcryptjs');
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    console.log('Password valid:', isValidPassword);
    
    if (!isValidPassword) {
      console.log('❌ Password verification failed');
      await pool.end();
      return false;
    }
    
    // Generate JWT token
    const JWT_SECRET = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
    const token = jwt.sign({
      userId: user.id.toString(),
      email: user.email,
      firstName: user.first_name || 'User',
      orgId: user.name || 'default',
      role: 'user'
    }, JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
    
    console.log('✅ JWT Token generated for login');
    console.log('Token length:', token.length);
    
    await pool.end();
    return true;
    
  } catch (error) {
    console.error('❌ Login endpoint simulation failed:', error.message);
    return false;
  }
}

// Run all tests
async function runTests() {
  console.log('🚀 Starting Login Token Debug Tests...\n');
  
  const results = {
    jwt: testJWTGeneration(),
    password: await testPasswordHashing(),
    database: await testDatabaseConnection(),
    login: await testLoginEndpoint()
  };
  
  console.log('\n📊 Test Results:');
  console.log('JWT Generation:', results.jwt ? '✅ PASS' : '❌ FAIL');
  console.log('Password Hashing:', results.password ? '✅ PASS' : '❌ FAIL');
  console.log('Database Connection:', results.database ? '✅ PASS' : '❌ FAIL');
  console.log('Login Endpoint:', results.login ? '✅ PASS' : '❌ FAIL');
  
  const allPassed = Object.values(results).every(result => result === true);
  console.log('\n🎯 Overall Result:', allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED');
  
  if (!allPassed) {
    console.log('\n🔧 Troubleshooting:');
    if (!results.jwt) console.log('- Check JWT_SECRET environment variable');
    if (!results.password) console.log('- Check bcrypt installation and password hashing');
    if (!results.database) console.log('- Check DATABASE_URL environment variable and database connection');
    if (!results.login) console.log('- Check user exists in database and password is correct');
  }
}

// Run the tests
runTests().catch(console.error);

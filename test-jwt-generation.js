const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function testJWTGeneration() {
  try {
    console.log('🔍 Testing JWT Generation...');
    
    const email = 'cmwork4ai@gmail.com';
    
    // 1. Get user data
    console.log('\n1️⃣ Getting user data...');
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name, mobile, country_code,
             email_verified_at, created_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found');
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:', {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name
    });
    
    // 2. Test JWT generation
    console.log('\n2️⃣ Testing JWT generation...');
    const jwt = require('jsonwebtoken');
    const secret = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
    
    const payload = {
      userId: user.id.toString(),
      email: user.email,
      firstName: user.first_name || 'User',
      orgId: user.id, // Use user.id as orgId
      role: 'user'
    };
    
    console.log('JWT payload:', payload);
    console.log('JWT secret length:', secret.length);
    
    try {
      const token = jwt.sign(payload, secret, { expiresIn: '7d' });
      console.log('✅ JWT token generated successfully');
      console.log('Token length:', token.length);
      console.log('Token preview:', token.substring(0, 50) + '...');
      
      // Test JWT verification
      const decoded = jwt.verify(token, secret);
      console.log('✅ JWT verification successful');
      console.log('Decoded payload:', decoded);
      
    } catch (jwtError) {
      console.log('❌ JWT generation failed:', jwtError.message);
    }
    
    // 3. Test user update query
    console.log('\n3️⃣ Testing user update query...');
    try {
      const updateResult = await pool.query(`
        UPDATE app.users 
        SET email_verified_at = COALESCE(email_verified_at, NOW()),
            last_login_at = NOW()
        WHERE email = $1
        RETURNING id, email, email_verified_at, last_login_at
      `, [email]);
      
      console.log('✅ User update successful');
      console.log('Updated user:', updateResult.rows[0]);
      
    } catch (updateError) {
      console.log('❌ User update failed:', updateError.message);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error);
  } finally {
    await pool.end();
  }
}

testJWTGeneration();

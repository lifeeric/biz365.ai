const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function debugOTPIssues() {
  try {
    console.log('🔍 Debugging OTP Issues...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456';
    
    // 1. Check if user exists
    console.log('\n1️⃣ Checking if user exists...');
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name, email_verified_at, created_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found in database');
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:', {
      id: user.id,
      email: user.email,
      name: `${user.first_name} ${user.last_name}`,
      verified: user.email_verified_at
    });
    
    // 2. Check OTP requests for this user
    console.log('\n2️⃣ Checking OTP requests...');
    const otpResult = await pool.query(`
      SELECT id, email, purpose, expires_at, created_at
      FROM app.otp_requests 
      WHERE email = $1 AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 5
    `, [email]);
    
    console.log(`📊 Found ${otpResult.rows.length} active OTP requests:`);
    otpResult.rows.forEach((otp, index) => {
      console.log(`   ${index + 1}. ID: ${otp.id}, Purpose: ${otp.purpose}, Expires: ${otp.expires_at}`);
    });
    
    if (otpResult.rows.length === 0) {
      console.log('❌ No active OTP requests found');
      
      // Create a new OTP for testing
      console.log('\n3️⃣ Creating new OTP for testing...');
      const otpHash = await bcrypt.hash(testCode, 10);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      
      const insertResult = await pool.query(`
        INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
        VALUES ($1, $2, $3, $4, NOW())
        RETURNING id, email, purpose, expires_at
      `, [email, 'login', otpHash, expiresAt]);
      
      console.log('✅ New OTP created:', insertResult.rows[0]);
    }
    
    // 3. Test OTP verification
    console.log('\n4️⃣ Testing OTP verification...');
    const latestOtpResult = await pool.query(`
      SELECT id, email, purpose, otp_hash, expires_at
      FROM app.otp_requests 
      WHERE email = $1 AND expires_at > NOW()
      ORDER BY created_at DESC 
      LIMIT 1
    `, [email]);
    
    if (latestOtpResult.rows.length > 0) {
      const otpRecord = latestOtpResult.rows[0];
      console.log('Testing with OTP record:', {
        id: otpRecord.id,
        purpose: otpRecord.purpose,
        expiresAt: otpRecord.expires_at
      });
      
      const isValid = await bcrypt.compare(testCode, otpRecord.otp_hash);
      console.log('✅ Bcrypt comparison result:', isValid);
      
      if (isValid) {
        console.log('✅ OTP verification should work!');
        
        // Test JWT generation
        console.log('\n5️⃣ Testing JWT generation...');
        const jwt = require('jsonwebtoken');
        const secret = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';
        
        const payload = {
          userId: user.id.toString(),
          email: user.email,
          firstName: user.first_name || 'User',
          orgId: user.id,
          role: 'user'
        };
        
        const token = jwt.sign(payload, secret, { expiresIn: '7d' });
        console.log('✅ JWT token generated successfully');
        console.log('Token length:', token.length);
        
        // Test JWT verification
        const decoded = jwt.verify(token, secret);
        console.log('✅ JWT verification successful');
        console.log('Decoded payload:', decoded);
        
      } else {
        console.log('❌ OTP code does not match stored hash');
      }
    } else {
      console.log('❌ No OTP records found for verification');
    }
    
    // 4. Check if there are any database constraints or issues
    console.log('\n6️⃣ Checking database constraints...');
    const constraints = await pool.query(`
      SELECT constraint_name, constraint_type, table_name
      FROM information_schema.table_constraints 
      WHERE table_schema = 'app' 
        AND table_name IN ('users', 'otp_requests', 'organizations', 'organization_members')
      ORDER BY table_name, constraint_name
    `);
    
    console.log('📊 Database constraints:');
    constraints.rows.forEach((constraint, index) => {
      console.log(`   ${index + 1}. ${constraint.table_name}.${constraint.constraint_name} (${constraint.constraint_type})`);
    });
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await pool.end();
  }
}

debugOTPIssues();

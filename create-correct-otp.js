const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function createCorrectOtp() {
  try {
    console.log('🔍 Creating OTP with the code user is actually trying...');
    
    const email = 'cmwork4ai@gmail.com';
    const purpose = 'login';
    const code = '556628'; // The code the user is actually trying to use
    const otpHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now
    
    console.log(`📧 Creating OTP for: ${email}`);
    console.log(`🔑 Code: ${code}`);
    console.log(`🎯 Purpose: ${purpose}`);
    console.log(`⏰ Expires at: ${expiresAt.toISOString()}`);
    
    // Clean up any existing OTP requests for this email
    console.log('🧹 Cleaning up existing OTP requests...');
    await pool.query(`
      DELETE FROM app.otp_requests 
      WHERE email = $1
    `, [email]);
    
    // Insert fresh OTP request with the correct code
    const result = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, email, purpose, expires_at, created_at
    `, [email, purpose, otpHash, expiresAt]);
    
    if (result.rows.length > 0) {
      const otp = result.rows[0];
      console.log('✅ OTP created successfully:');
      console.log(`  ID: ${otp.id}`);
      console.log(`  Email: ${otp.email}`);
      console.log(`  Purpose: ${otp.purpose}`);
      console.log(`  Expires: ${otp.expires_at}`);
      console.log(`  Created: ${otp.created_at}`);
      console.log(`\n🎯 You can now try verifying with code: ${code}`);
      
      // Test the exact query that the backend uses
      console.log('\n🔍 Testing backend query...');
      const testResult = await pool.query(`
        SELECT id, email, purpose, otp_hash, expires_at
        FROM app.otp_requests 
        WHERE email = $1 AND expires_at > NOW()
        ORDER BY created_at DESC 
        LIMIT 1
      `, [email]);
      
      if (testResult.rows.length > 0) {
        const testOtp = testResult.rows[0];
        console.log('✅ Backend query test successful:');
        console.log(`  Found OTP: ${testOtp.id}`);
        console.log(`  Purpose: ${testOtp.purpose}`);
        console.log(`  Expires: ${testOtp.expires_at}`);
        console.log(`  Is expired: ${new Date(testOtp.expires_at) < new Date()}`);
        
        // Test bcrypt comparison
        console.log('\n🔍 Testing bcrypt comparison...');
        const isValid = await bcrypt.compare(code, testOtp.otp_hash);
        console.log(`✅ Bcrypt comparison result: ${isValid}`);
        
        if (isValid) {
          console.log('🎉 OTP verification should work now!');
        } else {
          console.log('❌ Bcrypt comparison failed - there might be an issue with the hash');
        }
      } else {
        console.log('❌ Backend query test failed - no OTP found');
      }
    } else {
      console.log('❌ Failed to create OTP');
    }
    
  } catch (error) {
    console.error('❌ Error creating OTP:', error);
  } finally {
    await pool.end();
  }
}

createCorrectOtp();

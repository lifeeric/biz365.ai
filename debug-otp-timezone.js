const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function debugOTPTimezone() {
  try {
    console.log('🔍 Debugging OTP Timezone Issue...');
    
    const email = 'cmwork4ai@gmail.com';
    const testCode = '123456';
    
    // 1. Clean up existing OTPs
    console.log('\n1️⃣ Cleaning up existing OTPs...');
    await pool.query(`
      DELETE FROM app.otp_requests 
      WHERE email = $1
    `, [email]);
    
    // 2. Create OTP with explicit timezone handling
    console.log('\n2️⃣ Creating OTP with timezone debug...');
    const otpHash = await bcrypt.hash(testCode, 10);
    
    // Create expiration time with explicit timezone
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes from now
    
    console.log('Time debug:');
    console.log('  Current time (JS):', now.toISOString());
    console.log('  Expires at (JS):', expiresAt.toISOString());
    console.log('  Time difference (ms):', expiresAt.getTime() - now.getTime());
    console.log('  Time difference (minutes):', (expiresAt.getTime() - now.getTime()) / (1000 * 60));
    
    // Insert OTP
    const insertResult = await pool.query(`
      INSERT INTO app.otp_requests (email, purpose, otp_hash, expires_at, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, email, purpose, expires_at, created_at
    `, [email, 'login', otpHash, expiresAt]);
    
    const otpRecord = insertResult.rows[0];
    console.log('✅ OTP created:', {
      id: otpRecord.id,
      email: otpRecord.email,
      purpose: otpRecord.purpose,
      expiresAt: otpRecord.expires_at,
      createdAt: otpRecord.created_at
    });
    
    // 3. Check database timezone
    console.log('\n3️⃣ Checking database timezone...');
    const timezoneResult = await pool.query(`SELECT NOW() as db_time, timezone('UTC', NOW()) as utc_time`);
    console.log('Database time:', timezoneResult.rows[0].db_time);
    console.log('Database UTC time:', timezoneResult.rows[0].utc_time);
    
    // 4. Check if OTP is expired
    console.log('\n4️⃣ Checking OTP expiration...');
    const checkResult = await pool.query(`
      SELECT id, email, expires_at, 
             NOW() as current_time,
             expires_at > NOW() as is_not_expired,
             EXTRACT(EPOCH FROM (expires_at - NOW())) as seconds_until_expiry
      FROM app.otp_requests 
      WHERE id = $1
    `, [otpRecord.id]);
    
    const check = checkResult.rows[0];
    console.log('OTP expiration check:', {
      expiresAt: check.expires_at,
      currentTime: check.current_time,
      isNotExpired: check.is_not_expired,
      secondsUntilExpiry: check.seconds_until_expiry
    });
    
    // 5. Test bcrypt comparison
    console.log('\n5️⃣ Testing bcrypt comparison...');
    const isValid = await bcrypt.compare(testCode, otpHash);
    console.log(`Bcrypt comparison with ${testCode}: ${isValid ? '✅ MATCH' : '❌ No match'}`);
    
    // 6. Test with a longer expiration time
    console.log('\n6️⃣ Testing with longer expiration...');
    const longExpiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
    
    await pool.query(`
      UPDATE app.otp_requests 
      SET expires_at = $1
      WHERE id = $2
    `, [longExpiresAt, otpRecord.id]);
    
    console.log('Updated expiration to:', longExpiresAt.toISOString());
    
    // Check again
    const checkResult2 = await pool.query(`
      SELECT id, email, expires_at, 
             NOW() as current_time,
             expires_at > NOW() as is_not_expired,
             EXTRACT(EPOCH FROM (expires_at - NOW())) as seconds_until_expiry
      FROM app.otp_requests 
      WHERE id = $1
    `, [otpRecord.id]);
    
    const check2 = checkResult2.rows[0];
    console.log('Updated OTP expiration check:', {
      expiresAt: check2.expires_at,
      currentTime: check2.current_time,
      isNotExpired: check2.is_not_expired,
      secondsUntilExpiry: check2.seconds_until_expiry
    });
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await pool.end();
  }
}

debugOTPTimezone();

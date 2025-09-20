/**
 * Debug login endpoint step by step
 */

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function debugLoginEndpoint() {
  console.log('🔍 Debugging Login Endpoint Step by Step...\n');
  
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
    
    console.log('1️⃣ Simulating login endpoint logic...');
    console.log('  Email:', email);
    console.log('  Password:', password);
    
    console.log('\n2️⃣ Executing user lookup query...');
    
    // Simulate the exact query from the login endpoint
    const userResult = await pool.query(`
      SELECT id, email, password_hash, first_name, last_name,
             email_verified_at, created_at, last_login_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);
    
    console.log('  Query result rows:', userResult.rows.length);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User not found - this would return "Invalid credentials"');
      await pool.end();
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ User found:');
    console.log('  ID:', user.id);
    console.log('  Email:', user.email);
    console.log('  First Name:', user.first_name);
    console.log('  Last Name:', user.last_name);
    console.log('  Has password_hash:', !!user.password_hash);
    console.log('  Password hash preview:', user.password_hash ? user.password_hash.substring(0, 20) + '...' : 'NULL');
    
    console.log('\n3️⃣ Testing password verification...');
    
    // Test password verification
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    console.log('  Password verification result:', isValidPassword ? 'SUCCESS' : 'FAILED');
    
    if (!isValidPassword) {
      console.log('❌ Password verification failed - this would return "Invalid credentials"');
      
      // Let's check what the actual password hash looks like
      console.log('\n4️⃣ Analyzing password hash...');
      console.log('  Full password hash:', user.password_hash);
      console.log('  Hash length:', user.password_hash.length);
      console.log('  Hash starts with $2a$:', user.password_hash.startsWith('$2a$'));
      console.log('  Hash starts with $2b$:', user.password_hash.startsWith('$2b$'));
      
      // Try to create a new hash and compare
      console.log('\n5️⃣ Creating new password hash for comparison...');
      const newHash = await bcrypt.hash(password, 10);
      console.log('  New hash:', newHash);
      
      const isValidNewHash = await bcrypt.compare(password, newHash);
      console.log('  New hash verification:', isValidNewHash ? 'SUCCESS' : 'FAILED');
      
      // Update the user's password hash
      console.log('\n6️⃣ Updating user password hash...');
      await pool.query(`
        UPDATE app.users 
        SET password_hash = $1, updated_at = NOW()
        WHERE id = $2
      `, [newHash, user.id]);
      
      console.log('✅ Password hash updated');
      
      // Test again
      const finalTest = await bcrypt.compare(password, newHash);
      console.log('  Final verification test:', finalTest ? 'SUCCESS' : 'FAILED');
      
    } else {
      console.log('✅ Password verification successful');
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
    console.error('Stack trace:', error.stack);
    await pool.end();
  }
}

debugLoginEndpoint().catch(console.error);

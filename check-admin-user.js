/**
 * Check admin user status
 */

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function checkAdminUser() {
  console.log('🔍 Checking Admin User Status...\n');
  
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
    
    console.log('1️⃣ Checking if admin user exists...');
    
    // Find admin user
    const userResult = await pool.query(`
      SELECT id, email, password_hash, first_name, last_name, 
             email_verified_at, onboarding_completed, is_active, 
             created_at, last_login_at
      FROM app.users 
      WHERE email = $1
    `, [email]);
    
    if (userResult.rows.length === 0) {
      console.log('❌ Admin user not found in database');
      await pool.end();
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ Admin user found:');
    console.log('  ID:', user.id);
    console.log('  Email:', user.email);
    console.log('  Name:', user.first_name, user.last_name);
    console.log('  Has password_hash:', !!user.password_hash);
    console.log('  Email verified:', !!user.email_verified_at);
    console.log('  Onboarding completed:', user.onboarding_completed);
    console.log('  Is active:', user.is_active);
    console.log('  Created:', user.created_at);
    console.log('  Last login:', user.last_login_at);
    
    if (!user.password_hash) {
      console.log('\n❌ Admin user has no password hash!');
      console.log('Setting up password...');
      
      const saltRounds = 10;
      const passwordHash = await bcrypt.hash(password, saltRounds);
      
      await pool.query(`
        UPDATE app.users 
        SET 
          password_hash = $1,
          email_verified_at = NOW(),
          onboarding_completed = true,
          is_active = true,
          updated_at = NOW()
        WHERE id = $2
      `, [passwordHash, user.id]);
      
      console.log('✅ Password hash set for admin user');
    } else {
      console.log('\n2️⃣ Testing password verification...');
      
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      console.log('Password verification result:', isValidPassword ? 'SUCCESS' : 'FAILED');
      
      if (!isValidPassword) {
        console.log('\n❌ Password verification failed!');
        console.log('Resetting password...');
        
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);
        
        await pool.query(`
          UPDATE app.users 
          SET 
            password_hash = $1,
            email_verified_at = NOW(),
            onboarding_completed = true,
            is_active = true,
            updated_at = NOW()
          WHERE id = $2
        `, [passwordHash, user.id]);
        
        console.log('✅ Password reset for admin user');
      }
    }
    
    console.log('\n3️⃣ Final verification...');
    
    // Re-query user to get updated data
    const updatedUserResult = await pool.query(`
      SELECT id, email, password_hash, first_name, last_name, 
             email_verified_at, onboarding_completed, is_active
      FROM app.users 
      WHERE email = $1
    `, [email]);
    
    const updatedUser = updatedUserResult.rows[0];
    console.log('✅ Updated admin user status:');
    console.log('  Email:', updatedUser.email);
    console.log('  Has password_hash:', !!updatedUser.password_hash);
    console.log('  Email verified:', !!updatedUser.email_verified_at);
    console.log('  Onboarding completed:', updatedUser.onboarding_completed);
    console.log('  Is active:', updatedUser.is_active);
    
    console.log('\n🔑 Login credentials:');
    console.log('  Email:', email);
    console.log('  Password:', password);
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkAdminUser().catch(console.error);

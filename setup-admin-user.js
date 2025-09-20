/**
 * Setup admin user with password
 */

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function setupAdminUser() {
  console.log('🔧 Setting up admin user...');
  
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
    
    // Hash the password
    console.log('🔐 Hashing password...');
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    console.log('✅ Password hashed successfully');
    
    // Update admin user with password
    console.log('👤 Updating admin user...');
    const result = await pool.query(`
      UPDATE app.users 
      SET 
        password_hash = $1,
        email_verified_at = NOW(),
        onboarding_completed = true,
        is_active = true,
        updated_at = NOW()
      WHERE email = $2
      RETURNING id, email, first_name, last_name, email_verified_at, onboarding_completed, is_active
    `, [passwordHash, email]);
    
    if (result.rows.length > 0) {
      const user = result.rows[0];
      console.log('✅ Admin user updated successfully:');
      console.log('  ID:', user.id);
      console.log('  Email:', user.email);
      console.log('  Name:', user.first_name, user.last_name);
      console.log('  Email verified:', !!user.email_verified_at);
      console.log('  Onboarding completed:', user.onboarding_completed);
      console.log('  Is active:', user.is_active);
      console.log('\n🔑 Login credentials:');
      console.log('  Email:', email);
      console.log('  Password:', password);
    } else {
      console.log('❌ Admin user not found');
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    await pool.end();
  }
}

setupAdminUser().catch(console.error);

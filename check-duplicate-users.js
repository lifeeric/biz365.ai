const { Pool } = require('pg');

async function checkDuplicateUsers() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🔍 Checking for duplicate users...');
    
    const testEmail = 'crunchyenterprise@gmail.com';
    
    // Check all users with this email (including deleted ones)
    const allUsers = await pool.query(`
      SELECT id, email, first_name, last_name, google_id, organization_id, deleted_at, created_at
      FROM app.users 
      WHERE email = $1
      ORDER BY created_at
    `, [testEmail]);
    
    console.log(`Found ${allUsers.rows.length} users with email ${testEmail}:`);
    
    allUsers.rows.forEach((user, index) => {
      console.log(`  User ${index + 1}:`, {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        googleId: user.google_id,
        organizationId: user.organization_id,
        deletedAt: user.deleted_at,
        createdAt: user.created_at
      });
    });
    
    // Check active users only
    const activeUsers = await pool.query(`
      SELECT id, email, first_name, last_name, google_id, organization_id, created_at
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
      ORDER BY created_at
    `, [testEmail]);
    
    console.log(`\nActive users: ${activeUsers.rows.length}`);
    
    if (activeUsers.rows.length > 1) {
      console.log('⚠️ WARNING: Multiple active users found!');
      console.log('This could cause the duplicate key constraint error.');
    }
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkDuplicateUsers();

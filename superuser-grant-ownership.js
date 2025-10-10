const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Use postgres superuser credentials
const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'postgres', // Use postgres superuser
  password: 'your_postgres_password_here', // You need to provide the actual postgres password
  ssl: false
});

async function grantOwnershipAsSuperuser() {
  const client = await pool.connect();
  
  try {
    console.log('🔐 Granting ownership as postgres superuser...');
    
    // Read the ownership grant SQL
    const ownershipPath = path.join(__dirname, 'superuser-grant-ownership.sql');
    const ownershipSQL = fs.readFileSync(ownershipPath, 'utf8');
    
    console.log('📄 Executing ownership grant SQL as superuser...');
    
    // Execute the ownership grant
    await client.query(ownershipSQL);
    
    console.log('✅ Ownership granted successfully!');
    
    // Verify ownership
    console.log('\n🔍 Verifying table ownership...');
    const verifyResult = await pool.query(`
      SELECT 
        schemaname,
        tablename,
        tableowner
      FROM pg_tables 
      WHERE schemaname = 'app' 
      AND tablename IN (
        'qr_codes', 'qr_scans', 'chat_threads', 'chat_messages',
        'whatsapp_config', 'whatsapp_templates', 'membership_plans', 'memberships'
      )
      ORDER BY tablename
    `);
    
    console.log('\nTable ownership status:');
    verifyResult.rows.forEach(row => {
      const status = row.tableowner === 'biz365_user' ? '✅' : '❌';
      console.log(`${status} ${row.tablename}: ${row.tableowner}`);
    });
    
  } catch (error) {
    console.error('❌ Ownership grant failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Instructions for the user
console.log(`
🔧 OWNERSHIP GRANT INSTRUCTIONS:

1. You need to run this script with postgres superuser credentials
2. Update the password in this file: 'your_postgres_password_here'
3. Or run the SQL file directly in your database client as postgres user

📄 SQL File: superuser-grant-ownership.sql
🔑 Required: postgres superuser access

Alternative: Run the SQL commands directly in your database management tool
as the postgres user.
`);

// Only run if password is updated
if (process.env.POSTGRES_PASSWORD) {
  pool.config.password = process.env.POSTGRES_PASSWORD;
  grantOwnershipAsSuperuser().catch(console.error);
} else {
  console.log('⚠️  Please set POSTGRES_PASSWORD environment variable or update the script with the correct password');
}

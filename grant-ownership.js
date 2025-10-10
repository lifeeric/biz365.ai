const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function grantOwnership() {
  const client = await pool.connect();
  
  try {
    console.log('🔐 Granting ownership of tables to biz365_user...');
    
    // Read the ownership grant SQL
    const ownershipPath = path.join(__dirname, 'grant-ownership.sql');
    const ownershipSQL = fs.readFileSync(ownershipPath, 'utf8');
    
    console.log('📄 Executing ownership grant SQL...');
    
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
    
    // Check if we can now modify tables
    console.log('\n🧪 Testing table modification permissions...');
    try {
      // Try to add a test column to qr_codes
      await client.query('ALTER TABLE app.qr_codes ADD COLUMN IF NOT EXISTS test_column VARCHAR(10)');
      console.log('✅ Successfully added test column to qr_codes');
      
      // Remove the test column
      await client.query('ALTER TABLE app.qr_codes DROP COLUMN IF EXISTS test_column');
      console.log('✅ Successfully removed test column from qr_codes');
      
      console.log('\n🎉 All permissions are working correctly!');
      
    } catch (testError) {
      console.log('❌ Still having permission issues:', testError.message);
    }
    
  } catch (error) {
    console.error('❌ Ownership grant failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

grantOwnership().catch(console.error);

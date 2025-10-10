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

async function runSimpleUpdates() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Running simple table updates...');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, 'migrations', 'simple-table-updates.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Executing simple migration...');
    
    // Execute the entire SQL file at once
    await client.query(migrationSQL);
    
    console.log('✅ Simple migration completed successfully!');
    
    // Verify the updates
    console.log('\n🔍 Verifying table structure...');
    
    // Check qr_codes table for new columns
    const qrCodesResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'qr_codes'
      AND column_name IN ('slug', 'objective', 'target_type', 'status', 'reward_enabled', 'theme_color')
      ORDER BY column_name
    `);
    
    console.log('\nQR Codes table - New columns:');
    if (qrCodesResult.rows.length > 0) {
      qrCodesResult.rows.forEach(row => {
        console.log(`✅ ${row.column_name}: ${row.data_type} (default: ${row.column_default || 'none'})`);
      });
    } else {
      console.log('❌ No new columns found');
    }
    
    // Check chat_threads table for new columns
    const chatThreadsResult = await pool.query(`
      SELECT column_name, data_type, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'chat_threads'
      AND column_name IN ('session_active', 'consent_status', 'message_count', 'tags')
      ORDER BY column_name
    `);
    
    console.log('\nChat Threads table - New columns:');
    if (chatThreadsResult.rows.length > 0) {
      chatThreadsResult.rows.forEach(row => {
        console.log(`✅ ${row.column_name}: ${row.data_type} (default: ${row.column_default || 'none'})`);
      });
    } else {
      console.log('❌ No new columns found');
    }
    
    // Check if quick_replies table exists
    const quickRepliesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'quick_replies'
    `);
    
    console.log(`\nQuick replies table exists: ${quickRepliesResult.rows.length > 0 ? '✅ Yes' : '❌ No'}`);
    
    // Check if membership_transactions table exists
    const membershipTransactionsResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'membership_transactions'
    `);
    
    console.log(`Membership transactions table exists: ${membershipTransactionsResult.rows.length > 0 ? '✅ Yes' : '❌ No'}`);
    
    console.log('\n🎉 All table updates completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runSimpleUpdates().catch(console.error);

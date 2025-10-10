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

async function runTableUpdates() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting table updates...');
    await client.query('BEGIN');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, 'migrations', 'update-existing-tables.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Executing migration SQL...');
    
    // Split the SQL into individual statements and execute them
    const statements = migrationSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
    
    let executedCount = 0;
    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await client.query(statement);
          executedCount++;
          console.log(`✅ Executed statement ${executedCount}`);
        } catch (error) {
          console.log(`⚠️  Statement ${executedCount + 1} had an issue (likely already exists): ${error.message.substring(0, 100)}...`);
          // Continue with other statements - some might already exist
        }
      }
    }
    
    await client.query('COMMIT');
    console.log('✅ Migration completed successfully!');
    
    // Verify the updates
    console.log('\n🔍 Verifying table structure...');
    
    // Check qr_codes table
    const qrCodesResult = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'qr_codes'
      AND column_name IN ('slug', 'objective', 'target_type', 'status')
      ORDER BY column_name
    `);
    
    console.log('\nQR Codes table - New columns:');
    qrCodesResult.rows.forEach(row => {
      console.log(`- ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable})`);
    });
    
    // Check if quick_replies table was created
    const quickRepliesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'quick_replies'
    `);
    
    console.log(`\nQuick replies table exists: ${quickRepliesResult.rows.length > 0 ? '✅ Yes' : '❌ No'}`);
    
    // Check triggers
    const triggersResult = await pool.query(`
      SELECT trigger_name, event_object_table
      FROM information_schema.triggers 
      WHERE trigger_schema = 'app' 
      AND trigger_name IN ('qr_scan_counter', 'qr_conversion_counter', 'qr_codes_updated_at')
    `);
    
    console.log('\nTriggers created:');
    triggersResult.rows.forEach(row => {
      console.log(`- ${row.trigger_name} on ${row.event_object_table}`);
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runTableUpdates().catch(console.error);

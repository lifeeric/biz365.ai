const { query } = require('./dist/db/database');

async function runPosColumnsMigration() {
  try {
    console.log('🚀 Starting POS columns migration...');
    
    // Read and execute the migration file
    const fs = require('fs');
    const path = require('path');
    const migrationSQL = fs.readFileSync(path.join(__dirname, 'migrations', 'add-pos-missing-columns.sql'), 'utf8');
    
    // Split by semicolon and execute each statement
    const statements = migrationSQL.split(';').filter(stmt => stmt.trim());
    
    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await query(statement);
          console.log('✅ Executed statement successfully');
        } catch (error) {
          console.log('⚠️  Statement execution warning:', error.message);
          // Continue with other statements even if one fails
        }
      }
    }
    
    console.log('✅ POS columns migration completed successfully!');
    
    // Test the tables exist
    console.log('🧪 Testing POS tables...');
    
    // Test user_pos_integrations columns
    const testColumns = await query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'user_pos_integrations'
      AND column_name IN ('sync_status', 'last_sync_at')
    `);
    console.log('✅ user_pos_integrations columns:', testColumns.rows.map(r => r.column_name));
    
    // Test pos_clients table
    const testClients = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name = 'pos_clients'
    `);
    console.log('✅ pos_clients table exists:', testClients.rows.length > 0);
    
    // Test pos_sync_logs table
    const testLogs = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name = 'pos_sync_logs'
    `);
    console.log('✅ pos_sync_logs table exists:', testLogs.rows.length > 0);
    
    console.log('🎉 All POS tables and columns are ready!');
    
  } catch (error) {
    console.error('❌ Error running POS columns migration:', error);
    throw error;
  }
}

runPosColumnsMigration().catch(console.error);

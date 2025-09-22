const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function runPosFunctionsMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting POS functions migration...');
    
    // Read and execute the migration file
    const fs = require('fs');
    const path = require('path');
    const migrationSQL = fs.readFileSync(path.join(__dirname, 'migrations', 'add-pos-functions.sql'), 'utf8');
    
    await client.query(migrationSQL);
    
    console.log('✅ POS functions migration completed successfully!');
    
    // Test the functions
    console.log('🧪 Testing POS functions...');
    
    // Test get_user_pos_integrations function
    const testIntegrations = await client.query(`
      SELECT app.get_user_pos_integrations('test@example.com') as integrations
    `);
    console.log('✅ get_user_pos_integrations function works');
    
    // Test get_user_pos_clients function
    const testClients = await client.query(`
      SELECT app.get_user_pos_clients('test@example.com', NULL) as clients
    `);
    console.log('✅ get_user_pos_clients function works');
    
    console.log('🎉 All POS functions are working correctly!');
    
  } catch (error) {
    console.error('❌ Error running POS functions migration:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runPosFunctionsMigration().catch(console.error);

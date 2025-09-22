const { Pool } = require('pg');
require('dotenv').config({ path: './production.env' });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL not found in environment variables');
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: false
});

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('Running businesses table migration...');
    
    // Read the migration file
    const fs = require('fs');
    const migrationSQL = fs.readFileSync('./migrations/add-businesses-table.sql', 'utf8');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ Businesses table migration completed successfully!');
    
    // Test the migration by checking if tables exist
    const tablesCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name IN ('businesses', 'reviews', 'business_platform_connections')
    `);
    
    console.log('Created tables:', tablesCheck.rows.map(row => row.table_name));
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration().catch(console.error);

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function checkDatabase() {
  try {
    console.log('Checking database connection...');
    await pool.query('SELECT 1');
    console.log('✓ Database connection successful');

    // Check if app schema exists
    const schemaResult = await pool.query(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name = 'app'
    `);
    
    if (schemaResult.rows.length === 0) {
      console.log('❌ app schema does not exist');
      console.log('Creating app schema...');
      await pool.query('CREATE SCHEMA app');
      console.log('✓ app schema created');
    } else {
      console.log('✓ app schema exists');
    }

    // Check if oauth_errors table exists
    const tableResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' AND table_name = 'oauth_errors'
    `);
    
    if (tableResult.rows.length === 0) {
      console.log('❌ oauth_errors table does not exist');
      console.log('Creating oauth_errors table...');
      
      // Read and execute the OAuth errors migration
      const fs = require('fs');
      const path = require('path');
      const migrationSQL = fs.readFileSync(path.join(__dirname, '../db/migrations/13-create-oauth-errors.sql'), 'utf8');
      
      await pool.query(migrationSQL);
      console.log('✓ oauth_errors table created');
    } else {
      console.log('✓ oauth_errors table exists');
    }

    console.log('✓ Database setup complete');
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();

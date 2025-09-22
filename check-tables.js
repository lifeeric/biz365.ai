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

async function checkTables() {
  const client = await pool.connect();
  
  try {
    console.log('Checking all tables in app schema...');
    
    // Check all tables
    const tables = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      ORDER BY table_name
    `);
    
    console.log('Existing tables:', tables.rows.map(row => row.table_name));
    
    // Check businesses table structure
    const businessesColumns = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'businesses'
      ORDER BY ordinal_position
    `);
    
    console.log('\nBusinesses table columns:');
    businessesColumns.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check if reviews table exists
    const reviewsExists = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'reviews'
      )
    `);
    
    if (reviewsExists.rows[0].exists) {
      console.log('\nReviews table exists. Checking structure...');
      const reviewsColumns = await client.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'reviews'
        ORDER BY ordinal_position
      `);
      
      console.log('Reviews table columns:');
      reviewsColumns.rows.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
    } else {
      console.log('\n❌ Reviews table does not exist!');
    }
    
    // Check if business_platform_connections table exists
    const connectionsExists = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'business_platform_connections'
      )
    `);
    
    if (connectionsExists.rows[0].exists) {
      console.log('\nBusiness platform connections table exists.');
    } else {
      console.log('\n❌ Business platform connections table does not exist!');
    }
    
  } catch (error) {
    console.error('❌ Error checking tables:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

checkTables().catch(console.error);

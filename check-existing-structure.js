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

async function checkStructure() {
  const client = await pool.connect();
  
  try {
    console.log('Checking existing table structure...');
    
    // Check reviews table structure
    const reviewsColumns = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'reviews'
      ORDER BY ordinal_position
    `);
    
    console.log('\nReviews table columns:');
    reviewsColumns.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check if we can query the reviews table
    try {
      const testQuery = await client.query(`
        SELECT COUNT(*) as count FROM app.reviews LIMIT 1
      `);
      console.log(`\n✅ Can query reviews table: ${testQuery.rows[0].count} records`);
    } catch (error) {
      console.log(`\n❌ Cannot query reviews table: ${error.message}`);
    }
    
    // Check businesses table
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
    
    // Test if we can query businesses
    try {
      const testQuery = await client.query(`
        SELECT COUNT(*) as count FROM app.businesses LIMIT 1
      `);
      console.log(`\n✅ Can query businesses table: ${testQuery.rows[0].count} records`);
    } catch (error) {
      console.log(`\n❌ Cannot query businesses table: ${error.message}`);
    }
    
  } catch (error) {
    console.error('❌ Error checking structure:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

checkStructure().catch(console.error);

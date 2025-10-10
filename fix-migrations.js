const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function checkAndFixTables() {
  try {
    console.log('Checking existing tables...');
    
    // Check existing tables
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name LIKE '%qr%' OR table_name LIKE '%chat%' OR table_name LIKE '%whatsapp%' OR table_name LIKE '%membership%'
      ORDER BY table_name
    `);
    
    console.log('\nExisting tables that might conflict:');
    tablesResult.rows.forEach(row => console.log(`- ${row.table_name}`));
    
    // Check if qr_codes table exists and what columns it has
    const qrCodesExists = tablesResult.rows.some(row => row.table_name === 'qr_codes');
    if (qrCodesExists) {
      console.log('\nChecking existing qr_codes table structure:');
      const columnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'qr_codes'
        ORDER BY ordinal_position
      `);
      
      columnsResult.rows.forEach(row => {
        console.log(`- ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable}, default: ${row.column_default || 'none'})`);
      });
      
      // Check if slug column exists
      const hasSlug = columnsResult.rows.some(row => row.column_name === 'slug');
      console.log(`\nSlug column exists: ${hasSlug}`);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkAndFixTables();

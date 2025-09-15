const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkTable() {
  try {
    console.log('🔍 Checking NFC tags table structure...');
    
    const result = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'nfc_tags' 
      AND table_schema = 'app' 
      ORDER BY ordinal_position
    `);
    
    console.log('\n📋 NFC Tags Table Columns:');
    console.log('================================');
    result.rows.forEach(row => {
      console.log(`${row.column_name.padEnd(20)} | ${row.data_type.padEnd(15)} | ${row.is_nullable} | ${row.column_default || 'NULL'}`);
    });
    
    // Check if table exists and has data
    const countResult = await pool.query('SELECT COUNT(*) as total FROM app.nfc_tags');
    console.log(`\n📊 Total records in nfc_tags: ${countResult.rows[0].total}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkTable();

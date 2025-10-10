const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'biz365',
  user: 'app',
  password: process.env.DB_PASSWORD || 'biz365_db_password_2024',
  ssl: false
});

async function checkTables() {
  try {
    console.log('Checking existing tables...');
    
    // Check if tables exist
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name IN ('qr_codes', 'chat_threads', 'whatsapp_config', 'membership_plans', 'memberships', 'whatsapp_templates')
      ORDER BY table_name
    `);
    
    console.log('\nExisting tables:');
    tablesResult.rows.forEach(row => console.log(`- ${row.table_name}`));
    
    // Check columns for qr_codes if it exists
    if (tablesResult.rows.some(row => row.table_name === 'qr_codes')) {
      console.log('\nChecking qr_codes columns:');
      const columnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'qr_codes'
        ORDER BY ordinal_position
      `);
      
      columnsResult.rows.forEach(row => {
        console.log(`- ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable})`);
      });
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkTables();

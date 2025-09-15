const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkSchema() {
  try {
    console.log('🔍 CHECKING DATABASE SCHEMA\n');
    console.log('=' .repeat(50));
    
    // Check organizations table
    console.log('📋 Organizations Table:');
    const orgColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'organizations'
      ORDER BY ordinal_position;
    `);
    
    if (orgColumns.rows.length > 0) {
      orgColumns.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
    } else {
      console.log('  ❌ Organizations table does not exist');
    }
    
    // Check users table
    console.log('\n📋 Users Table:');
    const userColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    if (userColumns.rows.length > 0) {
      userColumns.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
    } else {
      console.log('  ❌ Users table does not exist');
    }
    
    // Check nfc_tags table
    console.log('\n📋 NFC Tags Table:');
    const nfcColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'nfc_tags'
      ORDER BY ordinal_position;
    `);
    
    if (nfcColumns.rows.length > 0) {
      nfcColumns.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
    } else {
      console.log('  ❌ NFC Tags table does not exist');
    }
    
    // Check what tables exist
    console.log('\n📋 All Tables in app schema:');
    const allTables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app'
      ORDER BY table_name;
    `);
    
    allTables.rows.forEach(table => {
      console.log(`  - ${table.table_name}`);
    });
    
  } catch (error) {
    console.error('❌ Error checking schema:', error);
  } finally {
    await pool.end();
  }
}

checkSchema();

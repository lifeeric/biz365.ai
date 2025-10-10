const { Pool } = require('pg');

const pool = new Pool({
  host: '89.117.75.191',
  port: 5432,
  database: 'postgres',
  user: 'biz365_user',
  password: 'asdfghjkl',
  ssl: false
});

async function findBizTagTables() {
  try {
    console.log('🔍 SEARCHING FOR BIZTAG/NFC RELATED TABLES\n');
    
    // Search for all tables with 'nfc', 'tag', 'biz' in name
    const tables = await pool.query(`
      SELECT table_name, 
             (SELECT COUNT(*) FROM information_schema.columns 
              WHERE table_schema = 'app' AND table_name = t.table_name) as column_count
      FROM information_schema.tables t
      WHERE table_schema = 'app' 
      AND table_type = 'BASE TABLE'
      AND (table_name LIKE '%nfc%' OR table_name LIKE '%tag%' OR table_name LIKE '%biz%')
      ORDER BY table_name
    `);

    console.log(`Found ${tables.rows.length} related tables:\n`);
    
    for (const table of tables.rows) {
      console.log(`📋 ${table.table_name} (${table.column_count} columns)`);
      
      // Get structure
      const cols = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'app' AND table_name = $1
        ORDER BY ordinal_position
      `, [table.table_name]);
      
      cols.rows.forEach(col => {
        console.log(`   • ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : ''}`);
      });
      
      // Get count
      const count = await pool.query(`SELECT COUNT(*) as count FROM app.${table.table_name}`);
      console.log(`   Records: ${count.rows[0].count}\n`);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await pool.end();
  }
}

findBizTagTables();

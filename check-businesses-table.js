const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function checkBusinessesTable() {
  try {
    console.log('🔍 Checking businesses table structure...');
    
    // Check if table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'businesses'
      );
    `);
    
    console.log('✅ Table exists:', tableExists.rows[0].exists);
    
    if (tableExists.rows[0].exists) {
      // Get table structure
      const structure = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'businesses'
        ORDER BY ordinal_position;
      `);
      
      console.log('📋 Table structure:');
      structure.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
      });
      
      // Check if we can query the table
      const count = await pool.query('SELECT COUNT(*) FROM app.businesses');
      console.log('📊 Total businesses:', count.rows[0].count);
      
      // Test a simple query
      const testQuery = await pool.query(`
        SELECT id, name, organization_id, created_at 
        FROM app.businesses 
        LIMIT 5
      `);
      
      console.log('🧪 Test query results:');
      testQuery.rows.forEach(row => {
        console.log(`  - ${row.name} (ID: ${row.id}, Org: ${row.organization_id})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error checking businesses table:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    await pool.end();
  }
}

checkBusinessesTable();

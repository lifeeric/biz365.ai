const { Pool } = require('pg');

async function checkDBSchema() {
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🔍 Checking database schema...');
    
    // Check OAuth/User related tables
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
        AND (table_name LIKE '%oauth%' OR table_name LIKE '%user%' OR table_name LIKE '%session%')
      ORDER BY table_name
    `);
    
    console.log('OAuth/User related tables:');
    result.rows.forEach(row => console.log('  -', row.table_name));
    
    // Check constraints and indexes
    const constraints = await pool.query(`
      SELECT 
        tc.constraint_name,
        tc.table_name,
        tc.constraint_type,
        kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu 
        ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'app' 
        AND tc.table_name IN ('users', 'oauth_accounts', 'otp_requests')
      ORDER BY tc.table_name, tc.constraint_type
    `);
    
    console.log('\nConstraints:');
    constraints.rows.forEach(row => {
      console.log(`  ${row.table_name}.${row.column_name}: ${row.constraint_type}`);
    });
    
  } catch (error) {
    console.error('❌ Error checking schema:', error.message);
  } finally {
    await pool.end();
  }
}

checkDBSchema();

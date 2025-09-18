const { pool } = require('./dist/db/database.js');

async function checkOrgId() {
  try {
    console.log('🔍 Checking organization_id column...\n');
    
    // Check if organization_id column exists
    const result = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'organization_id'
    `);
    
    console.log('organization_id column exists:', result.rows.length > 0);
    
    if (result.rows.length > 0) {
      // Check data in the column
      const data = await pool.query(`
        SELECT COUNT(*) as total, 
               COUNT(organization_id) as with_org_id 
        FROM app.users
      `);
      
      console.log('Users with organization_id:', data.rows[0]);
      
      // Show sample data
      const sample = await pool.query(`
        SELECT id, email, organization_id 
        FROM app.users 
        LIMIT 3
      `);
      
      console.log('\nSample user data:');
      sample.rows.forEach(row => {
        console.log(`  - ${row.email}: org_id = ${row.organization_id}`);
      });
    } else {
      console.log('❌ organization_id column does not exist!');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkOrgId();

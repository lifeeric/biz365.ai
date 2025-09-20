const { Pool } = require('pg');

async function testDirectQuery() {
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🧪 Testing direct query...');
    
    const result = await pool.query(`
      SELECT id, email, organization_id, google_id 
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, ['crunchyenterprise@gmail.com']);
    
    console.log('Direct query result:', result.rows[0]);
    
    if (result.rows.length > 0) {
      console.log('✅ User exists, OAuth should work');
      
      // Test updating the user
      const updateResult = await pool.query(`
        UPDATE app.users 
        SET updated_at = NOW() 
        WHERE id = $1
        RETURNING id, email, updated_at
      `, [result.rows[0].id]);
      
      console.log('Update test result:', updateResult.rows[0]);
    } else {
      console.log('❌ User not found');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testDirectQuery();

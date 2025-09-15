const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkDatabase() {
  try {
    console.log('🔍 Checking database schema...\n');
    
    // Check users table structure
    const usersResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users' 
      ORDER BY ordinal_position
    `);
    
    console.log('=== USERS TABLE STRUCTURE ===');
    usersResult.rows.forEach(row => {
      console.log(`${row.column_name}: ${row.data_type} (${row.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check if there are any OAuth-related tables
    const oauthTables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name LIKE '%oauth%' OR table_name LIKE '%auth%'
    `);
    
    console.log('\n=== OAUTH/AUTH TABLES ===');
    if (oauthTables.rows.length > 0) {
      oauthTables.rows.forEach(row => {
        console.log(`- ${row.table_name}`);
      });
    } else {
      console.log('No OAuth/Auth tables found');
    }
    
    // Check if users table has OAuth-related columns
    const oauthColumns = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users' 
      AND (column_name LIKE '%oauth%' OR column_name LIKE '%google%' OR column_name LIKE '%apple%')
    `);
    
    console.log('\n=== OAUTH-RELATED COLUMNS IN USERS TABLE ===');
    if (oauthColumns.rows.length > 0) {
      oauthColumns.rows.forEach(row => {
        console.log(`- ${row.column_name}: ${row.data_type}`);
      });
    } else {
      console.log('No OAuth-related columns found in users table');
    }
    
    // Check sample user data
    const sampleUsers = await pool.query(`
      SELECT id, email, first_name, last_name, created_at 
      FROM app.users 
      LIMIT 3
    `);
    
    console.log('\n=== SAMPLE USER DATA ===');
    sampleUsers.rows.forEach(user => {
      console.log(`ID: ${user.id}, Email: ${user.email}, Name: ${user.first_name} ${user.last_name}`);
    });
    
  } catch (error) {
    console.error('❌ Database error:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();

const { Pool } = require('pg');
require('dotenv').config();

async function checkDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false // Disable SSL for local development
  });

  try {
    console.log('🔍 Connecting to database...');
    
    // Test connection
    const client = await pool.connect();
    console.log('✅ Database connected successfully!');
    
    // Check if users table exists and its structure
    console.log('\n📋 Checking users table structure...');
    const usersTableQuery = `
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `;
    
    const usersTableResult = await client.query(usersTableQuery);
    
    if (usersTableResult.rows.length === 0) {
      console.log('❌ Users table not found in app schema');
      
      // Check if it exists in public schema
      const publicUsersQuery = `
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'users'
        ORDER BY ordinal_position;
      `;
      
      const publicUsersResult = await client.query(publicUsersQuery);
      if (publicUsersResult.rows.length > 0) {
        console.log('✅ Found users table in public schema:');
        publicUsersResult.rows.forEach(col => {
          console.log(`  - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
        });
      } else {
        console.log('❌ Users table not found in any schema');
      }
    } else {
      console.log('✅ Found users table in app schema:');
      usersTableResult.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
      });
    }
    
    // Check for google_id column specifically
    console.log('\n🔍 Checking for google_id column...');
    const googleIdQuery = `
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      AND column_name = 'google_id'
      AND table_schema IN ('app', 'public');
    `;
    
    const googleIdResult = await client.query(googleIdQuery);
    if (googleIdResult.rows.length > 0) {
      console.log('✅ google_id column found:', googleIdResult.rows[0]);
    } else {
      console.log('❌ google_id column not found');
    }
    
    // Check existing users with google_id
    console.log('\n👥 Checking existing users with google_id...');
    const usersWithGoogleIdQuery = `
      SELECT id, email, google_id, first_name, last_name, created_at
      FROM app.users 
      WHERE google_id IS NOT NULL
      LIMIT 5;
    `;
    
    try {
      const usersResult = await client.query(usersWithGoogleIdQuery);
      if (usersResult.rows.length > 0) {
        console.log('✅ Users with google_id found:');
        usersResult.rows.forEach(user => {
          console.log(`  - ${user.email} (${user.google_id}) - ${user.first_name} ${user.last_name}`);
        });
      } else {
        console.log('ℹ️ No users with google_id found');
      }
    } catch (error) {
      console.log('❌ Error querying users:', error.message);
    }
    
    // Check all tables in app schema
    console.log('\n📊 All tables in app schema:');
    const tablesQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app'
      ORDER BY table_name;
    `;
    
    const tablesResult = await client.query(tablesQuery);
    if (tablesResult.rows.length > 0) {
      tablesResult.rows.forEach(table => {
        console.log(`  - ${table.table_name}`);
      });
    } else {
      console.log('❌ No tables found in app schema');
    }
    
    // Check database connection details
    console.log('\n🔧 Database connection info:');
    const dbInfoQuery = 'SELECT current_database(), current_user, version();';
    const dbInfoResult = await client.query(dbInfoQuery);
    console.log(`  - Database: ${dbInfoResult.rows[0].current_database}`);
    console.log(`  - User: ${dbInfoResult.rows[0].current_user}`);
    console.log(`  - Version: ${dbInfoResult.rows[0].version.split(' ')[0]}`);
    
    client.release();
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

checkDatabase();

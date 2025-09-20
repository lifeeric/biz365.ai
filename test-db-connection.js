const { Pool } = require('pg');
require('dotenv').config();

async function testDatabaseConnection() {
  console.log('🔍 TESTING DATABASE CONNECTION\n');
  console.log('='.repeat(60));
  
  console.log('1️⃣ Environment Variables:');
  console.log('DATABASE_URL:', process.env.DATABASE_URL ? 'SET' : 'NOT SET');
  console.log('NODE_ENV:', process.env.NODE_ENV || 'development');
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log('\n2️⃣ Testing basic connection...');
    const result = await pool.query('SELECT NOW() as current_time');
    console.log('✅ Database connection successful:', result.rows[0].current_time);
    
    console.log('\n3️⃣ Checking if app schema exists...');
    const schemaCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.schemata 
        WHERE schema_name = 'app'
      );
    `);
    console.log('App schema exists:', schemaCheck.rows[0].exists);
    
    if (schemaCheck.rows[0].exists) {
      console.log('\n4️⃣ Checking app.users table...');
      const usersCheck = await pool.query(`
        SELECT COUNT(*) as count FROM app.users;
      `);
      console.log('Users count:', usersCheck.rows[0].count);
      
      console.log('\n5️⃣ Checking user_onboarding_steps table...');
      const onboardingCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'app' 
          AND table_name = 'user_onboarding_steps'
        );
      `);
      console.log('user_onboarding_steps table exists:', onboardingCheck.rows[0].exists);
    }
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Error code:', error.code);
    console.error('Error detail:', error.detail);
  } finally {
    await pool.end();
  }
}

// Run the test
testDatabaseConnection().catch(console.error);

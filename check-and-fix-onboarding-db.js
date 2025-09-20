const { Pool } = require('pg');
require('dotenv').config();

async function checkAndFixOnboardingDB() {
  console.log('🔍 CHECKING AND FIXING ONBOARDING DATABASE SCHEMA\n');
  console.log('='.repeat(60));
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log('1️⃣ Checking if user_onboarding_steps table exists...');
    
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'user_onboarding_steps'
      );
    `);
    
    const tableExists = tableCheck.rows[0].exists;
    console.log('Table exists:', tableExists);
    
    if (!tableExists) {
      console.log('\n2️⃣ Creating user_onboarding_steps table...');
      await pool.query(`
        CREATE TABLE app.user_onboarding_steps (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
          step_name text NOT NULL,
          completed boolean NOT NULL DEFAULT false,
          step_data jsonb,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          UNIQUE(user_id, step_name)
        );
      `);
      console.log('✅ user_onboarding_steps table created');
    } else {
      console.log('✅ user_onboarding_steps table already exists');
    }
    
    console.log('\n3️⃣ Checking table structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'user_onboarding_steps'
      ORDER BY ordinal_position;
    `);
    
    console.log('Columns in user_onboarding_steps:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
    });
    
    console.log('\n4️⃣ Checking for missing columns...');
    const requiredColumns = ['id', 'user_id', 'step_name', 'completed', 'step_data', 'created_at', 'updated_at'];
    const existingColumns = columns.rows.map(col => col.column_name);
    
    for (const col of requiredColumns) {
      if (!existingColumns.includes(col)) {
        console.log(`❌ Missing column: ${col}`);
      } else {
        console.log(`✅ Column exists: ${col}`);
      }
    }
    
    console.log('\n5️⃣ Testing database connection...');
    const testResult = await pool.query('SELECT NOW() as current_time');
    console.log('✅ Database connection successful:', testResult.rows[0].current_time);
    
    console.log('\n6️⃣ Checking users table...');
    const usersCheck = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('Users table columns:');
    usersCheck.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('Full error:', error);
  } finally {
    await pool.end();
  }
}

// Run the check
checkAndFixOnboardingDB().catch(console.error);

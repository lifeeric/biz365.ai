const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkOnboardingDatabase() {
  try {
    console.log('🔍 Checking onboarding database schema...');
    
    // Check if user_onboarding_steps table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'user_onboarding_steps'
      );
    `);
    
    console.log('📋 Table exists:', tableCheck.rows[0].exists);
    
    if (tableCheck.rows[0].exists) {
      // Check table structure
      const structure = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_schema = 'app' 
        AND table_name = 'user_onboarding_steps'
        ORDER BY ordinal_position;
      `);
      
      console.log('🏗️ Table structure:');
      structure.rows.forEach(col => {
        console.log(`   - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'}`);
      });
      
      // Check if we can insert data
      try {
        const testInsert = await pool.query(`
          INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data)
          VALUES ($1, 'test_step', true, $2)
          ON CONFLICT (user_id, step_name) DO NOTHING
        `, ['00000000-0000-0000-0000-000000000000', JSON.stringify({test: true})]);
        
        console.log('✅ Can insert data: YES');
        
        // Clean up test data
        await pool.query(`
          DELETE FROM app.user_onboarding_steps 
          WHERE user_id = $1 AND step_name = 'test_step'
        `, ['00000000-0000-0000-0000-000000000000']);
        
      } catch (insertError) {
        console.log('❌ Can insert data: NO');
        console.log('   Error:', insertError.message);
      }
    }
    
    // Check users table for onboarding_completed column
    const userColumns = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users'
      AND column_name = 'onboarding_completed';
    `);
    
    if (userColumns.rows.length > 0) {
      console.log('✅ onboarding_completed column exists in users table');
    } else {
      console.log('❌ onboarding_completed column missing from users table');
    }
    
  } catch (error) {
    console.error('❌ Error checking database:', error.message);
  } finally {
    await pool.end();
  }
}

// Run the check
checkOnboardingDatabase();

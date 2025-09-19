const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkOnboardingColumn() {
  try {
    console.log('🔍 Checking onboarding_completed column...');
    
    // Check if onboarding_completed column exists
    const columnCheck = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
        AND table_name = 'users' 
        AND column_name = 'onboarding_completed'
    `);
    
    if (columnCheck.rows.length === 0) {
      console.log('❌ onboarding_completed column does not exist');
      
      // Add the column
      console.log('🔧 Adding onboarding_completed column...');
      await pool.query(`
        ALTER TABLE app.users 
        ADD COLUMN onboarding_completed BOOLEAN DEFAULT FALSE
      `);
      console.log('✅ onboarding_completed column added');
    } else {
      console.log('✅ onboarding_completed column exists:', columnCheck.rows[0]);
    }
    
    // Test the OAuth callback query
    console.log('\n🔍 Testing OAuth callback query...');
    const testResult = await pool.query(`
      SELECT onboarding_completed 
      FROM app.users 
      WHERE id = $1
    `, ['b2f05c27-bc68-4e66-a295-4c434aa8087a']);
    
    console.log('✅ OAuth callback query works:', testResult.rows[0]);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

checkOnboardingColumn();

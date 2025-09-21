const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function setupOnboardingDatabase() {
  try {
    console.log('🚀 Setting up onboarding database schema...');
    
    // Read the SQL file
    const sqlFile = path.join(__dirname, 'onboarding-schema.sql');
    const sqlContent = fs.readFileSync(sqlFile, 'utf8');
    
    // Execute the SQL
    await pool.query(sqlContent);
    
    console.log('✅ Onboarding database schema created successfully!');
    console.log('📋 Tables created:');
    console.log('   - app.user_onboarding_steps');
    console.log('🔧 Functions created:');
    console.log('   - app.update_user_onboarding_status()');
    console.log('   - app.get_user_onboarding_progress()');
    console.log('⚡ Triggers created:');
    console.log('   - trigger_update_onboarding_status');
    console.log('');
    console.log('🎉 Ready to handle onboarding data!');
    
  } catch (error) {
    console.error('❌ Error setting up onboarding database:', error.message);
    console.error('Stack trace:', error.stack);
  } finally {
    await pool.end();
  }
}

// Run the setup
setupOnboardingDatabase();

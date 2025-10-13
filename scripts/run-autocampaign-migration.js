const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// Database connection configuration
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false // Set to false for local development
});

async function runAutoCampaignMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting AutoCampaign module migration...');
    
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, '..', 'migrations', 'create-autocampaign-module.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ AutoCampaign module migration completed successfully!');
    console.log('📊 Created tables:');
    console.log('   - app.autocampaign_drafts');
    console.log('   - app.autocampaign_history');
    console.log('   - app.autocampaign_templates');
    console.log('   - app.autocampaign_settings');
    console.log('   - app.autocampaign_execution_logs');
    console.log('🔧 Created functions:');
    console.log('   - generate_autocampaign_id()');
    console.log('   - update_autocampaign_updated_at()');
    console.log('📈 Created indexes for performance optimization');
    console.log('🎯 Inserted default templates and settings');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the migration
runAutoCampaignMigration()
  .then(() => {
    console.log('🎉 AutoCampaign module setup complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Migration failed:', error);
    process.exit(1);
  });

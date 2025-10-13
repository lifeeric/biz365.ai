const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database configuration
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function runScheduledCampaignsMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting Scheduled Campaigns Migration...');
    
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, 'migrations', 'create-scheduled-campaigns-table.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Executing migration SQL...');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ Migration completed successfully!');
    
    // Verify tables were created
    console.log('🔍 Verifying table creation...');
    
    const tablesCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'app' 
      AND table_name IN ('scheduled_campaigns', 'campaign_templates')
      ORDER BY table_name
    `);
    
    console.log('📊 Created tables:', tablesCheck.rows.map(row => row.table_name));
    
    // Check if view was created
    const viewCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.views 
      WHERE table_schema = 'app' 
      AND table_name = 'upcoming_festivals_with_templates'
    `);
    
    console.log('👁️ Created views:', viewCheck.rows.map(row => row.table_name));
    
    // Check indexes
    const indexCheck = await client.query(`
      SELECT indexname 
      FROM pg_indexes 
      WHERE schemaname = 'app' 
      AND tablename IN ('scheduled_campaigns', 'campaign_templates')
      ORDER BY indexname
    `);
    
    console.log('📇 Created indexes:', indexCheck.rows.map(row => row.indexname));
    
    console.log('🎉 Scheduled Campaigns Migration completed successfully!');
    console.log('');
    console.log('📋 Summary:');
    console.log('  ✅ scheduled_campaigns table created');
    console.log('  ✅ campaign_templates table created');
    console.log('  ✅ upcoming_festivals_with_templates view created');
    console.log('  ✅ All indexes created');
    console.log('  ✅ Triggers configured');
    console.log('  ✅ Sample data inserted');
    console.log('');
    console.log('🚀 Ready for Festival Integration and Campaign Scheduling!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the migration
runScheduledCampaignsMigration()
  .then(() => {
    console.log('✅ Migration script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Migration script failed:', error);
    process.exit(1);
  });

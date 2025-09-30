const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function runAdminCalendarMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Starting Admin Calendar Migration...');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, 'migrations', '20240130000006-add-admin-calendar-fields.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Migration SQL loaded');
    
    // Execute the migration
    await client.query(migrationSQL);
    
    console.log('✅ Admin Calendar Migration completed successfully!');
    
    // Verify the changes
    const result = await client.query(`
      SELECT 
          column_name, 
          data_type, 
          is_nullable,
          column_default
      FROM information_schema.columns 
      WHERE table_name = 'campaign_events' 
      AND column_name IN ('title', 'banner_image')
      ORDER BY column_name;
    `);
    
    console.log('🔍 Verification Results:');
    console.table(result.rows);
    
    // Check if indexes were created
    const indexResult = await client.query(`
      SELECT indexname, indexdef 
      FROM pg_indexes 
      WHERE tablename = 'campaign_events' 
      AND indexname LIKE '%title%' OR indexname LIKE '%banner_image%';
    `);
    
    console.log('📊 Indexes created:');
    console.table(indexResult.rows);
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// Run the migration
runAdminCalendarMigration()
  .then(() => {
    console.log('🎉 Admin Calendar Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Migration failed:', error);
    process.exit(1);
  });

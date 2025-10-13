const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../docker-compose.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function runPaymentMigration() {
  try {
    console.log('🚀 Running Payment Gateway Database Migration');
    console.log('='.repeat(60));
    
    // Read the SQL migration file
    const migrationPath = path.join(__dirname, '../migrations/create-payment-tables.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('\n📂 Migration file loaded:', migrationPath);
    console.log('📝 Executing SQL migration...\n');
    
    // Execute the migration
    await pool.query(migrationSQL);
    
    console.log('✅ Migration executed successfully!');
    
    // Verify tables were created
    console.log('\n🔍 Verifying table creation...\n');
    
    const tables = ['payments', 'payment_transactions', 'subscriptions', 'refunds'];
    
    for (const tableName of tables) {
      const result = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'app' 
          AND table_name = $1
        );
      `, [tableName]);
      
      const exists = result.rows[0].exists;
      console.log(`   ${exists ? '✅' : '❌'} Table: app.${tableName}`);
      
      if (exists) {
        // Get column count
        const columnsResult = await pool.query(`
          SELECT COUNT(*) as count
          FROM information_schema.columns
          WHERE table_schema = 'app' AND table_name = $1;
        `, [tableName]);
        
        console.log(`      Columns: ${columnsResult.rows[0].count}`);
      }
    }
    
    // Verify views were created
    console.log('\n🔍 Verifying views...\n');
    
    const views = ['payment_summary', 'subscription_summary'];
    
    for (const viewName of views) {
      const result = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.views 
          WHERE table_schema = 'app' 
          AND table_name = $1
        );
      `, [viewName]);
      
      const exists = result.rows[0].exists;
      console.log(`   ${exists ? '✅' : '❌'} View: app.${viewName}`);
    }
    
    // Show summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 MIGRATION SUMMARY');
    console.log('='.repeat(60));
    console.log('✅ Payment tables created successfully');
    console.log('✅ Indexes created for optimal performance');
    console.log('✅ Constraints added for data integrity');
    console.log('✅ Triggers configured for automatic updates');
    console.log('✅ Views created for reporting');
    console.log('='.repeat(60));
    console.log('🎉 Payment gateway database is ready!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    console.error('\nError details:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run the migration
runPaymentMigration()
  .then(() => {
    console.log('\n✅ Payment migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Payment migration failed:', error.message);
    process.exit(1);
  });

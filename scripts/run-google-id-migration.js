const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'production.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function runMigration() {
  try {
    console.log('🚀 Starting google_id column migration...');
    console.log('📊 Database:', process.env.DATABASE_URL?.replace(/:[^:]*@/, ':****@'));

    // Read the migration file
    const migrationSQL = fs.readFileSync(
      path.join(__dirname, '..', 'migrations', 'add-google-id-column.sql'),
      'utf8'
    );

    // Execute the migration
    console.log('⚙️  Executing migration...');
    const result = await pool.query(migrationSQL);
    
    console.log('✅ Migration completed successfully!');
    
    // Verify the column was added
    const checkResult = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'users'
        AND column_name = 'google_id'
    `);

    if (checkResult.rows.length > 0) {
      console.log('✅ Verified: google_id column exists');
      console.log('   Column details:', checkResult.rows[0]);
    } else {
      console.log('⚠️  Warning: Could not verify google_id column');
    }

    // Check for any existing data
    const dataCheckResult = await pool.query(`
      SELECT COUNT(*) as count
      FROM app.users
      WHERE google_id IS NOT NULL
    `);
    
    console.log(`📊 Users with google_id: ${dataCheckResult.rows[0].count}`);

    // Check oauth_accounts table for potential migration
    const oauthCheckResult = await pool.query(`
      SELECT COUNT(*) as count
      FROM app.oauth_accounts
      WHERE provider = 'google'
    `);
    
    console.log(`📊 Google OAuth accounts: ${oauthCheckResult.rows[0].count}`);

    console.log('\n✅ All done! The google_id column is now available for Google OAuth authentication.');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();


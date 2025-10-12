const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'production.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function checkSchema() {
  try {
    console.log('🔍 Checking app.users table schema...\n');
    console.log('📊 Database:', process.env.DATABASE_URL?.replace(/:[^:]*@/, ':****@'));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Get all columns from users table
    const columnsResult = await pool.query(`
      SELECT 
        column_name, 
        data_type, 
        character_maximum_length,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'users'
      ORDER BY ordinal_position
    `);

    console.log('📋 ALL COLUMNS IN app.users TABLE:\n');
    columnsResult.rows.forEach((col, idx) => {
      const nullable = col.is_nullable === 'YES' ? '(nullable)' : '(NOT NULL)';
      const defaultVal = col.column_default ? `DEFAULT: ${col.column_default}` : '';
      console.log(`${idx + 1}. ${col.column_name}`);
      console.log(`   Type: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${nullable}`);
      if (defaultVal) console.log(`   ${defaultVal}`);
      console.log('');
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check specifically for google_id
    const googleIdCheck = await pool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'users'
        AND column_name = 'google_id'
    `);

    if (googleIdCheck.rows.length > 0) {
      console.log('✅ google_id column EXISTS in app.users table');
      console.log('   Details:', googleIdCheck.rows[0]);
    } else {
      console.log('❌ google_id column NOT FOUND in app.users table');
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check indexes on google_id
    const indexCheck = await pool.query(`
      SELECT
        indexname,
        indexdef
      FROM pg_indexes
      WHERE schemaname = 'app'
        AND tablename = 'users'
        AND indexdef LIKE '%google_id%'
    `);

    if (indexCheck.rows.length > 0) {
      console.log('📊 INDEXES on google_id:');
      indexCheck.rows.forEach(idx => {
        console.log(`   - ${idx.indexname}`);
        console.log(`     ${idx.indexdef}\n`);
      });
    } else {
      console.log('📊 No indexes found on google_id column');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check constraints
    const constraintCheck = await pool.query(`
      SELECT
        conname as constraint_name,
        contype as constraint_type,
        pg_get_constraintdef(oid) as definition
      FROM pg_constraint
      WHERE conrelid = 'app.users'::regclass
        AND conname LIKE '%google%'
    `);

    if (constraintCheck.rows.length > 0) {
      console.log('🔒 CONSTRAINTS related to google_id:');
      constraintCheck.rows.forEach(con => {
        const type = {
          'u': 'UNIQUE',
          'c': 'CHECK',
          'f': 'FOREIGN KEY',
          'p': 'PRIMARY KEY'
        }[con.constraint_type] || con.constraint_type;
        console.log(`   - ${con.constraint_name} (${type})`);
        console.log(`     ${con.definition}\n`);
      });
    } else {
      console.log('🔒 No constraints found on google_id column');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check sample data
    const dataCheck = await pool.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(google_id) as users_with_google_id,
        COUNT(DISTINCT google_id) as unique_google_ids
      FROM app.users
      WHERE deleted_at IS NULL
    `);

    console.log('📊 DATA STATISTICS:');
    console.log(`   Total active users: ${dataCheck.rows[0].total_users}`);
    console.log(`   Users with google_id: ${dataCheck.rows[0].users_with_google_id}`);
    console.log(`   Unique google_ids: ${dataCheck.rows[0].unique_google_ids}`);

    // Show sample users with google_id
    const sampleData = await pool.query(`
      SELECT 
        id,
        email,
        google_id,
        first_name,
        last_name,
        created_at
      FROM app.users
      WHERE google_id IS NOT NULL
        AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 5
    `);

    if (sampleData.rows.length > 0) {
      console.log('\n📋 SAMPLE USERS WITH google_id:');
      sampleData.rows.forEach((user, idx) => {
        console.log(`\n   ${idx + 1}. ${user.email}`);
        console.log(`      ID: ${user.id}`);
        console.log(`      Google ID: ${user.google_id}`);
        console.log(`      Name: ${user.first_name} ${user.last_name}`);
        console.log(`      Created: ${user.created_at}`);
      });
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('✅ Schema check completed successfully!\n');

  } catch (error) {
    console.error('❌ Error checking schema:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

checkSchema();


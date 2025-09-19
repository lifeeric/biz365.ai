const { Pool } = require('pg');

// Database connection - this will use production DATABASE_URL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function fixDatabaseSchema() {
  console.log('🔧 FIXING DATABASE SCHEMA FOR OAUTH\n');
  
  try {
    const client = await pool.connect();
    
    // 1. Check current schema
    console.log('1️⃣ CHECKING CURRENT SCHEMA...');
    const usersTable = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('Current users table columns:');
    usersTable.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 2. Add missing OAuth columns
    console.log('\n2️⃣ ADDING MISSING OAUTH COLUMNS...');
    
    const missingColumns = [
      {
        name: 'onboarding_completed',
        definition: 'BOOLEAN DEFAULT false',
        description: 'Track if user completed onboarding'
      },
      {
        name: 'last_login_at',
        definition: 'TIMESTAMP',
        description: 'Track last login time'
      },
      {
        name: 'profile_picture',
        definition: 'TEXT',
        description: 'User profile picture URL'
      },
      {
        name: 'phone_number',
        definition: 'VARCHAR(20)',
        description: 'User phone number'
      }
    ];
    
    for (const column of missingColumns) {
      try {
        const exists = usersTable.rows.some(c => c.column_name === column.name);
        if (!exists) {
          console.log(`Adding column: ${column.name}...`);
          await client.query(`
            ALTER TABLE app.users 
            ADD COLUMN ${column.name} ${column.definition}
          `);
          console.log(`✅ Added ${column.name}: ${column.description}`);
        } else {
          console.log(`✅ ${column.name} already exists`);
        }
      } catch (error) {
        console.log(`❌ Failed to add ${column.name}: ${error.message}`);
      }
    }
    
    // 3. Add OAuth indexes
    console.log('\n3️⃣ ADDING OAUTH INDEXES...');
    
    const indexes = [
      {
        name: 'idx_users_google_id',
        definition: 'CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users(google_id)',
        description: 'Index for Google ID lookups'
      },
      {
        name: 'idx_users_email',
        definition: 'CREATE INDEX IF NOT EXISTS idx_users_email ON app.users(email)',
        description: 'Index for email lookups'
      },
      {
        name: 'idx_users_apple_id',
        definition: 'CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users(apple_id)',
        description: 'Index for Apple ID lookups'
      },
      {
        name: 'idx_users_deleted_at',
        definition: 'CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users(deleted_at)',
        description: 'Index for soft delete queries'
      }
    ];
    
    for (const index of indexes) {
      try {
        console.log(`Creating index: ${index.name}...`);
        await client.query(index.definition);
        console.log(`✅ Created ${index.name}: ${index.description}`);
      } catch (error) {
        console.log(`❌ Failed to create ${index.name}: ${error.message}`);
      }
    }
    
    // 4. Test OAuth user operations
    console.log('\n4️⃣ TESTING OAUTH USER OPERATIONS...');
    
    const testEmail = `oauth-test-${Date.now()}@example.com`;
    const testGoogleId = `google-test-${Date.now()}`;
    
    try {
      // Test user creation
      console.log('Testing OAuth user creation...');
      const createResult = await client.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at, onboarding_completed
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW(), $6)
        RETURNING id, email, first_name, last_name, name, google_id, email_verified_at, onboarding_completed
      `, [
        testEmail,
        'OAuth',
        'Test',
        'OAuth Test User',
        testGoogleId,
        false
      ]);
      
      const newUser = createResult.rows[0];
      console.log('✅ OAuth user creation successful:');
      console.log(`  ID: ${newUser.id}`);
      console.log(`  Email: ${newUser.email}`);
      console.log(`  Google ID: ${newUser.google_id}`);
      console.log(`  Onboarding: ${newUser.onboarding_completed}`);
      
      // Test user lookup by email
      const emailLookup = await client.query(`
        SELECT id, email, google_id, onboarding_completed
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
      `, [testEmail]);
      
      if (emailLookup.rows.length > 0) {
        console.log('✅ Email lookup successful');
      } else {
        console.log('❌ Email lookup failed');
      }
      
      // Test user lookup by Google ID
      const googleLookup = await client.query(`
        SELECT id, email, google_id, onboarding_completed
        FROM app.users 
        WHERE google_id = $1 AND deleted_at IS NULL
      `, [testGoogleId]);
      
      if (googleLookup.rows.length > 0) {
        console.log('✅ Google ID lookup successful');
      } else {
        console.log('❌ Google ID lookup failed');
      }
      
      // Cleanup
      await client.query('DELETE FROM app.users WHERE id = $1', [newUser.id]);
      console.log('✅ Test user cleaned up');
      
    } catch (dbOpError) {
      console.log('❌ OAuth user operations failed:', dbOpError.message);
    }
    
    // 5. Verify final schema
    console.log('\n5️⃣ VERIFYING FINAL SCHEMA...');
    
    const finalSchema = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('Final users table columns:');
    finalSchema.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // 6. Check indexes
    console.log('\n6️⃣ VERIFYING INDEXES...');
    
    const finalIndexes = await client.query(`
      SELECT indexname, indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app' AND tablename = 'users'
      ORDER BY indexname
    `);
    
    console.log('Users table indexes:');
    finalIndexes.rows.forEach(index => {
      console.log(`  ${index.indexname}`);
    });
    
    client.release();
    console.log('\n✅ DATABASE SCHEMA FIX COMPLETED');
    
  } catch (error) {
    console.error('❌ Database schema fix failed:', error.message);
  } finally {
    await pool.end();
  }
}

// Only run if DATABASE_URL is provided
if (process.env.DATABASE_URL) {
  fixDatabaseSchema().catch(console.error);
} else {
  console.log('❌ DATABASE_URL environment variable not set');
  console.log('This script requires a production database connection');
}

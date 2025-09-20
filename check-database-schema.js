const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function checkDatabaseSchema() {
  console.log('🔍 DATABASE SCHEMA DEEP CHECK FOR OAUTH\n');
  
  try {
    const client = await pool.connect();
    
    // 1. Check users table structure
    console.log('1️⃣ USERS TABLE STRUCTURE:');
    console.log('-'.repeat(40));
    
    const usersTable = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default, character_maximum_length
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('Columns in users table:');
    usersTable.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} ${col.column_default ? `DEFAULT ${col.column_default}` : ''}`);
    });
    
    // 2. Check for OAuth-specific columns
    console.log('\n2️⃣ OAUTH-SPECIFIC COLUMNS:');
    console.log('-'.repeat(40));
    
    const oauthColumns = ['google_id', 'apple_id', 'email_verified_at'];
    oauthColumns.forEach(col => {
      const columnInfo = usersTable.rows.find(c => c.column_name === col);
      if (columnInfo) {
        console.log(`✅ ${col}: ${columnInfo.data_type} ${columnInfo.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      } else {
        console.log(`❌ ${col}: MISSING`);
      }
    });
    
    // 3. Check constraints
    console.log('\n3️⃣ TABLE CONSTRAINTS:');
    console.log('-'.repeat(40));
    
    const constraints = await client.query(`
      SELECT 
        tc.constraint_name, 
        tc.constraint_type, 
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      LEFT JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
      WHERE tc.table_schema = 'app' AND tc.table_name = 'users'
      ORDER BY tc.constraint_type, tc.constraint_name
    `);
    
    constraints.rows.forEach(constraint => {
      if (constraint.constraint_type === 'FOREIGN KEY') {
        console.log(`  ${constraint.constraint_name}: ${constraint.constraint_type} (${constraint.column_name} -> ${constraint.foreign_table_name}.${constraint.foreign_column_name})`);
      } else {
        console.log(`  ${constraint.constraint_name}: ${constraint.constraint_type} on ${constraint.column_name}`);
      }
    });
    
    // 4. Check indexes
    console.log('\n4️⃣ TABLE INDEXES:');
    console.log('-'.repeat(40));
    
    const indexes = await client.query(`
      SELECT 
        indexname, 
        indexdef,
        indisunique,
        indisprimary
      FROM pg_indexes 
      LEFT JOIN pg_class ON pg_class.relname = indexname
      WHERE schemaname = 'app' AND tablename = 'users'
      ORDER BY indexname
    `);
    
    indexes.rows.forEach(index => {
      const type = index.indisprimary ? 'PRIMARY KEY' : index.indisunique ? 'UNIQUE' : 'INDEX';
      console.log(`  ${index.indexname}: ${type}`);
      console.log(`    ${index.indexdef}`);
    });
    
    // 5. Test OAuth user operations
    console.log('\n5️⃣ OAUTH USER OPERATIONS TEST:');
    console.log('-'.repeat(40));
    
    const testEmail = `oauth-test-${Date.now()}@example.com`;
    const testGoogleId = `google-test-${Date.now()}`;
    
    try {
      // Test user creation
      console.log('Testing user creation...');
      const createResult = await client.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name, google_id, email_verified_at
      `, [
        testEmail,
        'OAuth',
        'Test',
        'OAuth Test User',
        testGoogleId
      ]);
      
      const newUser = createResult.rows[0];
      console.log('✅ User creation successful:');
      console.log(`  ID: ${newUser.id}`);
      console.log(`  Email: ${newUser.email}`);
      console.log(`  Name: ${newUser.name}`);
      console.log(`  Google ID: ${newUser.google_id}`);
      console.log(`  Email Verified: ${newUser.email_verified_at ? 'YES' : 'NO'}`);
      
      // Test user lookup by email
      console.log('\nTesting user lookup by email...');
      const emailLookup = await client.query(`
        SELECT id, email, google_id, email_verified_at
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
      `, [testEmail]);
      
      if (emailLookup.rows.length > 0) {
        console.log('✅ Email lookup successful:', emailLookup.rows[0]);
      } else {
        console.log('❌ Email lookup failed');
      }
      
      // Test user lookup by Google ID
      console.log('\nTesting user lookup by Google ID...');
      const googleLookup = await client.query(`
        SELECT id, email, google_id, email_verified_at
        FROM app.users 
        WHERE google_id = $1 AND deleted_at IS NULL
      `, [testGoogleId]);
      
      if (googleLookup.rows.length > 0) {
        console.log('✅ Google ID lookup successful:', googleLookup.rows[0]);
      } else {
        console.log('❌ Google ID lookup failed');
      }
      
      // Test user update
      console.log('\nTesting user update...');
      const updateResult = await client.query(`
        UPDATE app.users 
        SET first_name = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id, first_name, updated_at
      `, ['Updated OAuth', newUser.id]);
      
      if (updateResult.rows.length > 0) {
        console.log('✅ User update successful:', updateResult.rows[0]);
      } else {
        console.log('❌ User update failed');
      }
      
      // Cleanup
      console.log('\nCleaning up test user...');
      await client.query('DELETE FROM app.users WHERE id = $1', [newUser.id]);
      console.log('✅ Test user cleaned up');
      
    } catch (dbOpError) {
      console.log('❌ OAuth user operations failed:', dbOpError.message);
      console.log('Error details:', dbOpError);
    }
    
    // 6. Check for any missing columns that might be needed
    console.log('\n6️⃣ MISSING COLUMNS CHECK:');
    console.log('-'.repeat(40));
    
    const potentiallyMissingColumns = [
      { name: 'onboarding_completed', type: 'BOOLEAN', default: 'false' },
      { name: 'last_login_at', type: 'TIMESTAMP', default: null },
      { name: 'profile_picture', type: 'TEXT', default: null },
      { name: 'phone_number', type: 'VARCHAR(20)', default: null }
    ];
    
    potentiallyMissingColumns.forEach(col => {
      const exists = usersTable.rows.some(c => c.column_name === col.name);
      console.log(`${col.name}: ${exists ? '✅ Present' : '❌ Missing (might be needed)'}`);
    });
    
    client.release();
    
  } catch (dbError) {
    console.log('❌ Database schema check failed:', dbError.message);
    console.log('Error details:', dbError);
  } finally {
    await pool.end();
  }
}

checkDatabaseSchema().catch(console.error);

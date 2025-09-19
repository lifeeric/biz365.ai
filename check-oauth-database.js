const Database = require('./dist/lib/database').default;

async function checkOAuthDatabase() {
  console.log('🔍 COMPREHENSIVE OAUTH DATABASE SCHEMA CHECK\n');
  console.log('='.repeat(80));
  
  const db = Database;
  
  try {
    // PHASE 1: Check Users Table Schema
    console.log('\n1️⃣ USERS TABLE SCHEMA ANALYSIS');
    console.log('-'.repeat(50));
    
    await checkUsersTableSchema(db);
    
    // PHASE 2: Check OAuth Columns
    console.log('\n2️⃣ OAUTH COLUMNS VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkOAuthColumns(db);
    
    // PHASE 3: Check Indexes and Constraints
    console.log('\n3️⃣ INDEXES AND CONSTRAINTS CHECK');
    console.log('-'.repeat(50));
    
    await checkIndexesAndConstraints(db);
    
    // PHASE 4: Test OAuth Queries
    console.log('\n4️⃣ OAUTH QUERY TESTING');
    console.log('-'.repeat(50));
    
    await testOAuthQueries(db);
    
    // PHASE 5: Check Data Integrity
    console.log('\n5️⃣ DATA INTEGRITY CHECK');
    console.log('-'.repeat(50));
    
    await checkDataIntegrity(db);
    
    // PHASE 6: Test OAuth Flow Simulation
    console.log('\n6️⃣ OAUTH FLOW SIMULATION');
    console.log('-'.repeat(50));
    
    await simulateOAuthFlow(db);
    
    console.log('\n✅ OAUTH DATABASE CHECK COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ OAuth database check failed:', error);
  } finally {
    await db.end();
  }
}

async function checkUsersTableSchema(db) {
  console.log('Checking users table structure...');
  
  try {
    // Get table structure
    const tableInfo = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default,
        character_maximum_length
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nUsers table columns:');
    tableInfo.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} ${col.column_default ? `DEFAULT ${col.column_default}` : ''}`);
    });
    
    // Check for required OAuth columns
    const requiredColumns = [
      'id', 'email', 'first_name', 'last_name', 'name', 
      'google_id', 'apple_id', 'email_verified_at', 
      'onboarding_completed', 'created_at', 'updated_at', 'deleted_at'
    ];
    
    const existingColumns = tableInfo.rows.map(row => row.column_name);
    const missingColumns = requiredColumns.filter(col => !existingColumns.includes(col));
    
    console.log('\nOAuth column analysis:');
    requiredColumns.forEach(col => {
      const exists = existingColumns.includes(col);
      console.log(`  ${col}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    });
    
    if (missingColumns.length > 0) {
      console.log(`\n❌ Missing columns: ${missingColumns.join(', ')}`);
    } else {
      console.log('\n✅ All required OAuth columns exist');
    }
    
  } catch (error) {
    console.error('❌ Error checking users table schema:', error);
  }
}

async function checkOAuthColumns(db) {
  console.log('Verifying OAuth-specific columns...');
  
  try {
    // Check google_id column
    const googleIdInfo = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'google_id';
    `);
    
    if (googleIdInfo.rows.length > 0) {
      const col = googleIdInfo.rows[0];
      console.log(`\nGoogle ID column: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      
      // Check for unique constraint
      const uniqueConstraint = await db.query(`
        SELECT constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu 
        ON tc.constraint_name = kcu.constraint_name
        WHERE tc.table_schema = 'app' 
        AND tc.table_name = 'users' 
        AND kcu.column_name = 'google_id'
        AND tc.constraint_type = 'UNIQUE';
      `);
      
      console.log(`  Unique constraint: ${uniqueConstraint.rows.length > 0 ? '✅ EXISTS' : '❌ MISSING'}`);
    } else {
      console.log('\n❌ google_id column does not exist');
    }
    
    // Check apple_id column
    const appleIdInfo = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'apple_id';
    `);
    
    if (appleIdInfo.rows.length > 0) {
      const col = appleIdInfo.rows[0];
      console.log(`\nApple ID column: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      
      // Check for unique constraint
      const uniqueConstraint = await db.query(`
        SELECT constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu 
        ON tc.constraint_name = kcu.constraint_name
        WHERE tc.table_schema = 'app' 
        AND tc.table_name = 'users' 
        AND kcu.column_name = 'apple_id'
        AND tc.constraint_type = 'UNIQUE';
      `);
      
      console.log(`  Unique constraint: ${uniqueConstraint.rows.length > 0 ? '✅ EXISTS' : '❌ MISSING'}`);
    } else {
      console.log('\n❌ apple_id column does not exist');
    }
    
    // Check email_verified_at column
    const emailVerifiedInfo = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'email_verified_at';
    `);
    
    if (emailVerifiedInfo.rows.length > 0) {
      const col = emailVerifiedInfo.rows[0];
      console.log(`\nEmail verified column: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    } else {
      console.log('\n❌ email_verified_at column does not exist');
    }
    
    // Check onboarding_completed column
    const onboardingInfo = await db.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND column_name = 'onboarding_completed';
    `);
    
    if (onboardingInfo.rows.length > 0) {
      const col = onboardingInfo.rows[0];
      console.log(`\nOnboarding completed column: ${col.data_type} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} ${col.column_default ? `DEFAULT ${col.column_default}` : ''}`);
    } else {
      console.log('\n❌ onboarding_completed column does not exist');
    }
    
  } catch (error) {
    console.error('❌ Error checking OAuth columns:', error);
  }
}

async function checkIndexesAndConstraints(db) {
  console.log('Checking indexes and constraints...');
  
  try {
    // Check primary key
    const primaryKey = await db.query(`
      SELECT constraint_name
      FROM information_schema.table_constraints
      WHERE table_schema = 'app' 
      AND table_name = 'users' 
      AND constraint_type = 'PRIMARY KEY';
    `);
    
    console.log(`\nPrimary key: ${primaryKey.rows.length > 0 ? '✅ EXISTS' : '❌ MISSING'}`);
    
    // Check unique constraints
    const uniqueConstraints = await db.query(`
      SELECT 
        tc.constraint_name,
        kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu 
      ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'app' 
      AND tc.table_name = 'users' 
      AND tc.constraint_type = 'UNIQUE';
    `);
    
    console.log('\nUnique constraints:');
    uniqueConstraints.rows.forEach(constraint => {
      console.log(`  ${constraint.column_name}: ${constraint.constraint_name}`);
    });
    
    // Check indexes
    const indexes = await db.query(`
      SELECT 
        indexname,
        indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app' 
      AND tablename = 'users';
    `);
    
    console.log('\nIndexes:');
    indexes.rows.forEach(index => {
      console.log(`  ${index.indexname}: ${index.indexdef}`);
    });
    
  } catch (error) {
    console.error('❌ Error checking indexes and constraints:', error);
  }
}

async function testOAuthQueries(db) {
  console.log('Testing OAuth database queries...');
  
  try {
    // Test 1: Find user by Google ID
    console.log('\n1. Testing find user by Google ID...');
    try {
      const googleUser = await db.query(`
        SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE google_id = $1 AND deleted_at IS NULL
        LIMIT 1;
      `, ['test_google_id_123']);
      
      console.log(`  Query executed: ${googleUser.rows.length > 0 ? '✅ SUCCESS' : '✅ SUCCESS (no results)'}`);
    } catch (error) {
      console.log(`  ❌ FAILED: ${error.message}`);
    }
    
    // Test 2: Find user by email
    console.log('\n2. Testing find user by email...');
    try {
      const emailUser = await db.query(`
        SELECT id, email, first_name, last_name, google_id, apple_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
        LIMIT 1;
      `, ['test@example.com']);
      
      console.log(`  Query executed: ${emailUser.rows.length > 0 ? '✅ SUCCESS' : '✅ SUCCESS (no results)'}`);
    } catch (error) {
      console.log(`  ❌ FAILED: ${error.message}`);
    }
    
    // Test 3: Create new user (simulation)
    console.log('\n3. Testing create new user...');
    try {
      const createUser = await db.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, onboarding_completed, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, 
          NOW(), false, NOW(), NOW()
        ) RETURNING id, email, first_name, last_name, google_id;
      `, [
        'test_oauth@example.com',
        'Test',
        'User',
        'Test User',
        'test_google_id_' + Date.now()
      ]);
      
      console.log(`  Query executed: ✅ SUCCESS`);
      console.log(`  Created user ID: ${createUser.rows[0].id}`);
      
      // Clean up test user
      await db.query(`
        DELETE FROM app.users WHERE id = $1;
      `, [createUser.rows[0].id]);
      console.log(`  Test user cleaned up`);
      
    } catch (error) {
      console.log(`  ❌ FAILED: ${error.message}`);
    }
    
    // Test 4: Update user with Google ID
    console.log('\n4. Testing update user with Google ID...');
    try {
      // First create a test user
      const testUser = await db.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, NOW(), NOW()
        ) RETURNING id;
      `, [
        'test_update@example.com',
        'Test',
        'Update',
        'Test Update'
      ]);
      
      const userId = testUser.rows[0].id;
      
      // Update with Google ID
      const updateUser = await db.query(`
        UPDATE app.users 
        SET google_id = $1, email_verified_at = NOW(), updated_at = NOW()
        WHERE id = $2
        RETURNING id, google_id, email_verified_at;
      `, ['test_google_id_update', userId]);
      
      console.log(`  Query executed: ✅ SUCCESS`);
      console.log(`  Updated user ID: ${updateUser.rows[0].id}`);
      
      // Clean up test user
      await db.query(`
        DELETE FROM app.users WHERE id = $1;
      `, [userId]);
      console.log(`  Test user cleaned up`);
      
    } catch (error) {
      console.log(`  ❌ FAILED: ${error.message}`);
    }
    
  } catch (error) {
    console.error('❌ Error testing OAuth queries:', error);
  }
}

async function checkDataIntegrity(db) {
  console.log('Checking data integrity...');
  
  try {
    // Check for duplicate Google IDs
    const duplicateGoogleIds = await db.query(`
      SELECT google_id, COUNT(*) as count
      FROM app.users 
      WHERE google_id IS NOT NULL AND deleted_at IS NULL
      GROUP BY google_id 
      HAVING COUNT(*) > 1;
    `);
    
    console.log(`\nDuplicate Google IDs: ${duplicateGoogleIds.rows.length > 0 ? '❌ FOUND' : '✅ NONE'}`);
    if (duplicateGoogleIds.rows.length > 0) {
      duplicateGoogleIds.rows.forEach(dup => {
        console.log(`  Google ID ${dup.google_id}: ${dup.count} occurrences`);
      });
    }
    
    // Check for duplicate Apple IDs
    const duplicateAppleIds = await db.query(`
      SELECT apple_id, COUNT(*) as count
      FROM app.users 
      WHERE apple_id IS NOT NULL AND deleted_at IS NULL
      GROUP BY apple_id 
      HAVING COUNT(*) > 1;
    `);
    
    console.log(`\nDuplicate Apple IDs: ${duplicateAppleIds.rows.length > 0 ? '❌ FOUND' : '✅ NONE'}`);
    if (duplicateAppleIds.rows.length > 0) {
      duplicateAppleIds.rows.forEach(dup => {
        console.log(`  Apple ID ${dup.apple_id}: ${dup.count} occurrences`);
      });
    }
    
    // Check for users with both Google and Apple IDs
    const bothIds = await db.query(`
      SELECT id, email, google_id, apple_id
      FROM app.users 
      WHERE google_id IS NOT NULL AND apple_id IS NOT NULL AND deleted_at IS NULL;
    `);
    
    console.log(`\nUsers with both Google and Apple IDs: ${bothIds.rows.length > 0 ? '⚠️  FOUND' : '✅ NONE'}`);
    if (bothIds.rows.length > 0) {
      bothIds.rows.forEach(user => {
        console.log(`  User ${user.id} (${user.email}): Google=${user.google_id}, Apple=${user.apple_id}`);
      });
    }
    
    // Check for users without any OAuth ID
    const noOAuthId = await db.query(`
      SELECT COUNT(*) as count
      FROM app.users 
      WHERE google_id IS NULL AND apple_id IS NULL AND deleted_at IS NULL;
    `);
    
    console.log(`\nUsers without OAuth IDs: ${noOAuthId.rows[0].count} (expected for email/password users)`);
    
  } catch (error) {
    console.error('❌ Error checking data integrity:', error);
  }
}

async function simulateOAuthFlow(db) {
  console.log('Simulating complete OAuth flow...');
  
  try {
    const testEmail = 'oauth_test@example.com';
    const testGoogleId = 'test_google_id_' + Date.now();
    const testFirstName = 'OAuth';
    const testLastName = 'Test';
    const testName = 'OAuth Test';
    
    console.log('\n1. Simulating Google OAuth callback...');
    
    // Step 1: Check if user exists by Google ID
    const existingByGoogleId = await db.query(`
      SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed
      FROM app.users 
      WHERE google_id = $1 AND deleted_at IS NULL
      LIMIT 1;
    `, [testGoogleId]);
    
    if (existingByGoogleId.rows.length > 0) {
      console.log('  ✅ User found by Google ID');
      const user = existingByGoogleId.rows[0];
      console.log(`    User ID: ${user.id}`);
      console.log(`    Email: ${user.email}`);
      console.log(`    Name: ${user.first_name} ${user.last_name}`);
      console.log(`    Email Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
      console.log(`    Onboarding: ${user.onboarding_completed ? 'Completed' : 'Pending'}`);
    } else {
      console.log('  User not found by Google ID, checking by email...');
      
      // Step 2: Check if user exists by email
      const existingByEmail = await db.query(`
        SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
        LIMIT 1;
      `, [testEmail]);
      
      if (existingByEmail.rows.length > 0) {
        console.log('  ✅ User found by email, updating with Google ID...');
        
        // Update existing user with Google ID
        const updatedUser = await db.query(`
          UPDATE app.users 
          SET google_id = $1, email_verified_at = NOW(), updated_at = NOW()
          WHERE id = $2
          RETURNING id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed;
        `, [testGoogleId, existingByEmail.rows[0].id]);
        
        const user = updatedUser.rows[0];
        console.log(`    Updated User ID: ${user.id}`);
        console.log(`    Email: ${user.email}`);
        console.log(`    Google ID: ${user.google_id}`);
        console.log(`    Email Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
        
        // Clean up test user
        await db.query(`
          DELETE FROM app.users WHERE id = $1;
        `, [user.id]);
        console.log('    Test user cleaned up');
        
      } else {
        console.log('  ✅ User not found, creating new user...');
        
        // Create new user
        const newUser = await db.query(`
          INSERT INTO app.users (
            email, first_name, last_name, name, google_id, 
            email_verified_at, onboarding_completed, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, 
            NOW(), false, NOW(), NOW()
          ) RETURNING id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed;
        `, [testEmail, testFirstName, testLastName, testName, testGoogleId]);
        
        const user = newUser.rows[0];
        console.log(`    Created User ID: ${user.id}`);
        console.log(`    Email: ${user.email}`);
        console.log(`    Name: ${user.first_name} ${user.last_name}`);
        console.log(`    Google ID: ${user.google_id}`);
        console.log(`    Email Verified: ${user.email_verified_at ? 'Yes' : 'No'}`);
        console.log(`    Onboarding: ${user.onboarding_completed ? 'Completed' : 'Pending'}`);
        
        // Clean up test user
        await db.query(`
          DELETE FROM app.users WHERE id = $1;
        `, [user.id]);
        console.log('    Test user cleaned up');
      }
    }
    
    console.log('\n✅ OAuth flow simulation completed successfully');
    
  } catch (error) {
    console.error('❌ Error simulating OAuth flow:', error);
  }
}

checkOAuthDatabase().catch(console.error);

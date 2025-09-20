const { Pool } = require('pg');

async function testOAuthDatabase() {
  console.log('🔍 OAUTH DATABASE SCHEMA CHECK (Simple Version)\n');
  console.log('='.repeat(70));
  
  // Use a simple connection without the full env setup
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });
  
  try {
    // PHASE 1: Check Users Table Schema
    console.log('\n1️⃣ USERS TABLE SCHEMA ANALYSIS');
    console.log('-'.repeat(50));
    
    const tableInfo = await pool.query(`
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
    
    // PHASE 2: Check OAuth Columns Details
    console.log('\n2️⃣ OAUTH COLUMNS DETAILED CHECK');
    console.log('-'.repeat(50));
    
    // Check google_id column
    const googleIdInfo = await pool.query(`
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
      const uniqueConstraint = await pool.query(`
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
    const appleIdInfo = await pool.query(`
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
      const uniqueConstraint = await pool.query(`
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
    
    // PHASE 3: Check Indexes and Constraints
    console.log('\n3️⃣ INDEXES AND CONSTRAINTS CHECK');
    console.log('-'.repeat(50));
    
    // Check unique constraints
    const uniqueConstraints = await pool.query(`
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
    const indexes = await pool.query(`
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
    
    // PHASE 4: Test OAuth Queries
    console.log('\n4️⃣ OAUTH QUERY TESTING');
    console.log('-'.repeat(50));
    
    // Test 1: Find user by Google ID
    console.log('\n1. Testing find user by Google ID...');
    try {
      const googleUser = await pool.query(`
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
      const emailUser = await pool.query(`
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
      const createUser = await pool.query(`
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
      await pool.query(`
        DELETE FROM app.users WHERE id = $1;
      `, [createUser.rows[0].id]);
      console.log(`  Test user cleaned up`);
      
    } catch (error) {
      console.log(`  ❌ FAILED: ${error.message}`);
    }
    
    // PHASE 5: Check Data Integrity
    console.log('\n5️⃣ DATA INTEGRITY CHECK');
    console.log('-'.repeat(50));
    
    // Check for duplicate Google IDs
    const duplicateGoogleIds = await pool.query(`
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
    const duplicateAppleIds = await pool.query(`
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
    
    // Check total user count
    const userCount = await pool.query(`
      SELECT COUNT(*) as total_users
      FROM app.users 
      WHERE deleted_at IS NULL;
    `);
    
    console.log(`\nTotal active users: ${userCount.rows[0].total_users}`);
    
    // Check users with OAuth IDs
    const oauthUsers = await pool.query(`
      SELECT 
        COUNT(CASE WHEN google_id IS NOT NULL THEN 1 END) as google_users,
        COUNT(CASE WHEN apple_id IS NOT NULL THEN 1 END) as apple_users,
        COUNT(CASE WHEN google_id IS NOT NULL OR apple_id IS NOT NULL THEN 1 END) as total_oauth_users
      FROM app.users 
      WHERE deleted_at IS NULL;
    `);
    
    const stats = oauthUsers.rows[0];
    console.log(`\nOAuth user statistics:`);
    console.log(`  Google OAuth users: ${stats.google_users}`);
    console.log(`  Apple OAuth users: ${stats.apple_users}`);
    console.log(`  Total OAuth users: ${stats.total_oauth_users}`);
    
    console.log('\n✅ OAUTH DATABASE CHECK COMPLETED');
    console.log('='.repeat(70));
    
  } catch (error) {
    console.error('❌ OAuth database check failed:', error);
  } finally {
    await pool.end();
  }
}

testOAuthDatabase().catch(console.error);

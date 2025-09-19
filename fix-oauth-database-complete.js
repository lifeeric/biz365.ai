const { Pool } = require('pg');

// Database connection - this will use production DATABASE_URL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function fixOAuthDatabaseComplete() {
  console.log('🔧 COMPLETE OAUTH DATABASE FIX\n');
  console.log('='.repeat(70));
  
  try {
    const client = await pool.connect();
    
    // PHASE 1: Check Current Schema
    console.log('\n1️⃣ CHECKING CURRENT DATABASE SCHEMA');
    console.log('-'.repeat(50));
    
    await checkCurrentSchema(client);
    
    // PHASE 2: Add Missing OAuth Columns
    console.log('\n2️⃣ ADDING MISSING OAUTH COLUMNS');
    console.log('-'.repeat(50));
    
    await addOAuthColumns(client);
    
    // PHASE 3: Add Unique Constraints
    console.log('\n3️⃣ ADDING UNIQUE CONSTRAINTS');
    console.log('-'.repeat(50));
    
    await addUniqueConstraints(client);
    
    // PHASE 4: Create Performance Indexes
    console.log('\n4️⃣ CREATING PERFORMANCE INDEXES');
    console.log('-'.repeat(50));
    
    await createPerformanceIndexes(client);
    
    // PHASE 5: Verify Final Schema
    console.log('\n5️⃣ VERIFYING FINAL SCHEMA');
    console.log('-'.repeat(50));
    
    await verifyFinalSchema(client);
    
    // PHASE 6: Test OAuth Queries
    console.log('\n6️⃣ TESTING OAUTH QUERIES');
    console.log('-'.repeat(50));
    
    await testOAuthQueries(client);
    
    console.log('\n✅ OAUTH DATABASE FIX COMPLETED SUCCESSFULLY');
    console.log('='.repeat(70));
    
  } catch (error) {
    console.error('❌ OAuth database fix failed:', error);
    console.error('Error details:', error);
  } finally {
    await pool.end();
  }
}

async function checkCurrentSchema(client) {
  console.log('Checking current users table schema...');
  
  try {
    const usersTable = await client.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default,
        character_maximum_length
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nCurrent users table columns:');
    usersTable.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} ${col.column_default ? `DEFAULT ${col.column_default}` : ''}`);
    });
    
    // Check for OAuth columns
    const oauthColumns = ['google_id', 'apple_id', 'email_verified_at', 'onboarding_completed', 'deleted_at'];
    const existingColumns = usersTable.rows.map(row => row.column_name);
    
    console.log('\nOAuth column status:');
    oauthColumns.forEach(col => {
      const exists = existingColumns.includes(col);
      console.log(`  ${col}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    });
    
  } catch (error) {
    console.error('❌ Error checking current schema:', error);
  }
}

async function addOAuthColumns(client) {
  console.log('Adding missing OAuth columns...');
  
  const oauthColumns = [
    {
      name: 'google_id',
      definition: 'VARCHAR(255)',
      description: 'Google OAuth identifier'
    },
    {
      name: 'apple_id',
      definition: 'VARCHAR(255)',
      description: 'Apple OAuth identifier'
    },
    {
      name: 'email_verified_at',
      definition: 'TIMESTAMP WITH TIME ZONE',
      description: 'Email verification timestamp'
    },
    {
      name: 'onboarding_completed',
      definition: 'BOOLEAN DEFAULT FALSE',
      description: 'Onboarding completion status'
    },
    {
      name: 'deleted_at',
      definition: 'TIMESTAMP WITH TIME ZONE',
      description: 'Soft delete timestamp'
    }
  ];
  
  for (const column of oauthColumns) {
    try {
      console.log(`\nAdding column: ${column.name}`);
      
      await client.query(`
        ALTER TABLE app.users 
        ADD COLUMN IF NOT EXISTS ${column.name} ${column.definition};
      `);
      
      console.log(`  ✅ ${column.name} added successfully`);
      console.log(`  Description: ${column.description}`);
      
    } catch (error) {
      console.log(`  ❌ Failed to add ${column.name}: ${error.message}`);
    }
  }
}

async function addUniqueConstraints(client) {
  console.log('Adding unique constraints for OAuth columns...');
  
  const uniqueConstraints = [
    {
      name: 'users_google_id_key',
      column: 'google_id',
      description: 'Unique Google ID constraint'
    },
    {
      name: 'users_apple_id_key',
      column: 'apple_id',
      description: 'Unique Apple ID constraint'
    }
  ];
  
  for (const constraint of uniqueConstraints) {
    try {
      console.log(`\nAdding unique constraint: ${constraint.name}`);
      
      // First check if constraint already exists
      const existingConstraint = await client.query(`
        SELECT constraint_name
        FROM information_schema.table_constraints
        WHERE table_schema = 'app' 
        AND table_name = 'users' 
        AND constraint_name = $1;
      `, [constraint.name]);
      
      if (existingConstraint.rows.length > 0) {
        console.log(`  ✅ ${constraint.name} already exists`);
        continue;
      }
      
      await client.query(`
        ALTER TABLE app.users 
        ADD CONSTRAINT ${constraint.name} UNIQUE (${constraint.column});
      `);
      
      console.log(`  ✅ ${constraint.name} added successfully`);
      console.log(`  Description: ${constraint.description}`);
      
    } catch (error) {
      console.log(`  ❌ Failed to add ${constraint.name}: ${error.message}`);
    }
  }
}

async function createPerformanceIndexes(client) {
  console.log('Creating performance indexes for OAuth columns...');
  
  const indexes = [
    {
      name: 'idx_users_google_id',
      column: 'google_id',
      description: 'Fast lookup by Google ID'
    },
    {
      name: 'idx_users_apple_id',
      column: 'apple_id',
      description: 'Fast lookup by Apple ID'
    },
    {
      name: 'idx_users_email',
      column: 'email',
      description: 'Fast lookup by email'
    },
    {
      name: 'idx_users_deleted_at',
      column: 'deleted_at',
      description: 'Filter active users'
    }
  ];
  
  for (const index of indexes) {
    try {
      console.log(`\nCreating index: ${index.name}`);
      
      // First check if index already exists
      const existingIndex = await client.query(`
        SELECT indexname
        FROM pg_indexes 
        WHERE schemaname = 'app' 
        AND tablename = 'users' 
        AND indexname = $1;
      `, [index.name]);
      
      if (existingIndex.rows.length > 0) {
        console.log(`  ✅ ${index.name} already exists`);
        continue;
      }
      
      await client.query(`
        CREATE INDEX ${index.name} ON app.users (${index.column});
      `);
      
      console.log(`  ✅ ${index.name} created successfully`);
      console.log(`  Description: ${index.description}`);
      
    } catch (error) {
      console.log(`  ❌ Failed to create ${index.name}: ${error.message}`);
    }
  }
}

async function verifyFinalSchema(client) {
  console.log('Verifying final database schema...');
  
  try {
    // Check final schema
    const finalSchema = await client.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default,
        character_maximum_length
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nFinal users table schema:');
    finalSchema.rows.forEach(col => {
      console.log(`  ${col.column_name}: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} ${col.column_default ? `DEFAULT ${col.column_default}` : ''}`);
    });
    
    // Check unique constraints
    const uniqueConstraints = await client.query(`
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
    const indexes = await client.query(`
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
    
    // Verify OAuth columns exist
    const oauthColumns = ['google_id', 'apple_id', 'email_verified_at', 'onboarding_completed', 'deleted_at'];
    const existingColumns = finalSchema.rows.map(row => row.column_name);
    
    console.log('\nOAuth column verification:');
    let allOAuthColumnsExist = true;
    oauthColumns.forEach(col => {
      const exists = existingColumns.includes(col);
      console.log(`  ${col}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
      if (!exists) allOAuthColumnsExist = false;
    });
    
    if (allOAuthColumnsExist) {
      console.log('\n✅ All OAuth columns are present');
    } else {
      console.log('\n❌ Some OAuth columns are missing');
    }
    
  } catch (error) {
    console.error('❌ Error verifying final schema:', error);
  }
}

async function testOAuthQueries(client) {
  console.log('Testing OAuth database queries...');
  
  const testQueries = [
    {
      name: 'Find user by Google ID',
      query: `
        SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE google_id = $1 AND deleted_at IS NULL
        LIMIT 1;
      `,
      params: ['test_google_id_123']
    },
    {
      name: 'Find user by Apple ID',
      query: `
        SELECT id, email, first_name, last_name, apple_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE apple_id = $1 AND deleted_at IS NULL
        LIMIT 1;
      `,
      params: ['test_apple_id_123']
    },
    {
      name: 'Find user by email',
      query: `
        SELECT id, email, first_name, last_name, google_id, apple_id, email_verified_at, onboarding_completed
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
        LIMIT 1;
      `,
      params: ['test@example.com']
    },
    {
      name: 'Create new user with Google ID',
      query: `
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, onboarding_completed, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, 
          NOW(), false, NOW(), NOW()
        ) RETURNING id, email, first_name, last_name, google_id;
      `,
      params: [
        'test_oauth_' + Date.now() + '@example.com',
        'Test',
        'User',
        'Test User',
        'test_google_id_' + Date.now()
      ]
    }
  ];
  
  for (const testQuery of testQueries) {
    try {
      console.log(`\nTesting: ${testQuery.name}`);
      
      const result = await client.query(testQuery.query, testQuery.params);
      
      if (testQuery.name.includes('Create')) {
        console.log(`  ✅ Query executed successfully`);
        console.log(`  Created user ID: ${result.rows[0].id}`);
        
        // Clean up test user
        await client.query(`
          DELETE FROM app.users WHERE id = $1;
        `, [result.rows[0].id]);
        console.log(`  Test user cleaned up`);
      } else {
        console.log(`  ✅ Query executed successfully (${result.rows.length} results)`);
      }
      
    } catch (error) {
      console.log(`  ❌ Query failed: ${error.message}`);
    }
  }
}

// Run the fix if this script is executed directly
if (require.main === module) {
  fixOAuthDatabaseComplete().catch(console.error);
}

module.exports = { fixOAuthDatabaseComplete };

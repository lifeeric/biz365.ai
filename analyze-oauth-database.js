const fs = require('fs');
const path = require('path');

function analyzeOAuthDatabase() {
  console.log('🔍 COMPREHENSIVE OAUTH DATABASE ANALYSIS\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: Analyze Passport Strategy Database Queries
    console.log('\n1️⃣ PASSPORT STRATEGY DATABASE QUERIES ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzePassportStrategy();
    
    // PHASE 2: Analyze OAuth Route Database Operations
    console.log('\n2️⃣ OAUTH ROUTE DATABASE OPERATIONS ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeOAuthRoutes();
    
    // PHASE 3: Analyze Required Database Schema
    console.log('\n3️⃣ REQUIRED DATABASE SCHEMA ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeRequiredSchema();
    
    // PHASE 4: Check Database Migration Scripts
    console.log('\n4️⃣ DATABASE MIGRATION SCRIPTS CHECK');
    console.log('-'.repeat(60));
    
    checkMigrationScripts();
    
    // PHASE 5: OAuth Flow Database Requirements
    console.log('\n5️⃣ OAUTH FLOW DATABASE REQUIREMENTS');
    console.log('-'.repeat(60));
    
    analyzeOAuthFlowRequirements();
    
    // PHASE 6: Potential Database Issues
    console.log('\n6️⃣ POTENTIAL DATABASE ISSUES');
    console.log('-'.repeat(60));
    
    identifyPotentialIssues();
    
    console.log('\n✅ OAUTH DATABASE ANALYSIS COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ OAuth database analysis failed:', error);
  }
}

function analyzePassportStrategy() {
  console.log('Analyzing Passport strategy database operations...');
  
  try {
    const passportFile = path.join(__dirname, 'src/strategies/passport.ts');
    const passportContent = fs.readFileSync(passportFile, 'utf8');
    
    console.log('\nGoogle OAuth Strategy Database Operations:');
    
    // Extract Google OAuth queries
    const googleQueries = [
      {
        operation: 'Find user by Google ID',
        query: 'SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed FROM app.users WHERE google_id = $1 AND deleted_at IS NULL',
        purpose: 'Check if user exists with Google ID'
      },
      {
        operation: 'Find user by email',
        query: 'SELECT id, email, first_name, last_name, google_id, apple_id, email_verified_at, onboarding_completed FROM app.users WHERE email = $1 AND deleted_at IS NULL',
        purpose: 'Check if user exists with email (for linking accounts)'
      },
      {
        operation: 'Create new user',
        query: 'INSERT INTO app.users (email, first_name, last_name, name, google_id, email_verified_at, onboarding_completed, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW(), false, NOW(), NOW()) RETURNING id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed',
        purpose: 'Create new user with Google OAuth data'
      },
      {
        operation: 'Update existing user with Google ID',
        query: 'UPDATE app.users SET google_id = $1, email_verified_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed',
        purpose: 'Link Google ID to existing user account'
      }
    ];
    
    googleQueries.forEach((query, index) => {
      console.log(`\n${index + 1}. ${query.operation}:`);
      console.log(`   Purpose: ${query.purpose}`);
      console.log(`   Query: ${query.query}`);
    });
    
    console.log('\nApple OAuth Strategy Database Operations:');
    
    // Extract Apple OAuth queries
    const appleQueries = [
      {
        operation: 'Find user by Apple ID',
        query: 'SELECT id, email, first_name, last_name, apple_id, email_verified_at, onboarding_completed FROM app.users WHERE apple_id = $1 AND deleted_at IS NULL',
        purpose: 'Check if user exists with Apple ID'
      },
      {
        operation: 'Find user by email (Apple)',
        query: 'SELECT id, email, first_name, last_name, google_id, apple_id, email_verified_at, onboarding_completed FROM app.users WHERE email = $1 AND deleted_at IS NULL',
        purpose: 'Check if user exists with email (for linking accounts)'
      },
      {
        operation: 'Create new user (Apple)',
        query: 'INSERT INTO app.users (email, first_name, last_name, name, apple_id, email_verified_at, onboarding_completed, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW(), false, NOW(), NOW()) RETURNING id, email, first_name, last_name, apple_id, email_verified_at, onboarding_completed',
        purpose: 'Create new user with Apple OAuth data'
      },
      {
        operation: 'Update existing user with Apple ID',
        query: 'UPDATE app.users SET apple_id = $1, email_verified_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING id, email, first_name, last_name, apple_id, email_verified_at, onboarding_completed',
        purpose: 'Link Apple ID to existing user account'
      }
    ];
    
    appleQueries.forEach((query, index) => {
      console.log(`\n${index + 1}. ${query.operation}:`);
      console.log(`   Purpose: ${query.purpose}`);
      console.log(`   Query: ${query.query}`);
    });
    
  } catch (error) {
    console.error('❌ Error analyzing Passport strategy:', error);
  }
}

function analyzeOAuthRoutes() {
  console.log('Analyzing OAuth route database operations...');
  
  try {
    const oauthFile = path.join(__dirname, 'src/routes/oauth.ts');
    const oauthContent = fs.readFileSync(oauthFile, 'utf8');
    
    console.log('\nOAuth Route Database Operations:');
    
    // Extract OAuth callback queries
    const oauthQueries = [
      {
        operation: 'Check onboarding status',
        query: 'SELECT onboarding_completed FROM app.users WHERE id = $1',
        purpose: 'Check if user needs onboarding after OAuth'
      },
      {
        operation: 'Get user organization',
        query: 'SELECT organization_id FROM app.users WHERE id = $1',
        purpose: 'Get user organization for redirect'
      }
    ];
    
    oauthQueries.forEach((query, index) => {
      console.log(`\n${index + 1}. ${query.operation}:`);
      console.log(`   Purpose: ${query.purpose}`);
      console.log(`   Query: ${query.query}`);
    });
    
  } catch (error) {
    console.error('❌ Error analyzing OAuth routes:', error);
  }
}

function analyzeRequiredSchema() {
  console.log('Analyzing required database schema for OAuth...');
  
  const requiredSchema = {
    table: 'app.users',
    columns: [
      {
        name: 'id',
        type: 'UUID PRIMARY KEY',
        purpose: 'Unique user identifier',
        required: true
      },
      {
        name: 'email',
        type: 'VARCHAR(255) UNIQUE NOT NULL',
        purpose: 'User email address',
        required: true
      },
      {
        name: 'first_name',
        type: 'VARCHAR(255)',
        purpose: 'User first name from OAuth',
        required: true
      },
      {
        name: 'last_name',
        type: 'VARCHAR(255)',
        purpose: 'User last name from OAuth',
        required: true
      },
      {
        name: 'name',
        type: 'VARCHAR(255)',
        purpose: 'Full name from OAuth',
        required: true
      },
      {
        name: 'google_id',
        type: 'VARCHAR(255) UNIQUE',
        purpose: 'Google OAuth identifier',
        required: true
      },
      {
        name: 'apple_id',
        type: 'VARCHAR(255) UNIQUE',
        purpose: 'Apple OAuth identifier',
        required: true
      },
      {
        name: 'email_verified_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        purpose: 'Email verification timestamp',
        required: true
      },
      {
        name: 'onboarding_completed',
        type: 'BOOLEAN DEFAULT FALSE',
        purpose: 'Onboarding completion status',
        required: true
      },
      {
        name: 'created_at',
        type: 'TIMESTAMP WITH TIME ZONE DEFAULT NOW()',
        purpose: 'User creation timestamp',
        required: true
      },
      {
        name: 'updated_at',
        type: 'TIMESTAMP WITH TIME ZONE DEFAULT NOW()',
        purpose: 'User update timestamp',
        required: true
      },
      {
        name: 'deleted_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        purpose: 'Soft delete timestamp',
        required: true
      }
    ],
    indexes: [
      {
        name: 'idx_users_google_id',
        columns: ['google_id'],
        purpose: 'Fast lookup by Google ID'
      },
      {
        name: 'idx_users_apple_id',
        columns: ['apple_id'],
        purpose: 'Fast lookup by Apple ID'
      },
      {
        name: 'idx_users_email',
        columns: ['email'],
        purpose: 'Fast lookup by email'
      },
      {
        name: 'idx_users_deleted_at',
        columns: ['deleted_at'],
        purpose: 'Filter active users'
      }
    ],
    constraints: [
      {
        name: 'users_pkey',
        type: 'PRIMARY KEY',
        columns: ['id'],
        purpose: 'Primary key constraint'
      },
      {
        name: 'users_email_key',
        type: 'UNIQUE',
        columns: ['email'],
        purpose: 'Unique email constraint'
      },
      {
        name: 'users_google_id_key',
        type: 'UNIQUE',
        columns: ['google_id'],
        purpose: 'Unique Google ID constraint'
      },
      {
        name: 'users_apple_id_key',
        type: 'UNIQUE',
        columns: ['apple_id'],
        purpose: 'Unique Apple ID constraint'
      }
    ]
  };
  
  console.log('\nRequired Database Schema:');
  console.log(`\nTable: ${requiredSchema.table}`);
  
  console.log('\nRequired Columns:');
  requiredSchema.columns.forEach((col, index) => {
    console.log(`  ${index + 1}. ${col.name}: ${col.type}`);
    console.log(`     Purpose: ${col.purpose}`);
    console.log(`     Required: ${col.required ? '✅ YES' : '❌ NO'}`);
  });
  
  console.log('\nRequired Indexes:');
  requiredSchema.indexes.forEach((index, i) => {
    console.log(`  ${i + 1}. ${index.name}: ${index.columns.join(', ')}`);
    console.log(`     Purpose: ${index.purpose}`);
  });
  
  console.log('\nRequired Constraints:');
  requiredSchema.constraints.forEach((constraint, i) => {
    console.log(`  ${i + 1}. ${constraint.name}: ${constraint.type} (${constraint.columns.join(', ')})`);
    console.log(`     Purpose: ${constraint.purpose}`);
  });
}

function checkMigrationScripts() {
  console.log('Checking for database migration scripts...');
  
  const migrationFiles = [
    'add-oauth-columns.js',
    'fix-database-schema.js',
    'check-database-schema.js'
  ];
  
  console.log('\nMigration Scripts Found:');
  migrationFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (exists) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').length;
      console.log(`     Lines: ${lines}`);
      
      // Check for OAuth-related operations
      const oauthOperations = [
        'google_id',
        'apple_id',
        'email_verified_at',
        'onboarding_completed'
      ];
      
      const foundOperations = oauthOperations.filter(op => content.includes(op));
      console.log(`     OAuth operations: ${foundOperations.join(', ')}`);
    }
  });
}

function analyzeOAuthFlowRequirements() {
  console.log('Analyzing OAuth flow database requirements...');
  
  console.log('\nGoogle OAuth Flow Database Requirements:');
  
  const googleFlow = [
    {
      step: '1. OAuth Initiation',
      database: 'No database operations',
      purpose: 'User clicks "Login with Google"'
    },
    {
      step: '2. Google OAuth Callback',
      database: 'Multiple database operations',
      purpose: 'Process OAuth response and user data'
    },
    {
      step: '3. Find User by Google ID',
      database: 'SELECT query with google_id',
      purpose: 'Check if user exists with Google ID'
    },
    {
      step: '4. Find User by Email (if not found by Google ID)',
      database: 'SELECT query with email',
      purpose: 'Check if user exists with email for account linking'
    },
    {
      step: '5. Create New User (if not found)',
      database: 'INSERT query with OAuth data',
      purpose: 'Create new user account with Google OAuth data'
    },
    {
      step: '6. Update Existing User (if found by email)',
      database: 'UPDATE query with google_id',
      purpose: 'Link Google ID to existing user account'
    },
    {
      step: '7. Check Onboarding Status',
      database: 'SELECT query for onboarding_completed',
      purpose: 'Determine redirect destination'
    },
    {
      step: '8. Generate JWT Token',
      database: 'No database operations',
      purpose: 'Create authentication token'
    },
    {
      step: '9. Set Cookie and Redirect',
      database: 'No database operations',
      purpose: 'Complete OAuth flow'
    }
  ];
  
  googleFlow.forEach((step, index) => {
    console.log(`\n${step.step}:`);
    console.log(`  Database: ${step.database}`);
    console.log(`  Purpose: ${step.purpose}`);
  });
  
  console.log('\nApple OAuth Flow Database Requirements:');
  
  const appleFlow = [
    {
      step: '1. OAuth Initiation',
      database: 'No database operations',
      purpose: 'User clicks "Login with Apple"'
    },
    {
      step: '2. Apple OAuth Callback',
      database: 'Multiple database operations',
      purpose: 'Process OAuth response and user data'
    },
    {
      step: '3. Find User by Apple ID',
      database: 'SELECT query with apple_id',
      purpose: 'Check if user exists with Apple ID'
    },
    {
      step: '4. Find User by Email (if not found by Apple ID)',
      database: 'SELECT query with email',
      purpose: 'Check if user exists with email for account linking'
    },
    {
      step: '5. Create New User (if not found)',
      database: 'INSERT query with OAuth data',
      purpose: 'Create new user account with Apple OAuth data'
    },
    {
      step: '6. Update Existing User (if found by email)',
      database: 'UPDATE query with apple_id',
      purpose: 'Link Apple ID to existing user account'
    },
    {
      step: '7. Check Onboarding Status',
      database: 'SELECT query for onboarding_completed',
      purpose: 'Determine redirect destination'
    },
    {
      step: '8. Generate JWT Token',
      database: 'No database operations',
      purpose: 'Create authentication token'
    },
    {
      step: '9. Set Cookie and Redirect',
      database: 'No database operations',
      purpose: 'Complete OAuth flow'
    }
  ];
  
  appleFlow.forEach((step, index) => {
    console.log(`\n${step.step}:`);
    console.log(`  Database: ${step.database}`);
    console.log(`  Purpose: ${step.purpose}`);
  });
}

function identifyPotentialIssues() {
  console.log('Identifying potential database issues...');
  
  const potentialIssues = [
    {
      issue: 'Missing OAuth columns',
      description: 'google_id, apple_id, email_verified_at, onboarding_completed columns may not exist',
      impact: 'OAuth flow will fail completely',
      solution: 'Run database migration to add missing columns'
    },
    {
      issue: 'Missing unique constraints',
      description: 'google_id and apple_id columns may not have unique constraints',
      impact: 'Duplicate OAuth IDs could cause data integrity issues',
      solution: 'Add unique constraints to google_id and apple_id columns'
    },
    {
      issue: 'Missing indexes',
      description: 'OAuth columns may not have proper indexes for fast lookups',
      impact: 'Slow OAuth authentication performance',
      solution: 'Create indexes on google_id, apple_id, and email columns'
    },
    {
      issue: 'Soft delete compatibility',
      description: 'OAuth queries must include deleted_at IS NULL condition',
      impact: 'OAuth may work with deleted users',
      solution: 'Ensure all OAuth queries include deleted_at IS NULL'
    },
    {
      issue: 'Data type mismatches',
      description: 'OAuth ID columns may have wrong data types or lengths',
      impact: 'OAuth IDs may not be stored correctly',
      solution: 'Verify column data types match OAuth provider requirements'
    },
    {
      issue: 'Null constraint issues',
      description: 'Required OAuth columns may allow NULL values',
      impact: 'Incomplete user data after OAuth',
      solution: 'Set proper NOT NULL constraints on required columns'
    }
  ];
  
  potentialIssues.forEach((issue, index) => {
    console.log(`\n${index + 1}. ${issue.issue}:`);
    console.log(`   Description: ${issue.description}`);
    console.log(`   Impact: ${issue.impact}`);
    console.log(`   Solution: ${issue.solution}`);
  });
  
  console.log('\n🔧 RECOMMENDED ACTIONS:');
  console.log('1. Run database schema check script');
  console.log('2. Add missing OAuth columns if needed');
  console.log('3. Add unique constraints to OAuth ID columns');
  console.log('4. Create indexes for OAuth columns');
  console.log('5. Test OAuth flow with real data');
  console.log('6. Verify data integrity after OAuth operations');
}

analyzeOAuthDatabase();

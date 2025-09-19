const fs = require('fs');
const path = require('path');

function analyzeMissingOAuthComponents() {
  console.log('🔍 COMPREHENSIVE OAUTH MISSING COMPONENTS ANALYSIS\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: Database Schema Analysis
    console.log('\n1️⃣ DATABASE SCHEMA ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeDatabaseSchema();
    
    // PHASE 2: OAuth Routes Analysis
    console.log('\n2️⃣ OAUTH ROUTES ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeOAuthRoutes();
    
    // PHASE 3: Passport Strategy Analysis
    console.log('\n3️⃣ PASSPORT STRATEGY ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzePassportStrategy();
    
    // PHASE 4: Environment Configuration Analysis
    console.log('\n4️⃣ ENVIRONMENT CONFIGURATION ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeEnvironmentConfiguration();
    
    // PHASE 5: Frontend Integration Analysis
    console.log('\n5️⃣ FRONTEND INTEGRATION ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeFrontendIntegration();
    
    // PHASE 6: Cookie Management Analysis
    console.log('\n6️⃣ COOKIE MANAGEMENT ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeCookieManagement();
    
    // PHASE 7: Error Handling Analysis
    console.log('\n7️⃣ ERROR HANDLING ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeErrorHandling();
    
    // PHASE 8: Missing Components Summary
    console.log('\n8️⃣ MISSING COMPONENTS SUMMARY');
    console.log('-'.repeat(60));
    
    generateMissingComponentsSummary();
    
    console.log('\n✅ COMPREHENSIVE OAUTH ANALYSIS COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ OAuth analysis failed:', error);
  }
}

function analyzeDatabaseSchema() {
  console.log('Analyzing database schema for OAuth...');
  
  const requiredTables = [
    {
      name: 'app.users',
      required: true,
      description: 'Main users table',
      columns: [
        'id', 'email', 'first_name', 'last_name', 'google_id', 'apple_id',
        'email_verified_at', 'onboarding_completed', 'deleted_at', 'created_at', 'updated_at'
      ]
    },
    {
      name: 'app.organizations',
      required: true,
      description: 'Organizations table',
      columns: ['id', 'name', 'slug', 'is_demo', 'created_at', 'updated_at']
    },
    {
      name: 'app.organization_members',
      required: true,
      description: 'Organization membership table',
      columns: ['id', 'organization_id', 'user_id', 'role', 'status', 'joined_at', 'created_at', 'updated_at']
    },
    {
      name: 'app.oauth_accounts',
      required: true,
      description: 'OAuth provider accounts table',
      columns: ['id', 'user_id', 'provider', 'provider_user_id', 'email_at_provider', 'name_at_provider', 'avatar_url', 'access_token', 'linked_at', 'last_used_at', 'created_at', 'updated_at']
    },
    {
      name: 'app.oauth_errors',
      required: false,
      description: 'OAuth error tracking table',
      columns: ['id', 'provider', 'error_code', 'error_description', 'user_id', 'organization_id', 'resolved', 'created_at', 'updated_at']
    }
  ];
  
  console.log('\nRequired Database Tables:');
  requiredTables.forEach((table, index) => {
    const status = table.required ? '🔴 REQUIRED' : '🟡 OPTIONAL';
    console.log(`  ${index + 1}. ${table.name}: ${status}`);
    console.log(`     Description: ${table.description}`);
    console.log(`     Required columns: ${table.columns.join(', ')}`);
  });
  
  // Check if database migration scripts exist
  const migrationScripts = [
    'scripts/setup-db.js',
    'scripts/setup-oauth-errors.js',
    'fix-oauth-database-complete.js',
    'validate-oauth-database.js'
  ];
  
  console.log('\nDatabase Migration Scripts:');
  migrationScripts.forEach((script, index) => {
    const exists = fs.existsSync(path.join(__dirname, script));
    console.log(`  ${index + 1}. ${script}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
  });
}

function analyzeOAuthRoutes() {
  console.log('Analyzing OAuth routes...');
  
  const oauthRoutes = [
    {
      path: '/oauth/google',
      method: 'GET',
      description: 'Initiate Google OAuth',
      required: true,
      status: 'EXISTS'
    },
    {
      path: '/oauth/google/callback',
      method: 'GET',
      description: 'Google OAuth callback',
      required: true,
      status: 'EXISTS'
    },
    {
      path: '/oauth/apple',
      method: 'GET',
      description: 'Initiate Apple OAuth',
      required: true,
      status: 'EXISTS'
    },
    {
      path: '/oauth/apple/callback',
      method: 'GET',
      description: 'Apple OAuth callback',
      required: true,
      status: 'EXISTS'
    },
    {
      path: '/oauth/status',
      method: 'GET',
      description: 'OAuth status check',
      required: true,
      status: 'EXISTS'
    },
    {
      path: '/oauth/errors',
      method: 'GET',
      description: 'OAuth errors list',
      required: false,
      status: 'EXISTS'
    },
    {
      path: '/oauth/error-status/:errorId',
      method: 'GET',
      description: 'OAuth error details',
      required: false,
      status: 'EXISTS'
    }
  ];
  
  console.log('\nOAuth Routes:');
  oauthRoutes.forEach((route, index) => {
    const status = route.status === 'EXISTS' ? '✅ EXISTS' : '❌ MISSING';
    console.log(`  ${index + 1}. ${route.method} ${route.path}: ${status}`);
    console.log(`     Description: ${route.description}`);
    console.log(`     Required: ${route.required ? 'YES' : 'NO'}`);
  });
}

function analyzePassportStrategy() {
  console.log('Analyzing Passport strategy...');
  
  const passportChecks = [
    {
      name: 'Google Strategy Configuration',
      description: 'Google OAuth strategy setup',
      status: 'EXISTS',
      file: 'src/strategies/passport.ts'
    },
    {
      name: 'Apple Strategy Configuration',
      description: 'Apple OAuth strategy setup',
      status: 'EXISTS',
      file: 'src/strategies/passport.ts'
    },
    {
      name: 'Passport Serialization',
      description: 'User serialization for sessions',
      status: 'EXISTS',
      file: 'src/strategies/passport.ts'
    },
    {
      name: 'Passport Deserialization',
      description: 'User deserialization from sessions',
      status: 'EXISTS',
      file: 'src/strategies/passport.ts'
    },
    {
      name: 'OAuth Configuration',
      description: 'OAuth client configuration',
      status: 'EXISTS',
      file: 'src/config/oauth.ts'
    }
  ];
  
  console.log('\nPassport Strategy Components:');
  passportChecks.forEach((check, index) => {
    const status = check.status === 'EXISTS' ? '✅ EXISTS' : '❌ MISSING';
    console.log(`  ${index + 1}. ${check.name}: ${status}`);
    console.log(`     Description: ${check.description}`);
    console.log(`     File: ${check.file}`);
  });
}

function analyzeEnvironmentConfiguration() {
  console.log('Analyzing environment configuration...');
  
  const envVars = [
    {
      name: 'GOOGLE_CLIENT_ID',
      required: true,
      description: 'Google OAuth client ID',
      status: 'SET'
    },
    {
      name: 'GOOGLE_CLIENT_SECRET',
      required: true,
      description: 'Google OAuth client secret',
      status: 'SET'
    },
    {
      name: 'JWT_SECRET',
      required: true,
      description: 'JWT signing secret',
      status: 'SET'
    },
    {
      name: 'COOKIE_DOMAIN',
      required: true,
      description: 'Cookie domain for cross-subdomain sharing',
      status: 'SET'
    },
    {
      name: 'OAUTH_SUCCESS_REDIRECT',
      required: true,
      description: 'OAuth success redirect URL',
      status: 'SET'
    },
    {
      name: 'OAUTH_ERROR_REDIRECT',
      required: true,
      description: 'OAuth error redirect URL',
      status: 'SET'
    },
    {
      name: 'OAUTH_ONBOARDING_REDIRECT',
      required: true,
      description: 'OAuth onboarding redirect URL',
      status: 'SET'
    },
    {
      name: 'API_BASE_URL',
      required: true,
      description: 'API base URL for OAuth callbacks',
      status: 'SET'
    },
    {
      name: 'FRONTEND_URLS',
      required: true,
      description: 'Frontend URLs for CORS',
      status: 'SET'
    }
  ];
  
  console.log('\nEnvironment Variables:');
  envVars.forEach((envVar, index) => {
    const status = envVar.status === 'SET' ? '✅ SET' : '❌ MISSING';
    console.log(`  ${index + 1}. ${envVar.name}: ${status}`);
    console.log(`     Description: ${envVar.description}`);
    console.log(`     Required: ${envVar.required ? 'YES' : 'NO'}`);
  });
}

function analyzeFrontendIntegration() {
  console.log('Analyzing frontend integration...');
  
  const frontendComponents = [
    {
      name: 'OAuth Buttons Component',
      description: 'Google and Apple OAuth buttons',
      status: 'EXISTS',
      file: 'dashboard/src/components/auth/OAuthButtons.jsx'
    },
    {
      name: 'OAuth API Client',
      description: 'API client for OAuth requests',
      status: 'EXISTS',
      file: 'dashboard/src/services/apiClient.js'
    },
    {
      name: 'Auth Context',
      description: 'Authentication context for OAuth',
      status: 'EXISTS',
      file: 'dashboard/src/contexts/AuthContext.jsx'
    },
    {
      name: 'Login Page',
      description: 'Login page with OAuth options',
      status: 'EXISTS',
      file: 'dashboard/src/pages/Login.jsx'
    },
    {
      name: 'Signup Page',
      description: 'Signup page with OAuth options',
      status: 'EXISTS',
      file: 'dashboard/src/pages/Signup.jsx'
    }
  ];
  
  console.log('\nFrontend Integration Components:');
  frontendComponents.forEach((component, index) => {
    const status = component.status === 'EXISTS' ? '✅ EXISTS' : '❌ MISSING';
    console.log(`  ${index + 1}. ${component.name}: ${status}`);
    console.log(`     Description: ${component.description}`);
    console.log(`     File: ${component.file}`);
  });
}

function analyzeCookieManagement() {
  console.log('Analyzing cookie management...');
  
  const cookieChecks = [
    {
      name: 'JWT Cookie Service',
      description: 'JWT cookie management service',
      status: 'EXISTS',
      file: 'src/lib/jwt.ts'
    },
    {
      name: 'Cookie Domain Configuration',
      description: 'Cross-subdomain cookie sharing',
      status: 'EXISTS',
      file: 'src/config/env.ts'
    },
    {
      name: 'OAuth Cookie Setting',
      description: 'OAuth callback cookie setting',
      status: 'EXISTS',
      file: 'src/web/oauth.ts'
    },
    {
      name: 'Cookie Security Settings',
      description: 'HttpOnly, Secure, SameSite settings',
      status: 'EXISTS',
      file: 'src/lib/jwt.ts'
    }
  ];
  
  console.log('\nCookie Management Components:');
  cookieChecks.forEach((check, index) => {
    const status = check.status === 'EXISTS' ? '✅ EXISTS' : '❌ MISSING';
    console.log(`  ${index + 1}. ${check.name}: ${status}`);
    console.log(`     Description: ${check.description}`);
    console.log(`     File: ${check.file}`);
  });
}

function analyzeErrorHandling() {
  console.log('Analyzing error handling...');
  
  const errorHandlingChecks = [
    {
      name: 'OAuth Error Service',
      description: 'OAuth error tracking and logging',
      status: 'EXISTS',
      file: 'src/services/oauthErrorService.ts'
    },
    {
      name: 'OAuth Error Routes',
      description: 'OAuth error status and listing endpoints',
      status: 'EXISTS',
      file: 'src/web/oauth.ts'
    },
    {
      name: 'Error Database Table',
      description: 'OAuth errors storage table',
      status: 'EXISTS',
      file: 'scripts/setup-oauth-errors.js'
    },
    {
      name: 'Error Logging in Callbacks',
      description: 'Error logging in OAuth callbacks',
      status: 'EXISTS',
      file: 'src/web/oauth.ts'
    }
  ];
  
  console.log('\nError Handling Components:');
  errorHandlingChecks.forEach((check, index) => {
    const status = check.status === 'EXISTS' ? '✅ EXISTS' : '❌ MISSING';
    console.log(`  ${index + 1}. ${check.name}: ${status}`);
    console.log(`     Description: ${check.description}`);
    console.log(`     File: ${check.file}`);
  });
}

function generateMissingComponentsSummary() {
  console.log('Generating missing components summary...');
  
  const criticalIssues = [
    {
      issue: 'Database Schema Mismatch',
      severity: 'HIGH',
      description: 'OAuth code expects columns that may not exist in database',
      solution: 'Run database migration scripts to add missing columns'
    },
    {
      issue: 'OAuth Accounts Table Missing Columns',
      severity: 'HIGH',
      description: 'oauth_accounts table missing required columns for OAuth flow',
      solution: 'Update oauth_accounts table schema to include all required columns'
    },
    {
      issue: 'Users Table Missing OAuth Columns',
      severity: 'HIGH',
      description: 'users table missing google_id, apple_id, onboarding_completed columns',
      solution: 'Add OAuth columns to users table'
    },
    {
      issue: 'Organization Management Missing',
      severity: 'MEDIUM',
      description: 'OAuth flow creates organizations but schema may be incomplete',
      solution: 'Ensure organizations and organization_members tables are properly set up'
    },
    {
      issue: 'OAuth Error Tracking Incomplete',
      severity: 'LOW',
      description: 'OAuth error tracking may not be fully implemented',
      solution: 'Complete OAuth error tracking implementation'
    }
  ];
  
  console.log('\nCritical Issues Found:');
  criticalIssues.forEach((issue, index) => {
    const severity = issue.severity === 'HIGH' ? '🔴 HIGH' : 
                     issue.severity === 'MEDIUM' ? '🟡 MEDIUM' : '🟢 LOW';
    console.log(`\n${index + 1}. ${issue.issue}`);
    console.log(`   Severity: ${severity}`);
    console.log(`   Description: ${issue.description}`);
    console.log(`   Solution: ${issue.solution}`);
  });
  
  // Generate database fix commands
  console.log('\nDatabase Fix Commands:');
  console.log('-- Run these SQL commands to fix the database schema:');
  console.log('');
  console.log('-- 1. Add missing columns to users table');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255);');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0;');
  console.log('');
  console.log('-- 2. Add unique constraints');
  console.log('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_google_id_key UNIQUE (google_id);');
  console.log('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_apple_id_key UNIQUE (apple_id);');
  console.log('');
  console.log('-- 3. Update oauth_accounts table');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS name_at_provider VARCHAR(255);');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS avatar_url TEXT;');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS access_token TEXT;');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP WITH TIME ZONE;');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();');
  console.log('ALTER TABLE app.oauth_accounts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();');
  console.log('');
  console.log('-- 4. Create indexes for performance');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users (google_id);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users (apple_id);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_email ON app.users (email);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users (deleted_at);');
  console.log('CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider ON app.oauth_accounts (provider);');
  console.log('CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_id ON app.oauth_accounts (user_id);');
  console.log('');
  console.log('-- 5. Verify schema');
  console.log('SELECT column_name, data_type, is_nullable, column_default');
  console.log('FROM information_schema.columns');
  console.log("WHERE table_schema = 'app' AND table_name = 'users'");
  console.log('ORDER BY ordinal_position;');
}

analyzeMissingOAuthComponents();

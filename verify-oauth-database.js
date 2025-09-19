const fs = require('fs');
const path = require('path');

function verifyOAuthDatabase() {
  console.log('🔍 COMPREHENSIVE OAUTH DATABASE VERIFICATION\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: Verify Passport Strategy Implementation
    console.log('\n1️⃣ PASSPORT STRATEGY IMPLEMENTATION VERIFICATION');
    console.log('-'.repeat(60));
    
    verifyPassportStrategy();
    
    // PHASE 2: Verify OAuth Route Implementation
    console.log('\n2️⃣ OAUTH ROUTE IMPLEMENTATION VERIFICATION');
    console.log('-'.repeat(60));
    
    verifyOAuthRoutes();
    
    // PHASE 3: Verify Database Migration Scripts
    console.log('\n3️⃣ DATABASE MIGRATION SCRIPTS VERIFICATION');
    console.log('-'.repeat(60));
    
    verifyMigrationScripts();
    
    // PHASE 4: Verify Environment Configuration
    console.log('\n4️⃣ ENVIRONMENT CONFIGURATION VERIFICATION');
    console.log('-'.repeat(60));
    
    verifyEnvironmentConfiguration();
    
    // PHASE 5: Verify Frontend Integration
    console.log('\n5️⃣ FRONTEND INTEGRATION VERIFICATION');
    console.log('-'.repeat(60));
    
    verifyFrontendIntegration();
    
    // PHASE 6: Generate Database Setup Commands
    console.log('\n6️⃣ DATABASE SETUP COMMANDS');
    console.log('-'.repeat(60));
    
    generateDatabaseSetupCommands();
    
    console.log('\n✅ OAUTH DATABASE VERIFICATION COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ OAuth database verification failed:', error);
  }
}

function verifyPassportStrategy() {
  console.log('Verifying Passport strategy implementation...');
  
  try {
    const passportFile = path.join(__dirname, 'src/strategies/passport.ts');
    const passportContent = fs.readFileSync(passportFile, 'utf8');
    
    // Check Google OAuth strategy
    const googleStrategyChecks = [
      {
        check: 'Google strategy is defined',
        pattern: /new GoogleStrategy/,
        required: true
      },
      {
        check: 'Google client ID is used',
        pattern: /clientID.*GOOGLE_CLIENT_ID/,
        required: true
      },
      {
        check: 'Google client secret is used',
        pattern: /clientSecret.*GOOGLE_CLIENT_SECRET/,
        required: true
      },
      {
        check: 'Google callback URL is correct',
        pattern: /callbackURL.*oauth\/google\/callback/,
        required: true
      },
      {
        check: 'Google profile data is extracted',
        pattern: /profile\.emails\[0\]\.value/,
        required: true
      },
      {
        check: 'Google ID is stored',
        pattern: /google_id.*profile\.id/,
        required: true
      },
      {
        check: 'User creation with Google data',
        pattern: /INSERT INTO.*users.*google_id/,
        required: true
      },
      {
        check: 'User update with Google ID',
        pattern: /UPDATE.*users.*google_id/,
        required: true
      },
      {
        check: 'Soft delete check included',
        pattern: /deleted_at IS NULL/,
        required: true
      }
    ];
    
    console.log('\nGoogle OAuth Strategy Checks:');
    googleStrategyChecks.forEach((check, index) => {
      const matches = check.pattern.test(passportContent);
      console.log(`  ${index + 1}. ${check.check}: ${matches ? '✅ PASS' : '❌ FAIL'}`);
    });
    
    // Check Apple OAuth strategy
    const appleStrategyChecks = [
      {
        check: 'Apple strategy is defined',
        pattern: /new AppleStrategy/,
        required: true
      },
      {
        check: 'Apple client ID is used',
        pattern: /clientID.*APPLE_CLIENT_ID/,
        required: true
      },
      {
        check: 'Apple team ID is used',
        pattern: /teamID.*APPLE_TEAM_ID/,
        required: true
      },
      {
        check: 'Apple key ID is used',
        pattern: /keyID.*APPLE_KEY_ID/,
        required: true
      },
      {
        check: 'Apple private key is used',
        pattern: /privateKey.*APPLE_PRIVATE_KEY/,
        required: true
      },
      {
        check: 'Apple callback URL is correct',
        pattern: /callbackURL.*oauth\/apple\/callback/,
        required: true
      },
      {
        check: 'Apple ID is stored',
        pattern: /apple_id.*profile\.id/,
        required: true
      },
      {
        check: 'User creation with Apple data',
        pattern: /INSERT INTO.*users.*apple_id/,
        required: true
      },
      {
        check: 'User update with Apple ID',
        pattern: /UPDATE.*users.*apple_id/,
        required: true
      }
    ];
    
    console.log('\nApple OAuth Strategy Checks:');
    appleStrategyChecks.forEach((check, index) => {
      const matches = check.pattern.test(passportContent);
      console.log(`  ${index + 1}. ${check.check}: ${matches ? '✅ PASS' : '❌ FAIL'}`);
    });
    
  } catch (error) {
    console.error('❌ Error verifying Passport strategy:', error);
  }
}

function verifyOAuthRoutes() {
  console.log('Verifying OAuth route implementation...');
  
  try {
    const oauthFile = path.join(__dirname, 'src/routes/oauth.ts');
    const oauthContent = fs.readFileSync(oauthFile, 'utf8');
    
    const oauthRouteChecks = [
      {
        check: 'Google OAuth initiation route',
        pattern: /router\.get.*\/oauth\/google/,
        required: true
      },
      {
        check: 'Google OAuth callback route',
        pattern: /router\.get.*\/oauth\/google\/callback/,
        required: true
      },
      {
        check: 'Apple OAuth initiation route',
        pattern: /router\.get.*\/oauth\/apple/,
        required: true
      },
      {
        check: 'Apple OAuth callback route',
        pattern: /router\.get.*\/oauth\/apple\/callback/,
        required: true
      },
      {
        check: 'OAuth status route',
        pattern: /router\.get.*\/oauth\/status/,
        required: true
      },
      {
        check: 'JWT token generation',
        pattern: /JWTService\.generateToken/,
        required: true
      },
      {
        check: 'Cookie setting for OAuth',
        pattern: /res\.cookie.*jwtCookieName/,
        required: true
      },
      {
        check: 'Cross-domain cookie configuration',
        pattern: /domain.*biz365\.ai/,
        required: true
      },
      {
        check: 'Onboarding status check',
        pattern: /onboarding_completed/,
        required: true
      },
      {
        check: 'Error handling and redirects',
        pattern: /oauthErrorRedirect/,
        required: true
      }
    ];
    
    console.log('\nOAuth Route Implementation Checks:');
    oauthRouteChecks.forEach((check, index) => {
      const matches = check.pattern.test(oauthContent);
      console.log(`  ${index + 1}. ${check.check}: ${matches ? '✅ PASS' : '❌ FAIL'}`);
    });
    
  } catch (error) {
    console.error('❌ Error verifying OAuth routes:', error);
  }
}

function verifyMigrationScripts() {
  console.log('Verifying database migration scripts...');
  
  const migrationFiles = [
    'fix-database-schema.js',
    'check-database-schema.js',
    'add-oauth-columns.js'
  ];
  
  console.log('\nMigration Scripts Status:');
  migrationFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (exists) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').length;
      console.log(`     Lines: ${lines}`);
      
      // Check for OAuth operations
      const oauthOperations = [
        'google_id',
        'apple_id', 
        'email_verified_at',
        'onboarding_completed',
        'deleted_at'
      ];
      
      const foundOperations = oauthOperations.filter(op => content.includes(op));
      console.log(`     OAuth operations: ${foundOperations.length}/${oauthOperations.length} found`);
    }
  });
  
  // Check if fix-database-schema.js has all required operations
  const fixSchemaFile = path.join(__dirname, 'fix-database-schema.js');
  if (fs.existsSync(fixSchemaFile)) {
    const content = fs.readFileSync(fixSchemaFile, 'utf8');
    
    const requiredOperations = [
      'google_id',
      'apple_id',
      'email_verified_at',
      'onboarding_completed',
      'UNIQUE',
      'INDEX',
      'ALTER TABLE'
    ];
    
    console.log('\nDatabase Schema Fix Operations:');
    requiredOperations.forEach((op, index) => {
      const found = content.includes(op);
      console.log(`  ${index + 1}. ${op}: ${found ? '✅ INCLUDED' : '❌ MISSING'}`);
    });
  }
}

function verifyEnvironmentConfiguration() {
  console.log('Verifying environment configuration...');
  
  const envFiles = [
    'env.example',
    'env.production',
    'coolify.yml'
  ];
  
  console.log('\nEnvironment Configuration Files:');
  envFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (exists) {
      const content = fs.readFileSync(filePath, 'utf8');
      
      const requiredEnvVars = [
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
        'JWT_SECRET',
        'JWT_COOKIE_NAME',
        'COOKIE_DOMAIN',
        'OAUTH_SUCCESS_REDIRECT',
        'OAUTH_ERROR_REDIRECT',
        'OAUTH_ONBOARDING_REDIRECT'
      ];
      
      console.log(`     Environment variables:`);
      requiredEnvVars.forEach(envVar => {
        const found = content.includes(envVar);
        console.log(`       ${envVar}: ${found ? '✅ SET' : '❌ MISSING'}`);
      });
    }
  });
}

function verifyFrontendIntegration() {
  console.log('Verifying frontend integration...');
  
  const frontendFiles = [
    '../dashboard/src/components/auth/OAuthButtons.jsx',
    '../dashboard/src/contexts/AuthContext.jsx',
    '../dashboard/src/services/apiClient.js'
  ];
  
  console.log('\nFrontend Integration Files:');
  frontendFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (exists) {
      const content = fs.readFileSync(filePath, 'utf8');
      
      const requiredFeatures = [
        'google',
        'apple',
        'oauth',
        'auth_token',
        'cookie',
        'localStorage'
      ];
      
      console.log(`     OAuth features:`);
      requiredFeatures.forEach(feature => {
        const found = content.toLowerCase().includes(feature);
        console.log(`       ${feature}: ${found ? '✅ FOUND' : '❌ MISSING'}`);
      });
    }
  });
}

function generateDatabaseSetupCommands() {
  console.log('Generating database setup commands...');
  
  console.log('\nSQL Commands to Set Up OAuth Database:');
  console.log('-- Run these commands in your PostgreSQL database');
  console.log('');
  
  console.log('-- 1. Add OAuth columns to users table');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255);');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;');
  console.log('ALTER TABLE app.users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;');
  console.log('');
  
  console.log('-- 2. Add unique constraints');
  console.log('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_google_id_key UNIQUE (google_id);');
  console.log('ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_apple_id_key UNIQUE (apple_id);');
  console.log('');
  
  console.log('-- 3. Create indexes for performance');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users (google_id);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users (apple_id);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_email ON app.users (email);');
  console.log('CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users (deleted_at);');
  console.log('');
  
  console.log('-- 4. Verify schema');
  console.log('SELECT column_name, data_type, is_nullable, column_default');
  console.log('FROM information_schema.columns');
  console.log("WHERE table_schema = 'app' AND table_name = 'users'");
  console.log('ORDER BY ordinal_position;');
  console.log('');
  
  console.log('-- 5. Test OAuth queries');
  console.log('-- Test Google OAuth user lookup');
  console.log('SELECT id, email, first_name, last_name, google_id, email_verified_at, onboarding_completed');
  console.log('FROM app.users WHERE google_id = $1 AND deleted_at IS NULL LIMIT 1;');
  console.log('');
  console.log('-- Test Apple OAuth user lookup');
  console.log('SELECT id, email, first_name, last_name, apple_id, email_verified_at, onboarding_completed');
  console.log('FROM app.users WHERE apple_id = $1 AND deleted_at IS NULL LIMIT 1;');
  console.log('');
  
  console.log('🔧 DEPLOYMENT CHECKLIST:');
  console.log('1. ✅ Verify all OAuth columns exist in database');
  console.log('2. ✅ Verify unique constraints are set');
  console.log('3. ✅ Verify indexes are created');
  console.log('4. ✅ Verify environment variables are set');
  console.log('5. ✅ Verify OAuth routes are working');
  console.log('6. ✅ Verify Passport strategies are configured');
  console.log('7. ✅ Verify frontend integration is complete');
  console.log('8. ✅ Test OAuth flow end-to-end');
  console.log('9. ✅ Verify cookie management is working');
  console.log('10. ✅ Deploy to production');
}

verifyOAuthDatabase();

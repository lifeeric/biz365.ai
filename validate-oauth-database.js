const fs = require('fs');
const path = require('path');

function validateOAuthDatabase() {
  console.log('🔍 COMPREHENSIVE OAUTH DATABASE VALIDATION\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: Validate Passport Strategy Implementation
    console.log('\n1️⃣ PASSPORT STRATEGY VALIDATION');
    console.log('-'.repeat(60));
    
    validatePassportStrategy();
    
    // PHASE 2: Validate OAuth Route Implementation
    console.log('\n2️⃣ OAUTH ROUTE VALIDATION');
    console.log('-'.repeat(60));
    
    validateOAuthRoutes();
    
    // PHASE 3: Validate Database Schema Requirements
    console.log('\n3️⃣ DATABASE SCHEMA REQUIREMENTS VALIDATION');
    console.log('-'.repeat(60));
    
    validateDatabaseSchemaRequirements();
    
    // PHASE 4: Validate Environment Configuration
    console.log('\n4️⃣ ENVIRONMENT CONFIGURATION VALIDATION');
    console.log('-'.repeat(60));
    
    validateEnvironmentConfiguration();
    
    // PHASE 5: Validate Frontend Integration
    console.log('\n5️⃣ FRONTEND INTEGRATION VALIDATION');
    console.log('-'.repeat(60));
    
    validateFrontendIntegration();
    
    // PHASE 6: Generate Production Deployment Commands
    console.log('\n6️⃣ PRODUCTION DEPLOYMENT COMMANDS');
    console.log('-'.repeat(60));
    
    generateProductionDeploymentCommands();
    
    console.log('\n✅ OAUTH DATABASE VALIDATION COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ OAuth database validation failed:', error);
  }
}

function validatePassportStrategy() {
  console.log('Validating Passport strategy implementation...');
  
  try {
    const passportFile = path.join(__dirname, 'src/strategies/passport.ts');
    const passportContent = fs.readFileSync(passportFile, 'utf8');
    
    // Google OAuth Strategy Validation
    console.log('\nGoogle OAuth Strategy:');
    
    const googleChecks = [
      {
        name: 'GoogleStrategy is imported and configured',
        test: () => passportContent.includes('GoogleStrategy') && passportContent.includes('passport.use')
      },
      {
        name: 'Google client ID configuration',
        test: () => passportContent.includes('clientID: oauthConfig.google.clientId')
      },
      {
        name: 'Google client secret configuration',
        test: () => passportContent.includes('clientSecret: oauthConfig.google.clientSecret')
      },
      {
        name: 'Google callback URL configuration',
        test: () => passportContent.includes('callbackURL: oauthConfig.google.callbackUrl')
      },
      {
        name: 'Google profile data extraction',
        test: () => passportContent.includes('profile.emails[0].value') && passportContent.includes('profile.name.givenName')
      },
      {
        name: 'Google ID storage in database',
        test: () => passportContent.includes('google_id: profile.id')
      },
      {
        name: 'User creation with Google data',
        test: () => passportContent.includes('INSERT INTO app.users') && passportContent.includes('google_id')
      },
      {
        name: 'User update with Google ID',
        test: () => passportContent.includes('UPDATE app.users') && passportContent.includes('google_id')
      },
      {
        name: 'Soft delete check included',
        test: () => passportContent.includes('deleted_at IS NULL')
      },
      {
        name: 'Error handling implemented',
        test: () => passportContent.includes('catch (error: unknown)')
      }
    ];
    
    googleChecks.forEach((check, index) => {
      const passed = check.test();
      console.log(`  ${index + 1}. ${check.name}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
    });
    
    // Apple OAuth Strategy Validation
    console.log('\nApple OAuth Strategy:');
    
    const appleChecks = [
      {
        name: 'AppleStrategy is imported and configured',
        test: () => passportContent.includes('AppleStrategy') && passportContent.includes('passport.use')
      },
      {
        name: 'Apple client ID configuration',
        test: () => passportContent.includes('clientID: oauthConfig.apple.clientId')
      },
      {
        name: 'Apple team ID configuration',
        test: () => passportContent.includes('teamID: oauthConfig.apple.teamId')
      },
      {
        name: 'Apple key ID configuration',
        test: () => passportContent.includes('keyID: oauthConfig.apple.keyId')
      },
      {
        name: 'Apple private key configuration',
        test: () => passportContent.includes('privateKey: oauthConfig.apple.privateKey')
      },
      {
        name: 'Apple callback URL configuration',
        test: () => passportContent.includes('callbackURL: oauthConfig.apple.callbackUrl')
      },
      {
        name: 'Apple ID storage in database',
        test: () => passportContent.includes('apple_id: profile.id')
      },
      {
        name: 'User creation with Apple data',
        test: () => passportContent.includes('INSERT INTO app.users') && passportContent.includes('apple_id')
      },
      {
        name: 'User update with Apple ID',
        test: () => passportContent.includes('UPDATE app.users') && passportContent.includes('apple_id')
      }
    ];
    
    appleChecks.forEach((check, index) => {
      const passed = check.test();
      console.log(`  ${index + 1}. ${check.name}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
    });
    
  } catch (error) {
    console.error('❌ Error validating Passport strategy:', error);
  }
}

function validateOAuthRoutes() {
  console.log('Validating OAuth route implementation...');
  
  try {
    const oauthFile = path.join(__dirname, 'src/routes/oauth.ts');
    const oauthContent = fs.readFileSync(oauthFile, 'utf8');
    
    const oauthChecks = [
      {
        name: 'Google OAuth initiation route',
        test: () => oauthContent.includes('router.get(\'/oauth/google\'')
      },
      {
        name: 'Google OAuth callback route',
        test: () => oauthContent.includes('router.get(\'/oauth/google/callback\'')
      },
      {
        name: 'Apple OAuth initiation route',
        test: () => oauthContent.includes('router.get(\'/oauth/apple\'')
      },
      {
        name: 'Apple OAuth callback route',
        test: () => oauthContent.includes('router.get(\'/oauth/apple/callback\'')
      },
      {
        name: 'OAuth status route',
        test: () => oauthContent.includes('router.get(\'/oauth/status\'')
      },
      {
        name: 'JWT token generation',
        test: () => oauthContent.includes('JWTService.generateToken')
      },
      {
        name: 'Cookie setting for OAuth',
        test: () => oauthContent.includes('res.cookie(env.jwtCookieName')
      },
      {
        name: 'Cross-domain cookie configuration',
        test: () => oauthContent.includes('domain: env.cookieDomain')
      },
      {
        name: 'Onboarding status check',
        test: () => oauthContent.includes('onboarding_completed')
      },
      {
        name: 'Error handling and redirects',
        test: () => oauthContent.includes('oauthErrorRedirect')
      },
      {
        name: 'Success redirect handling',
        test: () => oauthContent.includes('oauthSuccessRedirect')
      },
      {
        name: 'Onboarding redirect handling',
        test: () => oauthContent.includes('oauthOnboardingRedirect')
      }
    ];
    
    oauthChecks.forEach((check, index) => {
      const passed = check.test();
      console.log(`  ${index + 1}. ${check.name}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
    });
    
  } catch (error) {
    console.error('❌ Error validating OAuth routes:', error);
  }
}

function validateDatabaseSchemaRequirements() {
  console.log('Validating database schema requirements...');
  
  const requiredSchema = {
    table: 'app.users',
    columns: [
      { name: 'id', type: 'UUID', purpose: 'Primary key' },
      { name: 'email', type: 'VARCHAR(255)', purpose: 'User email' },
      { name: 'first_name', type: 'VARCHAR(255)', purpose: 'First name from OAuth' },
      { name: 'last_name', type: 'VARCHAR(255)', purpose: 'Last name from OAuth' },
      { name: 'name', type: 'VARCHAR(255)', purpose: 'Full name from OAuth' },
      { name: 'google_id', type: 'VARCHAR(255)', purpose: 'Google OAuth ID' },
      { name: 'apple_id', type: 'VARCHAR(255)', purpose: 'Apple OAuth ID' },
      { name: 'email_verified_at', type: 'TIMESTAMP WITH TIME ZONE', purpose: 'Email verification' },
      { name: 'onboarding_completed', type: 'BOOLEAN', purpose: 'Onboarding status' },
      { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', purpose: 'Creation timestamp' },
      { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', purpose: 'Update timestamp' },
      { name: 'deleted_at', type: 'TIMESTAMP WITH TIME ZONE', purpose: 'Soft delete' }
    ],
    constraints: [
      { name: 'users_pkey', type: 'PRIMARY KEY', columns: ['id'] },
      { name: 'users_email_key', type: 'UNIQUE', columns: ['email'] },
      { name: 'users_google_id_key', type: 'UNIQUE', columns: ['google_id'] },
      { name: 'users_apple_id_key', type: 'UNIQUE', columns: ['apple_id'] }
    ],
    indexes: [
      { name: 'idx_users_google_id', columns: ['google_id'] },
      { name: 'idx_users_apple_id', columns: ['apple_id'] },
      { name: 'idx_users_email', columns: ['email'] },
      { name: 'idx_users_deleted_at', columns: ['deleted_at'] }
    ]
  };
  
  console.log('\nRequired Database Schema:');
  console.log(`Table: ${requiredSchema.table}`);
  
  console.log('\nRequired Columns:');
  requiredSchema.columns.forEach((col, index) => {
    console.log(`  ${index + 1}. ${col.name}: ${col.type} - ${col.purpose}`);
  });
  
  console.log('\nRequired Constraints:');
  requiredSchema.constraints.forEach((constraint, index) => {
    console.log(`  ${index + 1}. ${constraint.name}: ${constraint.type} (${constraint.columns.join(', ')})`);
  });
  
  console.log('\nRequired Indexes:');
  requiredSchema.indexes.forEach((index, i) => {
    console.log(`  ${i + 1}. ${index.name}: ${index.columns.join(', ')}`);
  });
  
  // Check if migration scripts exist
  console.log('\nMigration Scripts:');
  const migrationScripts = [
    'fix-database-schema.js',
    'fix-oauth-database-complete.js',
    'check-database-schema.js'
  ];
  
  migrationScripts.forEach((script, index) => {
    const exists = fs.existsSync(path.join(__dirname, script));
    console.log(`  ${index + 1}. ${script}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
  });
}

function validateEnvironmentConfiguration() {
  console.log('Validating environment configuration...');
  
  const envFiles = [
    { name: 'env.example', path: 'env.example' },
    { name: 'env.production', path: 'env.production' },
    { name: 'coolify.yml', path: 'coolify.yml' }
  ];
  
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
  
  console.log('\nEnvironment Configuration Files:');
  envFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file.path);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file.name}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
    if (exists) {
      const content = fs.readFileSync(filePath, 'utf8');
      
      console.log(`     Environment variables:`);
      requiredEnvVars.forEach(envVar => {
        const found = content.includes(envVar);
        console.log(`       ${envVar}: ${found ? '✅ SET' : '❌ MISSING'}`);
      });
    }
  });
}

function validateFrontendIntegration() {
  console.log('Validating frontend integration...');
  
  const frontendFiles = [
    { name: 'OAuthButtons.jsx', path: '../dashboard/src/components/auth/OAuthButtons.jsx' },
    { name: 'AuthContext.jsx', path: '../dashboard/src/contexts/AuthContext.jsx' },
    { name: 'apiClient.js', path: '../dashboard/src/services/apiClient.js' }
  ];
  
  console.log('\nFrontend Integration Files:');
  frontendFiles.forEach((file, index) => {
    const filePath = path.join(__dirname, file.path);
    const exists = fs.existsSync(filePath);
    console.log(`  ${index + 1}. ${file.name}: ${exists ? '✅ EXISTS' : '❌ MISSING'}`);
    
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

function generateProductionDeploymentCommands() {
  console.log('Generating production deployment commands...');
  
  console.log('\n🔧 PRODUCTION DEPLOYMENT COMMANDS:');
  console.log('');
  
  console.log('1. Database Setup Commands:');
  console.log('   Run these SQL commands in your PostgreSQL database:');
  console.log('');
  console.log('   -- Add OAuth columns');
  console.log('   ALTER TABLE app.users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);');
  console.log('   ALTER TABLE app.users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255);');
  console.log('   ALTER TABLE app.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;');
  console.log('   ALTER TABLE app.users ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;');
  console.log('   ALTER TABLE app.users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;');
  console.log('');
  console.log('   -- Add unique constraints');
  console.log('   ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_google_id_key UNIQUE (google_id);');
  console.log('   ALTER TABLE app.users ADD CONSTRAINT IF NOT EXISTS users_apple_id_key UNIQUE (apple_id);');
  console.log('');
  console.log('   -- Create indexes');
  console.log('   CREATE INDEX IF NOT EXISTS idx_users_google_id ON app.users (google_id);');
  console.log('   CREATE INDEX IF NOT EXISTS idx_users_apple_id ON app.users (apple_id);');
  console.log('   CREATE INDEX IF NOT EXISTS idx_users_email ON app.users (email);');
  console.log('   CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON app.users (deleted_at);');
  console.log('');
  
  console.log('2. Environment Variables Setup:');
  console.log('   Ensure these environment variables are set in production:');
  console.log('');
  console.log('   GOOGLE_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com');
  console.log('   GOOGLE_CLIENT_SECRET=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');
  console.log('   JWT_SECRET=your-secure-jwt-secret');
  console.log('   JWT_COOKIE_NAME=auth_token');
  console.log('   COOKIE_DOMAIN=.biz365.ai');
  console.log('   OAUTH_SUCCESS_REDIRECT=https://app.biz365.ai');
  console.log('   OAUTH_ERROR_REDIRECT=https://app.biz365.ai/auth/error');
  console.log('   OAUTH_ONBOARDING_REDIRECT=https://app.biz365.ai/onboarding/step1');
  console.log('');
  
  console.log('3. Google Console Configuration:');
  console.log('   Verify these settings in Google Cloud Console:');
  console.log('');
  console.log('   Client ID: 374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com');
  console.log('   Client Secret: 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');
  console.log('   Redirect URI: https://api.biz365.ai/oauth/google/callback');
  console.log('   JavaScript Origins:');
  console.log('     - https://biz365.ai');
  console.log('     - https://app.biz365.ai');
  console.log('     - https://admin.biz365.ai');
  console.log('     - https://get.biz365.ai');
  console.log('');
  
  console.log('4. Deployment Checklist:');
  console.log('   □ Database schema updated with OAuth columns');
  console.log('   □ Unique constraints added for OAuth IDs');
  console.log('   □ Performance indexes created');
  console.log('   □ Environment variables configured');
  console.log('   □ Google Console settings verified');
  console.log('   □ Backend deployed with OAuth fixes');
  console.log('   □ Frontend deployed with OAuth integration');
  console.log('   □ Cookie management working (cross-domain)');
  console.log('   □ OAuth flow tested end-to-end');
  console.log('   □ Error handling verified');
  console.log('');
  
  console.log('5. Testing Commands:');
  console.log('   Test OAuth endpoints:');
  console.log('   curl -I https://api.biz365.ai/oauth/status');
  console.log('   curl -I https://api.biz365.ai/oauth/google');
  console.log('   curl -I https://api.biz365.ai/oauth/apple');
  console.log('');
  console.log('   Test OAuth callback (will fail but show proper error handling):');
  console.log('   curl -I "https://api.biz365.ai/oauth/google/callback?code=test&state=test"');
  console.log('');
}

validateOAuthDatabase();

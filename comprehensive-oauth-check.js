const { Pool } = require('pg');
const https = require('https');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function comprehensiveOAuthCheck() {
  console.log('🔍 COMPREHENSIVE GOOGLE OAUTH CROSS-CHECK ANALYSIS\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: DATABASE SCHEMA VERIFICATION
    console.log('\n📊 PHASE 1: DATABASE SCHEMA VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkDatabaseSchema();
    
    // PHASE 2: BACKEND API ENDPOINTS VERIFICATION
    console.log('\n🔗 PHASE 2: BACKEND API ENDPOINTS VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkBackendEndpoints();
    
    // PHASE 3: FRONTEND INTEGRATION VERIFICATION
    console.log('\n🖥️ PHASE 3: FRONTEND INTEGRATION VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkFrontendIntegration();
    
    // PHASE 4: OAUTH FLOW VERIFICATION
    console.log('\n🔄 PHASE 4: OAUTH FLOW VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkOAuthFlow();
    
    // PHASE 5: ENVIRONMENT CONFIGURATION VERIFICATION
    console.log('\n⚙️ PHASE 5: ENVIRONMENT CONFIGURATION VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkEnvironmentConfiguration();
    
    // PHASE 6: GOOGLE CONSOLE CONFIGURATION VERIFICATION
    console.log('\n🌐 PHASE 6: GOOGLE CONSOLE CONFIGURATION VERIFICATION');
    console.log('-'.repeat(50));
    
    await checkGoogleConsoleConfiguration();
    
    console.log('\n✅ COMPREHENSIVE OAUTH CHECK COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ Comprehensive OAuth check failed:', error);
  } finally {
    await pool.end();
  }
}

async function checkDatabaseSchema() {
  try {
    const client = await pool.connect();
    
    // 1. Check users table structure
    console.log('1️⃣ Checking users table structure...');
    const usersTable = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'users'
      ORDER BY ordinal_position
    `);
    
    console.log('Users table columns:');
    const requiredColumns = [
      'id', 'email', 'first_name', 'last_name', 'name', 
      'google_id', 'apple_id', 'email_verified_at', 
      'created_at', 'updated_at', 'deleted_at'
    ];
    
    const existingColumns = usersTable.rows.map(col => col.column_name);
    requiredColumns.forEach(col => {
      const exists = existingColumns.includes(col);
      const columnInfo = usersTable.rows.find(c => c.column_name === col);
      console.log(`  ${col}: ${exists ? '✅ Present' : '❌ Missing'} ${columnInfo ? `(${columnInfo.data_type})` : ''}`);
    });
    
    // 2. Check for OAuth-specific constraints
    console.log('\n2️⃣ Checking OAuth constraints...');
    const constraints = await client.query(`
      SELECT constraint_name, constraint_type, column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'app' AND tc.table_name = 'users'
    `);
    
    console.log('Table constraints:');
    constraints.rows.forEach(constraint => {
      console.log(`  ${constraint.constraint_name}: ${constraint.constraint_type} on ${constraint.column_name}`);
    });
    
    // 3. Check for indexes
    console.log('\n3️⃣ Checking indexes...');
    const indexes = await client.query(`
      SELECT indexname, indexdef
      FROM pg_indexes 
      WHERE schemaname = 'app' AND tablename = 'users'
    `);
    
    console.log('Table indexes:');
    indexes.rows.forEach(index => {
      console.log(`  ${index.indexname}: ${index.indexdef}`);
    });
    
    // 4. Test user creation with OAuth data
    console.log('\n4️⃣ Testing OAuth user creation...');
    const testEmail = `oauth-test-${Date.now()}@example.com`;
    const testGoogleId = `google-test-${Date.now()}`;
    
    try {
      const createResult = await client.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name, google_id
      `, [
        testEmail,
        'OAuth',
        'Test',
        'OAuth Test User',
        testGoogleId
      ]);
      
      const newUser = createResult.rows[0];
      console.log('✅ OAuth user creation successful:', newUser);
      
      // Test user lookup by email
      const emailLookup = await client.query(`
        SELECT id, email, google_id FROM app.users WHERE email = $1
      `, [testEmail]);
      console.log('✅ Email lookup successful:', emailLookup.rows[0]);
      
      // Test user lookup by Google ID
      const googleLookup = await client.query(`
        SELECT id, email, google_id FROM app.users WHERE google_id = $1
      `, [testGoogleId]);
      console.log('✅ Google ID lookup successful:', googleLookup.rows[0]);
      
      // Cleanup
      await client.query('DELETE FROM app.users WHERE id = $1', [newUser.id]);
      console.log('✅ Test user cleaned up');
      
    } catch (dbOpError) {
      console.log('❌ OAuth user operations failed:', dbOpError.message);
    }
    
    client.release();
    
  } catch (dbError) {
    console.log('❌ Database schema check failed:', dbError.message);
  }
}

async function checkBackendEndpoints() {
  const endpoints = [
    { path: '/oauth/status', method: 'GET', description: 'OAuth status endpoint' },
    { path: '/oauth/google', method: 'GET', description: 'Google OAuth initiation' },
    { path: '/oauth/google/callback', method: 'GET', description: 'Google OAuth callback' },
    { path: '/health', method: 'GET', description: 'Health check endpoint' }
  ];
  
  for (const endpoint of endpoints) {
    try {
      console.log(`Testing ${endpoint.method} ${endpoint.path}...`);
      const response = await makeRequest(`https://api.biz365.ai${endpoint.path}`, endpoint.method);
      
      console.log(`  Status: ${response.status}`);
      console.log(`  Response: ${response.status < 400 ? '✅ Success' : '❌ Error'}`);
      
      if (endpoint.path === '/oauth/google' && response.status === 302) {
        console.log(`  Redirect: ${response.headers.location}`);
      }
      
      if (endpoint.path === '/oauth/status' && response.data) {
        console.log(`  Data: ${JSON.stringify(response.data)}`);
      }
      
    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
  }
}

async function checkFrontendIntegration() {
  console.log('1️⃣ Checking frontend OAuth configuration...');
  
  // Check if frontend files exist and have correct OAuth endpoints
  const frontendFiles = [
    'dashboard/src/components/auth/OAuthButtons.jsx',
    'dashboard/src/pages/Login.jsx',
    'dashboard/src/pages/Signup.jsx',
    'dashboard/src/services/apiClient.js'
  ];
  
  // This would need to be run from the frontend directory
  console.log('Frontend files to check:');
  frontendFiles.forEach(file => {
    console.log(`  ${file}: Check manually`);
  });
  
  console.log('\n2️⃣ Checking OAuth button implementation...');
  console.log('  OAuthButtons.jsx: Should redirect to /oauth/google');
  console.log('  Login.jsx: Should have Google OAuth option');
  console.log('  Signup.jsx: Should have Google OAuth option');
  
  console.log('\n3️⃣ Checking API client configuration...');
  console.log('  apiClient.js: Should have OAuth endpoints configured');
  console.log('  Base URL: Should point to https://api.biz365.ai');
}

async function checkOAuthFlow() {
  console.log('1️⃣ Testing OAuth initiation flow...');
  
  try {
    const oauthResponse = await makeRequest('https://api.biz365.ai/oauth/google');
    
    if (oauthResponse.status === 302 && oauthResponse.headers.location) {
      const redirectUrl = oauthResponse.headers.location;
      console.log('✅ OAuth initiation successful');
      console.log(`  Redirect URL: ${redirectUrl}`);
      
      const url = new URL(redirectUrl);
      const params = {
        client_id: url.searchParams.get('client_id'),
        redirect_uri: url.searchParams.get('redirect_uri'),
        scope: url.searchParams.get('scope'),
        response_type: url.searchParams.get('response_type')
      };
      
      console.log('  OAuth parameters:');
      Object.entries(params).forEach(([key, value]) => {
        console.log(`    ${key}: ${value}`);
      });
      
      // Verify against expected values
      const expected = {
        client_id: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com',
        redirect_uri: 'https://api.biz365.ai/oauth/google/callback',
        scope: 'profile email',
        response_type: 'code'
      };
      
      console.log('\n  Verification:');
      Object.entries(expected).forEach(([key, expectedValue]) => {
        const actualValue = params[key];
        const matches = actualValue === expectedValue;
        console.log(`    ${key}: ${matches ? '✅ MATCH' : '❌ MISMATCH'}`);
      });
      
    } else {
      console.log('❌ OAuth initiation failed');
    }
    
  } catch (error) {
    console.log('❌ OAuth flow check failed:', error.message);
  }
  
  console.log('\n2️⃣ Testing OAuth callback error handling...');
  
  try {
    const callbackResponse = await makeRequest('https://api.biz365.ai/oauth/google/callback?code=test&state=test');
    console.log(`  Callback Status: ${callbackResponse.status}`);
    console.log(`  Callback Redirect: ${callbackResponse.headers.location}`);
    
    if (callbackResponse.headers.location) {
      const errorUrl = new URL(callbackResponse.headers.location);
      console.log('  Error parameters:');
      console.log(`    error: ${errorUrl.searchParams.get('error')}`);
      console.log(`    error_description: ${errorUrl.searchParams.get('error_description')}`);
      console.log(`    message: ${errorUrl.searchParams.get('message')}`);
    }
    
  } catch (error) {
    console.log('❌ OAuth callback check failed:', error.message);
  }
}

async function checkEnvironmentConfiguration() {
  console.log('1️⃣ Checking environment variables...');
  
  const requiredEnvVars = [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'JWT_SECRET',
    'DATABASE_URL',
    'NODE_ENV'
  ];
  
  requiredEnvVars.forEach(envVar => {
    const value = process.env[envVar];
    console.log(`  ${envVar}: ${value ? '✅ Set' : '❌ Missing'}`);
  });
  
  console.log('\n2️⃣ Checking OAuth configuration files...');
  
  // Check if configuration files exist and have correct values
  const configFiles = [
    'backend/coolify.yml',
    'backend/env.production',
    'backend/env.example',
    'backend/src/config/oauth.ts',
    'backend/src/config/env.ts'
  ];
  
  configFiles.forEach(file => {
    console.log(`  ${file}: Check manually for OAuth credentials`);
  });
}

async function checkGoogleConsoleConfiguration() {
  console.log('1️⃣ Verifying Google Console configuration...');
  
  const expectedConfig = {
    client_id: '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com',
    client_secret: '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',
    redirect_uri: 'https://api.biz365.ai/oauth/google/callback',
    javascript_origins: [
      'https://biz365.ai',
      'https://app.biz365.ai',
      'https://admin.biz365.ai',
      'https://get.biz365.ai'
    ]
  };
  
  console.log('Expected Google Console configuration:');
  console.log(`  Client ID: ${expectedConfig.client_id}`);
  console.log(`  Client Secret: ${expectedConfig.client_secret}`);
  console.log(`  Redirect URI: ${expectedConfig.redirect_uri}`);
  console.log('  JavaScript Origins:');
  expectedConfig.javascript_origins.forEach(origin => {
    console.log(`    ${origin}`);
  });
  
  console.log('\n2️⃣ Verifying OAuth scopes...');
  console.log('  Required scopes: profile, email');
  console.log('  These should be configured in Google Console');
}

function makeRequest(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const options = {
      method: method,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    };
    
    const req = https.request(url, options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: jsonData
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: data,
            isRedirect: res.statusCode >= 300 && res.statusCode < 400
          });
        }
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    req.end();
  });
}

// Run the comprehensive check
comprehensiveOAuthCheck().catch(console.error);

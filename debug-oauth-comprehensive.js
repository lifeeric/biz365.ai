const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function debugOAuthComprehensive() {
  console.log('🔍 COMPREHENSIVE OAUTH DEBUG ANALYSIS\n');
  
  try {
    // 1. Check Environment Variables
    console.log('1️⃣ ENVIRONMENT VARIABLES:');
    console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? '✅ Set' : '❌ Missing');
    console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? '✅ Set' : '❌ Missing');
    console.log('JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ Missing');
    console.log('NODE_ENV:', process.env.NODE_ENV || 'development');
    console.log('');

    // 2. Test Database Connection
    console.log('2️⃣ DATABASE CONNECTION:');
    try {
      const client = await pool.connect();
      console.log('✅ Database connected successfully');
      
      // Check users table structure
      const tableInfo = await client.query(`
        SELECT column_name, data_type, is_nullable 
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'users'
        ORDER BY ordinal_position
      `);
      
      console.log('📋 Users table columns:');
      tableInfo.rows.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
      });
      
      client.release();
    } catch (dbError) {
      console.log('❌ Database connection failed:', dbError.message);
    }
    console.log('');

    // 3. Test JWT Generation
    console.log('3️⃣ JWT TOKEN GENERATION:');
    try {
      const testPayload = {
        userId: 'test-user-id',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        orgId: 'default',
        role: 'user'
      };
      
      const secret = process.env.JWT_SECRET || 'fallback-secret-for-development';
      const token = jwt.sign(testPayload, secret, { expiresIn: '7d' });
      console.log('✅ JWT token generated successfully');
      console.log('Token length:', token.length);
      
      // Verify token
      const decoded = jwt.verify(token, secret);
      console.log('✅ JWT token verified successfully');
      console.log('Decoded payload:', decoded);
    } catch (jwtError) {
      console.log('❌ JWT generation/verification failed:', jwtError.message);
    }
    console.log('');

    // 4. Test OAuth Configuration
    console.log('4️⃣ OAUTH CONFIGURATION:');
    try {
      const { oauthConfig } = require('./src/config/oauth');
      console.log('Google OAuth Config:');
      console.log('  - Client ID:', oauthConfig.google.clientID ? '✅ Set' : '❌ Missing');
      console.log('  - Client Secret:', oauthConfig.google.clientSecret ? '✅ Set' : '❌ Missing');
      console.log('  - Callback URL:', oauthConfig.google.callbackURL);
      console.log('  - Scope:', oauthConfig.google.scope);
    } catch (configError) {
      console.log('❌ OAuth config loading failed:', configError.message);
    }
    console.log('');

    // 5. Test Database User Operations
    console.log('5️⃣ DATABASE USER OPERATIONS:');
    try {
      const client = await pool.connect();
      
      // Test user creation
      const testEmail = `test-oauth-${Date.now()}@example.com`;
      const testGoogleId = `google-${Date.now()}`;
      
      console.log('Testing user creation...');
      const createResult = await client.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name, google_id
      `, [
        testEmail,
        'Test',
        'User',
        'Test User',
        testGoogleId
      ]);
      
      const newUser = createResult.rows[0];
      console.log('✅ User created successfully:', newUser);
      
      // Test user lookup
      const lookupResult = await client.query(`
        SELECT id, email, first_name, last_name, google_id
        FROM app.users 
        WHERE email = $1 OR google_id = $2
      `, [testEmail, testGoogleId]);
      
      console.log('✅ User lookup successful:', lookupResult.rows[0]);
      
      // Test onboarding check
      const onboardingResult = await client.query(`
        SELECT onboarding_completed 
        FROM app.users 
        WHERE id = $1
      `, [newUser.id]);
      
      console.log('✅ Onboarding check successful:', onboardingResult.rows[0]);
      
      // Cleanup test user
      await client.query('DELETE FROM app.users WHERE id = $1', [newUser.id]);
      console.log('✅ Test user cleaned up');
      
      client.release();
    } catch (dbOpError) {
      console.log('❌ Database operations failed:', dbOpError.message);
    }
    console.log('');

    // 6. Test OAuth Redirect URLs
    console.log('6️⃣ OAUTH REDIRECT URLS:');
    const { env } = require('./src/config/env');
    console.log('Success Redirect:', env.oauthSuccessRedirect);
    console.log('Error Redirect:', env.oauthErrorRedirect);
    console.log('Onboarding Redirect:', env.oauthOnboardingRedirect);
    console.log('');

    // 7. Check for Common Issues
    console.log('7️⃣ COMMON ISSUES CHECK:');
    
    // Check if Passport is properly configured
    try {
      const passport = require('./src/strategies/passport');
      console.log('✅ Passport module loaded');
    } catch (passportError) {
      console.log('❌ Passport module failed:', passportError.message);
    }
    
    // Check if OAuth routes are registered
    try {
      const oauthRoutes = require('./src/routes/oauth');
      console.log('✅ OAuth routes loaded');
    } catch (routeError) {
      console.log('❌ OAuth routes failed:', routeError.message);
    }
    
    console.log('');

  } catch (error) {
    console.error('❌ Debug analysis failed:', error);
  } finally {
    await pool.end();
  }
}

// Run the debug analysis
debugOAuthComprehensive().catch(console.error);

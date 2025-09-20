const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
});

async function testPassportStrategy() {
  console.log('🔍 COMPREHENSIVE PASSPORT STRATEGY ANALYSIS\n');
  
  try {
    // 1. Test OAuth Configuration Loading
    console.log('1️⃣ OAUTH CONFIGURATION TEST:');
    try {
      const { oauthConfig } = require('./dist/config/oauth');
      console.log('✅ OAuth config loaded successfully');
      console.log('Google OAuth Config:');
      console.log('  - Client ID:', oauthConfig.google.clientID ? '✅ Present' : '❌ Missing');
      console.log('  - Client Secret:', oauthConfig.google.clientSecret ? '✅ Present' : '❌ Missing');
      console.log('  - Callback URL:', oauthConfig.google.callbackURL);
      console.log('  - Scope:', oauthConfig.google.scope);
      
      // Verify credentials match expected values
      const expectedClientId = '374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com';
      const expectedClientSecret = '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';
      const expectedCallbackUrl = 'https://api.biz365.ai/oauth/google/callback';
      
      console.log('\n🔍 CREDENTIAL VERIFICATION:');
      console.log('Client ID matches:', oauthConfig.google.clientID === expectedClientId ? '✅ YES' : '❌ NO');
      console.log('Client Secret matches:', oauthConfig.google.clientSecret === expectedClientSecret ? '✅ YES' : '❌ NO');
      console.log('Callback URL matches:', oauthConfig.google.callbackURL === expectedCallbackUrl ? '✅ YES' : '❌ NO');
      
    } catch (configError) {
      console.log('❌ OAuth config loading failed:', configError.message);
    }
    console.log('');

    // 2. Test Passport Strategy Loading
    console.log('2️⃣ PASSPORT STRATEGY TEST:');
    try {
      const passport = require('./dist/strategies/passport');
      console.log('✅ Passport module loaded successfully');
      
      // Check if Google strategy is registered
      const strategies = passport._strategies;
      console.log('Registered strategies:', Object.keys(strategies));
      
      if (strategies.google) {
        console.log('✅ Google OAuth strategy is registered');
        console.log('Strategy name:', strategies.google.name);
      } else {
        console.log('❌ Google OAuth strategy is NOT registered');
      }
      
    } catch (passportError) {
      console.log('❌ Passport strategy loading failed:', passportError.message);
    }
    console.log('');

    // 3. Test Database User Operations
    console.log('3️⃣ DATABASE USER OPERATIONS TEST:');
    try {
      const client = await pool.connect();
      
      // Test user table structure
      const tableInfo = await client.query(`
        SELECT column_name, data_type, is_nullable 
        FROM information_schema.columns 
        WHERE table_schema = 'app' AND table_name = 'users'
        ORDER BY ordinal_position
      `);
      
      console.log('Users table columns:');
      const requiredColumns = ['id', 'email', 'first_name', 'last_name', 'google_id', 'email_verified_at'];
      const existingColumns = tableInfo.rows.map(col => col.column_name);
      
      requiredColumns.forEach(col => {
        const exists = existingColumns.includes(col);
        console.log(`  - ${col}: ${exists ? '✅ Present' : '❌ Missing'}`);
      });
      
      // Test user creation (simulation)
      console.log('\n🔍 Testing user creation simulation...');
      const testEmail = `test-passport-${Date.now()}@example.com`;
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
          'Test',
          'User',
          'Test User',
          testGoogleId
        ]);
        
        const newUser = createResult.rows[0];
        console.log('✅ User creation successful:', newUser);
        
        // Test user lookup
        const lookupResult = await client.query(`
          SELECT id, email, first_name, last_name, google_id
          FROM app.users 
          WHERE email = $1 OR google_id = $2
        `, [testEmail, testGoogleId]);
        
        console.log('✅ User lookup successful:', lookupResult.rows[0]);
        
        // Cleanup
        await client.query('DELETE FROM app.users WHERE id = $1', [newUser.id]);
        console.log('✅ Test user cleaned up');
        
      } catch (dbOpError) {
        console.log('❌ Database operations failed:', dbOpError.message);
      }
      
      client.release();
    } catch (dbError) {
      console.log('❌ Database connection failed:', dbError.message);
    }
    console.log('');

    // 4. Test JWT Token Generation
    console.log('4️⃣ JWT TOKEN GENERATION TEST:');
    try {
      const { JWTService } = require('./dist/lib/jwt');
      
      const testPayload = {
        userId: 'test-user-id',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        orgId: 'default',
        role: 'user'
      };
      
      const token = JWTService.generateToken(testPayload);
      console.log('✅ JWT token generated successfully');
      console.log('Token length:', token.length);
      
      // Verify token
      const decoded = JWTService.verifyToken(token);
      console.log('✅ JWT token verified successfully');
      console.log('Decoded payload:', decoded);
      
    } catch (jwtError) {
      console.log('❌ JWT operations failed:', jwtError.message);
    }
    console.log('');

    // 5. Test OAuth Route Registration
    console.log('5️⃣ OAUTH ROUTE REGISTRATION TEST:');
    try {
      const oauthRoutes = require('./dist/routes/oauth');
      console.log('✅ OAuth routes loaded successfully');
      
      // Check if routes are properly exported
      console.log('OAuth routes exported:', typeof oauthRoutes === 'function' ? '✅ YES' : '❌ NO');
      
    } catch (routeError) {
      console.log('❌ OAuth routes loading failed:', routeError.message);
    }
    console.log('');

    // 6. Test Environment Variables
    console.log('6️⃣ ENVIRONMENT VARIABLES TEST:');
    console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? '✅ Set' : '❌ Missing');
    console.log('GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? '✅ Set' : '❌ Missing');
    console.log('JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ Missing');
    console.log('NODE_ENV:', process.env.NODE_ENV || 'development');
    console.log('');

  } catch (error) {
    console.error('❌ Passport strategy test failed:', error);
  } finally {
    await pool.end();
  }
}

// Run the test
testPassportStrategy().catch(console.error);

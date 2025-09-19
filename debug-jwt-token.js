const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const pool = new Pool({
  connectionString: 'postgres://postgres:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});

async function debugJWTToken() {
  try {
    console.log('🔍 Debugging JWT token issue...');
    
    // Check what JWT secret is being used
    console.log('🔑 JWT Secret (first 10 chars):', process.env.JWT_SECRET ? process.env.JWT_SECRET.substring(0, 10) + '...' : 'NOT SET');
    
    // Get all user IDs from database
    const users = await pool.query(`
      SELECT id, email, first_name, last_name, organization_id
      FROM app.users
      ORDER BY created_at DESC
    `);
    
    console.log('\n📊 All users in database:');
    users.rows.forEach((user, index) => {
      console.log(`  ${index + 1}. ID: ${user.id}`);
      console.log(`     Email: ${user.email}`);
      console.log(`     Name: ${user.first_name} ${user.last_name}`);
      console.log(`     Org ID: ${user.organization_id || 'NULL'}`);
      console.log('');
    });
    
    // Check if there are any JWT tokens in the database (if stored)
    console.log('🔍 Checking for stored tokens...');
    const sessions = await pool.query(`
      SELECT user_id, token, created_at, expires_at
      FROM app.sessions
      ORDER BY created_at DESC
      LIMIT 5
    `);
    
    if (sessions.rows.length > 0) {
      console.log('📊 Found sessions:');
      sessions.rows.forEach(session => {
        console.log(`  - User ID: ${session.user_id} | Created: ${session.created_at}`);
      });
    } else {
      console.log('❌ No sessions found in database');
    }
    
    // Check if there are any users with the specific ID that might be in the token
    console.log('\n🔍 Checking for common user ID patterns...');
    
    // Check if any user has an ID that starts with common patterns
    const commonPatterns = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    
    for (const pattern of commonPatterns) {
      const patternUsers = await pool.query(`
        SELECT id, email FROM app.users 
        WHERE id::text LIKE $1
      `, [`${pattern}%`]);
      
      if (patternUsers.rows.length > 0) {
        console.log(`  Pattern ${pattern}: Found ${patternUsers.rows.length} users`);
        patternUsers.rows.forEach(user => {
          console.log(`    - ${user.id} | ${user.email}`);
        });
      }
    }
    
    // Check if there are any users with integer-like IDs
    console.log('\n🔍 Checking for integer-like user IDs...');
    const intUsers = await pool.query(`
      SELECT id, email FROM app.users 
      WHERE id::text ~ '^[0-9]+$'
    `);
    
    if (intUsers.rows.length > 0) {
      console.log('Found users with integer-like IDs:');
      intUsers.rows.forEach(user => {
        console.log(`  - ${user.id} | ${user.email}`);
      });
    } else {
      console.log('❌ No users with integer-like IDs found');
    }
    
    // Check the JWT payload structure
    console.log('\n🔍 JWT Payload structure:');
    console.log('Expected JWT payload should have:');
    console.log('  - userId: UUID string');
    console.log('  - email: string');
    console.log('  - iat: timestamp');
    console.log('  - exp: timestamp');
    
    // Check if there are any users that might be the "current" user
    console.log('\n🔍 Checking for potential current user...');
    const currentUser = await pool.query(`
      SELECT id, email, first_name, last_name, organization_id
      FROM app.users
      WHERE email = 'user@biz365.ai'
      LIMIT 1
    `);
    
    if (currentUser.rows.length > 0) {
      console.log('✅ Found user@biz365.ai:');
      console.log(`  - ID: ${currentUser.rows[0].id}`);
      console.log(`  - Name: ${currentUser.rows[0].first_name} ${currentUser.rows[0].last_name}`);
      console.log(`  - Org ID: ${currentUser.rows[0].organization_id || 'NULL'}`);
    } else {
      console.log('❌ user@biz365.ai not found');
    }
    
  } catch (error) {
    console.error('❌ Error debugging JWT:', error.message);
  } finally {
    await pool.end();
  }
}

debugJWTToken();

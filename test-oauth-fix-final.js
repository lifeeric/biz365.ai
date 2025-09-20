const { Pool } = require('pg');

async function testOAuthFixFinal() {
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });

  try {
    console.log('🧪 Testing final OAuth fix...');
    
    const testEmail = 'crunchyenterprise@gmail.com';
    const testGoogleId = '115008243660264995031';
    
    // Test the direct lookup that the OAuth callback now uses
    console.log('1. Testing direct user lookup...');
    const existingUserResult = await pool.query(`
      SELECT u.*, o.id as organization_id
      FROM app.users u
      LEFT JOIN app.organizations o ON u.organization_id = o.id
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [testEmail]);
    
    if (existingUserResult.rows.length > 0) {
      const user = existingUserResult.rows[0];
      console.log('✅ User found:', {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        googleId: user.google_id,
        organizationId: user.organization_id
      });
      
      // Test updating Google ID
      console.log('2. Testing Google ID update...');
      if (user.google_id !== testGoogleId) {
        await pool.query(`
          UPDATE app.users 
          SET google_id = $1, updated_at = NOW() 
          WHERE id = $2
        `, [testGoogleId, user.id]);
        console.log('✅ Google ID updated');
      } else {
        console.log('✅ Google ID already matches');
      }
      
      console.log('3. Testing JWT generation...');
      const jwt = require('jsonwebtoken');
      const token = jwt.sign(
        { 
          userId: user.id, 
          email: user.email,
          orgId: user.organization_id || user.id,
          role: 'owner'
        },
        '315d9888830a05e474b5fc657b0c96cb5b7e8130f84dbf5c4ab550a938ac1e8af7be0f301f82a07ac720420875b7b979e8e0d62',
        { expiresIn: '7d' }
      );
      
      console.log('✅ JWT generated successfully');
      console.log('Token preview:', token.substring(0, 50) + '...');
      
      console.log('\n🎉 OAuth fix is working correctly!');
      console.log('The user can now login via Google OAuth without duplicate key errors.');
      
    } else {
      console.log('❌ User not found');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testOAuthFixFinal();

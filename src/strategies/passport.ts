import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as AppleStrategy } from 'passport-apple';
import { oauthConfig } from '../config/oauth';
import { runtimeEnv } from '../config/runtimeEnv';
import Database from '../lib/database';
import { JWTService } from '../lib/jwt';

const db = Database;

// Google OAuth Strategy
if (oauthConfig.google.clientID && oauthConfig.google.clientSecret) {
  console.log('✅ Google OAuth Strategy - Configuration loaded:', {
    clientID: oauthConfig.google.clientID,
    clientSecret: oauthConfig.google.clientSecret ? '***hidden***' : 'missing',
    callbackURL: oauthConfig.google.callbackURL,
    scope: oauthConfig.google.scope
  });
  
  passport.use(new GoogleStrategy({
    clientID: oauthConfig.google.clientID,
    clientSecret: oauthConfig.google.clientSecret,
    callbackURL: oauthConfig.google.callbackURL,
    scope: oauthConfig.google.scope,
    passReqToCallback: true
  }, async (req, accessToken, refreshToken, profile, done) => {
    try {
      console.log('🔍 Google OAuth Strategy - Callback received');
      console.log('Request query params:', req.query);
      console.log('Access token received:', accessToken ? 'YES' : 'NO');
      console.log('Refresh token received:', refreshToken ? 'YES' : 'NO');
      console.log('Profile received:', {
        id: profile?.id,
        emails: profile?.emails,
        name: profile?.name,
        displayName: profile?.displayName
      });
      
      // Validate profile data
      if (!profile || !profile.id) {
        console.error('❌ Google OAuth: Invalid profile - no ID');
        return done(new Error('Invalid Google profile - no ID'), false);
      }
      
      const email = profile.emails?.[0]?.value;
      if (!email) {
        console.error('❌ Google OAuth: No email in profile');
        return done(new Error('No email provided by Google'), false);
      }
      
      console.log('✅ Google OAuth: Valid profile data received');
      
      // Check if user exists by email
      console.log('🔍 Checking existing user for email:', email);
      const existingUser = await db.query(`
        SELECT id, email, first_name, last_name, google_id
        FROM app.users 
        WHERE email = $1 OR google_id = $2
      `, [email, profile.id]);

      if (existingUser.rows.length > 0) {
        const user = existingUser.rows[0];
        console.log('✅ Found existing user:', user);
        
        // Update Google ID if not set
        if (!user.google_id) {
          console.log('🔍 Updating Google ID for existing user');
          await db.query(`
            UPDATE app.users 
            SET google_id = $1, updated_at = NOW()
            WHERE id = $2
          `, [profile.id, user.id]);
        }
        
        const userData = {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          provider: 'google',
          providerId: profile.id
        };
        
        console.log('✅ Returning existing user data:', userData);
        return done(null, userData);
      }

      // Create new user
      console.log('🔍 Creating new user for email:', email);
      const newUser = await db.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name
      `, [
        email,
        profile.name?.givenName || '',
        profile.name?.familyName || '',
        profile.displayName || `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim(),
        profile.id
      ]);

      const user = newUser.rows[0];
      console.log('✅ Created new user:', user);
      
      const userData = {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        provider: 'google',
        providerId: profile.id
      };
      
      console.log('✅ Returning new user data:', userData);
      return done(null, userData);

    } catch (error: unknown) {
      console.error('❌ Google OAuth Strategy Error:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        name: error instanceof Error ? error.name : 'Unknown'
      });
      return done(error, false);
    }
  }));
} else {
  console.error('❌ Google OAuth Strategy - Configuration missing:', {
    clientID: oauthConfig.google.clientID ? 'present' : 'missing',
    clientSecret: oauthConfig.google.clientSecret ? 'present' : 'missing'
  });
}

// Google Business Profile OAuth Configuration Debug
console.log('🔍 Google Business Profile OAuth - Configuration loaded:', {
  clientID: runtimeEnv.googleBusinessClientId ? 'present' : 'missing',
  clientSecret: runtimeEnv.googleBusinessClientSecret ? 'present' : 'missing',
  redirectURI: runtimeEnv.googleBusinessRedirectUri ? 'present' : 'missing',
  scopes: runtimeEnv.googleBusinessScopes ? 'present' : 'missing',
  clientID_value: runtimeEnv.googleBusinessClientId || 'undefined',
  redirectURI_value: runtimeEnv.googleBusinessRedirectUri || 'undefined',
  scopes_value: runtimeEnv.googleBusinessScopes || 'undefined'
});

// Apple OAuth Strategy
if (oauthConfig.apple.clientID && oauthConfig.apple.teamID && oauthConfig.apple.keyID && oauthConfig.apple.privateKey) {
  passport.use(new AppleStrategy({
    clientID: oauthConfig.apple.clientID,
    teamID: oauthConfig.apple.teamID,
    keyID: oauthConfig.apple.keyID,
    privateKeyString: oauthConfig.apple.privateKey,
    callbackURL: oauthConfig.apple.callbackURL,
    scope: oauthConfig.apple.scope
  }, async (accessToken: string, refreshToken: string, idToken: string, profile: any, done: any) => {
    try {
      console.log('Apple OAuth profile:', profile);
      console.log('Apple OAuth idToken:', idToken);
      
      // Parse Apple ID token to get user info
      const userInfo = idToken ? JSON.parse(Buffer.from(idToken.split('.')[1], 'base64').toString()) : {};
      const email = userInfo.email || profile.email;
      const name = userInfo.name || profile.name;
      
      if (!email) {
        return done(new Error('No email provided by Apple'), null);
      }

      // Check if user exists by email
      const existingUser = await db.query(`
        SELECT id, email, first_name, last_name, apple_id
        FROM app.users 
        WHERE email = $1 OR apple_id = $2
      `, [email, userInfo.sub]);

      if (existingUser.rows.length > 0) {
        const user = existingUser.rows[0];
        
        // Update Apple ID if not set
        if (!user.apple_id) {
          await db.query(`
            UPDATE app.users 
            SET apple_id = $1, updated_at = NOW()
            WHERE id = $2
          `, [userInfo.sub, user.id]);
        }
        
        return done(null, {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          provider: 'apple',
          providerId: userInfo.sub
        });
      }

      // Create new user
      const newUser = await db.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, apple_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name
      `, [
        email,
        name?.firstName || '',
        name?.lastName || '',
        name ? `${name.firstName || ''} ${name.lastName || ''}`.trim() : '',
        userInfo.sub
      ]);

      const user = newUser.rows[0];
      return done(null, {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        provider: 'apple',
        providerId: userInfo.sub
      });

    } catch (error) {
      console.error('Apple OAuth error:', error);
      return done(error, false);
    }
  }));
}

// Serialize user for session
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await db.query(`
      SELECT id, email, first_name, last_name, name, email_verified_at
      FROM app.users 
      WHERE id = $1
    `, [id]);

    if (user.rows.length === 0) {
      return done(null, false);
    }

    const userData = user.rows[0];
    done(null, {
      id: userData.id,
      email: userData.email,
      firstName: userData.first_name,
      lastName: userData.last_name,
      name: userData.name,
      emailVerified: !!userData.email_verified_at
    });
  } catch (error) {
    done(error, null);
  }
});

export default passport;

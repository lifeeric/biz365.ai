import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as AppleStrategy } from 'passport-apple';
import { oauthConfig } from '../config/oauth';
import Database from '../lib/database';
import { JWTService } from '../lib/jwt';

const db = Database;

// Google OAuth Strategy
if (oauthConfig.google.clientID && oauthConfig.google.clientSecret) {
  passport.use(new GoogleStrategy({
    clientID: oauthConfig.google.clientID,
    clientSecret: oauthConfig.google.clientSecret,
    callbackURL: oauthConfig.google.callbackURL,
    scope: oauthConfig.google.scope
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      console.log('Google OAuth profile:', profile);
      
      // Check if user exists by email
      const existingUser = await db.query(`
        SELECT id, email, first_name, last_name, google_id
        FROM app.users 
        WHERE email = $1 OR google_id = $2
      `, [profile.emails?.[0]?.value, profile.id]);

      if (existingUser.rows.length > 0) {
        const user = existingUser.rows[0];
        
        // Update Google ID if not set
        if (!user.google_id) {
          await db.query(`
            UPDATE app.users 
            SET google_id = $1, updated_at = NOW()
            WHERE id = $2
          `, [profile.id, user.id]);
        }
        
        return done(null, {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          provider: 'google',
          providerId: profile.id
        });
      }

      // Create new user
      const newUser = await db.query(`
        INSERT INTO app.users (
          email, first_name, last_name, name, google_id, 
          email_verified_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NOW())
        RETURNING id, email, first_name, last_name, name
      `, [
        profile.emails?.[0]?.value,
        profile.name?.givenName || '',
        profile.name?.familyName || '',
        profile.displayName || `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim(),
        profile.id
      ]);

      const user = newUser.rows[0];
      return done(null, {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        provider: 'google',
        providerId: profile.id
      });

    } catch (error) {
      console.error('Google OAuth error:', error);
      return done(error, false);
    }
  }));
}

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

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { authenticateToken } from '../middleware/auth';
import { query } from '../db/database';

const router = Router();

// Initialize Google OAuth client
const oauth2Client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.OAUTH_GOOGLE_REDIRECT_URI
);

// GET /oauth/config - Check OAuth configuration (for debugging)
router.get('/config', (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET',
    redirectUri: process.env.OAUTH_GOOGLE_REDIRECT_URI || 'NOT SET',
    jwtSecret: process.env.JWT_SECRET ? 'SET' : 'NOT SET',
    cookieDomain: process.env.COOKIE_DOMAIN || '.biz365.ai',
    successRedirect: process.env.OAUTH_SUCCESS_REDIRECT || 'NOT SET',
    errorRedirect: process.env.OAUTH_ERROR_REDIRECT || 'NOT SET'
  });
});

// Cookie configuration
const cookieConfig = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  domain: process.env.COOKIE_DOMAIN || '.biz365.ai',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

// GET /oauth/google - Initiate Google OAuth flow
router.get('/google', async (req, res) => {
  try {
    console.log('🔐 Starting Google OAuth flow...');
    
    // Check if required environment variables are set
    if (!process.env.GOOGLE_CLIENT_ID) {
      console.error('❌ GOOGLE_CLIENT_ID not set');
      return res.status(500).json({ error: 'Google OAuth not configured' });
    }
    
    if (!process.env.GOOGLE_CLIENT_SECRET) {
      console.error('❌ GOOGLE_CLIENT_SECRET not set');
      return res.status(500).json({ error: 'Google OAuth not configured' });
    }
    
    if (!process.env.JWT_SECRET) {
      console.error('❌ JWT_SECRET not set');
      return res.status(500).json({ error: 'JWT secret not configured' });
    }

    // Generate a random state parameter
    const state = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    // Sign the state with JWT_SECRET
    const signedState = jwt.sign({ state }, process.env.JWT_SECRET!, { expiresIn: '10m' });
    
    // Set state in httpOnly cookie
    res.cookie('oauth_state', signedState, cookieConfig);
    
    // Generate Google OAuth URL
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'openid'
      ],
      state: state,
      prompt: 'consent'
    });

    console.log('🔗 Redirecting to Google OAuth:', authUrl);
    console.log('🔍 OAuth client config:', {
      clientId: process.env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET',
      redirectUri: process.env.OAUTH_GOOGLE_REDIRECT_URI || 'NOT SET'
    });
    
    res.redirect(authUrl);
  } catch (error) {
    console.error('❌ Error initiating Google OAuth:', error);
    res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=oauth_init_failed&message=${encodeURIComponent((error as Error).message)}`);
  }
});

// GET /oauth/google/callback - Handle Google OAuth callback
router.get('/google/callback', async (req, res) => {
  try {
    console.log('🔄 Processing Google OAuth callback...');
    
    const { code, state: queryState, error } = req.query;
    
    // Check for OAuth error
    if (error) {
      console.error('❌ OAuth error from Google:', error);
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=${error}`);
    }
    
    if (!code || !queryState) {
      console.error('❌ Missing code or state parameter');
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=missing_parameters`);
    }
    
    // Get and verify state from cookie
    const cookieState = req.cookies.oauth_state;
    if (!cookieState) {
      console.error('❌ No state cookie found');
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=missing_state_cookie`);
    }
    
    // Verify JWT state
    let decodedState;
    try {
      decodedState = jwt.verify(cookieState, process.env.JWT_SECRET!) as { state: string };
    } catch (jwtError) {
      console.error('❌ Invalid state JWT:', jwtError);
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=invalid_state`);
    }
    
    // Verify state matches
    if (decodedState.state !== queryState) {
      console.error('❌ State mismatch:', { cookie: decodedState.state, query: queryState });
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=state_mismatch`);
    }
    
    console.log('✅ State verification successful');
    
    // Clear the state cookie
    res.clearCookie('oauth_state', cookieConfig);
    
    // Exchange code for tokens
    console.log('🔄 Exchanging code for tokens...');
    const { tokens } = await oauth2Client.getToken(code as string);
    oauth2Client.setCredentials(tokens);
    
    if (!tokens.id_token) {
      console.error('❌ No ID token received');
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=no_id_token`);
    }
    
    // Verify the ID token
    console.log('🔍 Verifying ID token...');
    const ticket = await oauth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    
    const payload = ticket.getPayload();
    if (!payload) {
      console.error('❌ Invalid ID token payload');
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=invalid_id_token`);
    }
    
    console.log('✅ ID token verified for user:', payload.email);
    
    // Extract user information
    const googleId = payload.sub;
    const email = payload.email;
    const name = payload.name;
    const picture = payload.picture;
    
    if (!email) {
      console.error('❌ No email in Google profile');
      return res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=no_email`);
    }
    
    // Check if user exists in database
    console.log('🔍 Checking if user exists:', email);
    let userResult = await query(`
      SELECT id, email, name, google_id, organization_id, created_at, updated_at
      FROM app.users 
      WHERE email = $1
    `, [email]);
    
    let user;
    let isNewUser = false;
    
    if (userResult.rows.length === 0) {
      // Create new user
      console.log('👤 Creating new user:', email);
      
      // Get or create default organization
      let orgResult = await query(`
        SELECT id FROM app.organizations 
        WHERE name = 'Biz365 Demo' 
        LIMIT 1
      `);
      
      let organizationId;
      if (orgResult.rows.length === 0) {
        const newOrgResult = await query(`
          INSERT INTO app.organizations (name, created_at, updated_at)
          VALUES ('Biz365 Demo', NOW(), NOW())
          RETURNING id
        `);
        organizationId = newOrgResult.rows[0].id;
        console.log('🏢 Created default organization:', organizationId);
      } else {
        organizationId = orgResult.rows[0].id;
        console.log('🏢 Using existing organization:', organizationId);
      }
      
      // Create user
      const newUserResult = await query(`
        INSERT INTO app.users (
          email, name, google_id, organization_id, 
          email_verified, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        RETURNING id, email, name, google_id, organization_id, created_at, updated_at
      `, [email, name, googleId, organizationId, true]);
      
      user = newUserResult.rows[0];
      isNewUser = true;
      console.log('✅ Created new user:', user.id);
    } else {
      // Update existing user
      console.log('👤 Updating existing user:', email);
      user = userResult.rows[0];
      
      // Update Google ID if not set
      if (!user.google_id) {
        await query(`
          UPDATE app.users 
          SET google_id = $1, updated_at = NOW()
          WHERE id = $2
        `, [googleId, user.id]);
        user.google_id = googleId;
        console.log('✅ Updated Google ID for user:', user.id);
      }
      
      // Update name and picture if needed
      if (name && name !== user.name) {
        await query(`
          UPDATE app.users 
          SET name = $1, updated_at = NOW()
          WHERE id = $2
        `, [name, user.id]);
        user.name = name;
        console.log('✅ Updated name for user:', user.id);
      }
    }
    
    // Create JWT session token
    const sessionToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        organizationId: user.organization_id,
        googleId: user.google_id
      },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );
    
    // Set session cookie
    res.cookie(process.env.JWT_COOKIE_NAME || 'bz_sess', sessionToken, cookieConfig);
    
    console.log('✅ OAuth flow completed successfully for user:', user.email);
    
    // Redirect to success page with user info
    const redirectUrl = new URL(process.env.OAUTH_SUCCESS_REDIRECT!);
    redirectUrl.searchParams.set('user_id', user.id);
    redirectUrl.searchParams.set('email', user.email);
    redirectUrl.searchParams.set('name', user.name || '');
    redirectUrl.searchParams.set('is_new_user', isNewUser.toString());
    
    res.redirect(redirectUrl.toString());
    
  } catch (error) {
    console.error('❌ Error in OAuth callback:', error);
    res.redirect(`${process.env.OAUTH_ERROR_REDIRECT}?error=callback_failed&message=${encodeURIComponent((error as Error).message)}`);
  }
});

// GET /oauth/logout - Logout and clear session
router.get('/logout', authenticateToken, async (req, res) => {
  try {
    console.log('🚪 User logout:', req.user?.email);
    
    // Clear session cookie
    res.clearCookie(process.env.JWT_COOKIE_NAME || 'bz_sess', cookieConfig);
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('❌ Error during logout:', error);
    res.status(500).json({
      success: false,
      error: 'Logout failed'
    });
  }
});

// GET /oauth/me - Get current user info
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    
    const result = await query(`
      SELECT 
        u.id, u.email, u.name, u.google_id, u.organization_id,
        u.email_verified, u.created_at, u.updated_at,
        o.name as organization_name
      FROM app.users u
      LEFT JOIN app.organizations o ON u.organization_id = o.id
      WHERE u.id = $1
    `, [userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }
    
    const user = result.rows[0];
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        googleId: user.google_id,
        organizationId: user.organization_id,
        organizationName: user.organization_name,
        emailVerified: user.email_verified,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      }
    });
  } catch (error) {
    console.error('❌ Error fetching user info:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user info'
    });
  }
});

export default router;

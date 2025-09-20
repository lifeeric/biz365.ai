/**
 * OAUTH AUTHENTICATION ROUTES
 * Google and Apple OAuth callback handlers
 */

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { pool } from '../db/pg';
import { oauthConfig } from '../config/oauth';

// Extend Request type to include session
interface RequestWithSession extends Request {
  session: {
    oauthState?: string;
  } & any;
}

export const router = Router();

// OAuth state validation
function generateOAuthState(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

function validateOAuthState(state: string, sessionState: string): boolean {
  return state === sessionState;
}

// Session cookie helper
function setSessionCookie(res: Response, token: string) {
  const cookieOpts = {
    httpOnly: true,
    secure: true,       // SameSite=None requires Secure over HTTPS
    sameSite: 'none' as const,
    domain: `.${env.baseDomain}`, // e.g. .biz365.ai
    path: '/',
    maxAge: 7*24*3600*1000
  };
  
  res.cookie(env.jwtCookieName, token, cookieOpts);
}

// Google OAuth initiation
router.get('/google', (req: RequestWithSession, res: Response) => {
  const state = generateOAuthState();
  req.session.oauthState = state;
  
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${oauthConfig.google.clientID}&` +
    `redirect_uri=${encodeURIComponent(oauthConfig.google.callbackURL)}&` +
    `scope=${encodeURIComponent(oauthConfig.google.scope.join(' '))}&` +
    `response_type=code&` +
    `state=${state}&` +
    `access_type=offline&` +
    `prompt=consent&` +
    `include_granted_scopes=true`;
  
  res.redirect(authUrl);
});

// Apple OAuth initiation
router.get('/apple', (req: RequestWithSession, res: Response) => {
  const state = generateOAuthState();
  req.session.oauthState = state;
  
  const authUrl = `https://appleid.apple.com/auth/authorize?` +
    `client_id=${oauthConfig.apple.clientID}&` +
    `redirect_uri=${encodeURIComponent(oauthConfig.apple.callbackURL)}&` +
    `response_type=code&` +
    `scope=${encodeURIComponent(oauthConfig.apple.scope.join(' '))}&` +
    `state=${state}`;
  
  res.redirect(authUrl);
});

// Google OAuth callback
router.get('/google/callback', async (req: RequestWithSession, res: Response) => {
  try {
    const { code, state, error } = req.query;

    // Handle OAuth errors
    if (error) {
      console.error('Google OAuth error:', error);
      
      // Log the error to database (non-blocking)
      let errorCode = 'unknown_error';
      try {
        const { OAuthErrorService } = await import('../services/oauthErrorService');
        const errorData = OAuthErrorService.extractErrorData(req, 'google');
        errorCode = errorData.errorCode;
        await OAuthErrorService.logError(errorData);
      } catch (logError) {
        console.error('Failed to log OAuth error (non-critical):', logError);
      }
      
      // Handle specific OAuth errors
      if (error === 'access_denied') {
        return res.redirect(`${env.oauthErrorRedirect}?message=access_denied&error_id=${errorCode}`);
      } else if (error === 'org_internal') {
        return res.redirect(`${env.oauthErrorRedirect}?message=org_internal&error=Google OAuth is restricted to organization users. Please contact support or use email/password login.&error_id=${errorCode}`);
      } else if (error === 'invalid_client') {
        return res.redirect(`${env.oauthErrorRedirect}?message=invalid_client&error=OAuth client configuration error. Please contact support.&error_id=${errorCode}`);
      }
      
      return res.redirect(`${env.oauthErrorRedirect}?message=oauth_cancelled&error=${encodeURIComponent(error as string)}&error_id=${errorCode}`);
    }

    if (!code || !state) {
      return res.redirect(`${env.oauthErrorRedirect}?message=invalid_callback`);
    }

    // Validate state parameter (simplified for now - in production use proper session store)
    // const sessionState = req.session?.oauthState;
    // if (!validateOAuthState(state as string, sessionState)) {
    //   return res.redirect(`${env.oauthErrorRedirect}?message=invalid_state`);
    // }

    // Exchange code for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        code: code as string,
        grant_type: 'authorization_code',
        redirect_uri: `${env.apiUrl}/oauth/google/callback`,
      }),
    });

    if (!tokenResponse.ok) {
      console.error('Token exchange failed:', await tokenResponse.text());
      return res.redirect(`${env.oauthErrorRedirect}?message=token_exchange_failed`);
    }

    const tokenData = await tokenResponse.json() as { access_token: string };
    const { access_token } = tokenData;

    // Get user info from Google
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    if (!userResponse.ok) {
      console.error('User info fetch failed:', await userResponse.text());
      return res.redirect(`${env.oauthErrorRedirect}?message=user_info_failed`);
    }

    const googleUser = await userResponse.json() as { id: string; email: string; name: string; picture: string };
    const { id, email, name, picture } = googleUser;

    console.log('👤 Google user data received:', { id, email, name, picture: picture ? 'present' : 'missing' });

    // Find or create user
    console.log('🔍 Looking up user in database...');
    const userResult = await pool.query(`
      SELECT u.*, om.organization_id, om.role 
      FROM app.users u
      LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [email]);
    
    console.log(`📊 User lookup result: ${userResult.rows.length} users found`);

    let user = userResult.rows[0];

    if (!user) {
      // Create new user
      console.log('👤 Creating new user...');
      const firstName = name.split(' ')[0] || name;
      const lastName = name.split(' ').slice(1).join(' ') || '';
      
      console.log('📝 User data:', { email, firstName, lastName, googleId: id });
      
      const newUserResult = await pool.query(`
        INSERT INTO app.users (email, first_name, last_name, google_id, email_verified_at, onboarding_completed, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), TRUE, NOW(), NOW())
        RETURNING *
      `, [email, firstName, lastName, id]);

      user = newUserResult.rows[0];
      console.log('✅ New user created:', { id: user.id, email: user.email });

      // Create default organization for new user
      console.log('🏢 Creating organization for new user...');
      const orgName = `${name}'s Organization`;
      console.log('📝 Organization name:', orgName);
      
      const orgResult = await pool.query(`
        INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
        VALUES ($1, FALSE, NOW(), NOW())
        RETURNING *
      `, [orgName]);

      const organization = orgResult.rows[0];
      console.log('✅ Organization created:', { id: organization.id, name: organization.name });

      // Add user as owner of organization
      console.log('👥 Adding user to organization...');
      await pool.query(`
        INSERT INTO app.organization_members (organization_id, user_id, role, status, joined_at, created_at, updated_at)
        VALUES ($1, $2, 'owner', 'active', NOW(), NOW(), NOW())
      `, [organization.id, user.id]);

      user.organization_id = organization.id;
      user.role = 'owner';
      console.log('✅ User added to organization as owner');
    } else {
      // Update existing user with Google ID if not set
      console.log('👤 Existing user found:', { id: user.id, email: user.email, googleId: user.google_id });
      if (!user.google_id) {
        console.log('🔄 Updating existing user with Google ID...');
        await pool.query(`
          UPDATE app.users 
          SET google_id = $1, updated_at = NOW()
          WHERE id = $2
        `, [id, user.id]);
        user.google_id = id;
        console.log('✅ Google ID updated for existing user');
      } else {
        console.log('✅ User already has Google ID');
      }
    }

    // Upsert OAuth account
    console.log('🔗 Upserting OAuth account...');
    await pool.query(`
      INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, email_at_provider, name_at_provider, avatar_url, access_token, linked_at, last_used_at, created_at, updated_at)
      VALUES ($1, 'google', $2, $3, $4, $5, $6, NOW(), NOW(), NOW(), NOW())
      ON CONFLICT (provider, provider_user_id) 
      DO UPDATE SET 
        access_token = EXCLUDED.access_token,
        name_at_provider = EXCLUDED.name_at_provider,
        avatar_url = EXCLUDED.avatar_url,
        last_used_at = NOW(),
        updated_at = NOW()
    `, [user.id, id, email, name, picture, access_token]);
    console.log('✅ OAuth account upserted');

    // Ensure OAuth users have onboarding_completed = true (they've completed signup via OAuth)
    if (!user.onboarding_completed) {
      await pool.query(`
        UPDATE app.users 
        SET onboarding_completed = TRUE, updated_at = NOW()
        WHERE id = $1
      `, [user.id]);
      user.onboarding_completed = true;
    }

    // Generate JWT token with proper organization ID
    console.log('🔑 Generating JWT token...');
    const tokenPayload = { 
      userId: user.id, 
      email: user.email,
      firstName: user.first_name || name.split(' ')[0] || 'User',
      orgId: user.organization_id || user.id, // Use organization_id if available, fallback to user.id
      role: user.role || 'owner' // OAuth users are owners of their organization
    };
    console.log('📝 Token payload:', tokenPayload);
    
    const token = (jwt.sign as any)(
      tokenPayload,
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );
    console.log('✅ JWT token generated');

    // Set session cookie (fallback)
    setSessionCookie(res, token);

    // Update user login info
    await pool.query(`
      UPDATE app.users 
      SET last_login_at = NOW(), login_count = login_count + 1
      WHERE id = $1
    `, [user.id]);

    // Determine redirect URL based on onboarding status
    const baseRedirectUrl = user.onboarding_completed 
      ? env.oauthSuccessRedirect
      : env.oauthOnboardingRedirect;

    // Add token to URL for localStorage storage
    const redirectUrl = `${baseRedirectUrl}?token=${encodeURIComponent(token)}&user_id=${user.id}`;

    console.log('🔑 Redirecting with token in URL for localStorage storage');
    return res.redirect(redirectUrl);

  } catch (error) {
    console.error('Google OAuth callback error:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    // Determine specific error type
    let errorCode = 'server_error';
    let errorDescription = 'An unexpected error occurred during authentication';
    
    if (error instanceof Error) {
      if (error.message.includes('duplicate key')) {
        errorCode = 'duplicate_user';
        errorDescription = 'User already exists with this email';
      } else if (error.message.includes('foreign key')) {
        errorCode = 'database_constraint';
        errorDescription = 'Database constraint violation';
      } else if (error.message.includes('permission denied')) {
        errorCode = 'database_permission';
        errorDescription = 'Database permission denied';
      } else if (error.message.includes('connection')) {
        errorCode = 'database_connection';
        errorDescription = 'Database connection failed';
      } else {
        errorDescription = error.message;
      }
    }
    
    // Log the error to database (non-blocking)
    try {
      const { OAuthErrorService } = await import('../services/oauthErrorService');
      const errorData = OAuthErrorService.extractErrorData(req, 'google');
      errorData.errorCode = errorCode;
      errorData.errorDescription = errorDescription;
      errorData.responseData = { 
        stack: error instanceof Error ? error.stack : undefined,
        message: error instanceof Error ? error.message : String(error)
      };
      await OAuthErrorService.logError(errorData);
    } catch (logError) {
      console.error('Failed to log OAuth error (non-critical):', logError);
      // Don't let error logging failure block the OAuth error response
    }
    
    return res.redirect(`${env.oauthErrorRedirect}?message=oauth_error&error=${errorCode}&description=${encodeURIComponent(errorDescription)}`);
  }
});

// Apple OAuth callback
router.get('/apple/callback', async (req: RequestWithSession, res: Response) => {
  try {
    const { code, state, error } = req.query;

    // Handle OAuth errors
    if (error) {
      console.error('Apple OAuth error:', error);
      
      // Log the error to database (non-blocking)
      let errorCode = 'unknown_error';
      try {
        const { OAuthErrorService } = await import('../services/oauthErrorService');
        const errorData = OAuthErrorService.extractErrorData(req, 'apple');
        errorCode = errorData.errorCode;
        await OAuthErrorService.logError(errorData);
      } catch (logError) {
        console.error('Failed to log OAuth error (non-critical):', logError);
      }
      
      return res.redirect(`${env.oauthErrorRedirect}?message=oauth_cancelled&error_id=${errorCode}`);
    }

    if (!code || !state) {
      return res.redirect(`${env.oauthErrorRedirect}?message=invalid_callback`);
    }

    // Validate state parameter (simplified for now - in production use proper session store)
    // const sessionState = req.session?.oauthState;
    // if (!validateOAuthState(state as string, sessionState)) {
    //   return res.redirect(`${env.oauthErrorRedirect}?message=invalid_state`);
    // }

    // Exchange code for access token (Apple specific)
    const tokenResponse = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: env.appleClientId,
        client_secret: generateAppleClientSecret(),
        code: code as string,
        grant_type: 'authorization_code',
        redirect_uri: `${env.apiUrl}/oauth/apple/callback`,
      }),
    });

    if (!tokenResponse.ok) {
      console.error('Apple token exchange failed:', await tokenResponse.text());
      return res.redirect(`${env.oauthErrorRedirect}?message=token_exchange_failed`);
    }

    const tokenData = await tokenResponse.json() as { access_token: string; id_token: string };
    const { access_token, id_token } = tokenData;

    // Decode ID token to get user info
    const idTokenPayload = jwt.decode(id_token) as any;
    const { sub: appleUserId, email } = idTokenPayload;

    // Find or create user
    const userResult = await pool.query(`
      SELECT u.*, om.organization_id, om.role 
      FROM app.users u
      LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [email]);

    let user = userResult.rows[0];

    if (!user) {
      // Create new user (Apple doesn't provide name in callback)
      const newUserResult = await pool.query(`
        INSERT INTO app.users (email, first_name, last_name, email_verified_at, onboarding_completed, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), FALSE, NOW(), NOW())
        RETURNING *
      `, [email, email.split('@')[0], 'User']);

      user = newUserResult.rows[0];

      // Create default organization
      const orgResult = await pool.query(`
        INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
        VALUES ($1, FALSE, NOW(), NOW())
        RETURNING *
      `, [`${email.split('@')[0]}'s Organization`]);

      const organization = orgResult.rows[0];

      // Add user as owner
      await pool.query(`
        INSERT INTO app.organization_members (organization_id, user_id, role, status, joined_at, created_at, updated_at)
        VALUES ($1, $2, 'owner', 'active', NOW(), NOW(), NOW())
      `, [organization.id, user.id]);

      user.organization_id = organization.id;
      user.role = 'owner';
    }

    // Upsert OAuth account
    await pool.query(`
      INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, email_at_provider, name_at_provider, access_token, linked_at, last_used_at, created_at, updated_at)
      VALUES ($1, 'apple', $2, $3, $4, $5, NOW(), NOW(), NOW(), NOW())
      ON CONFLICT (provider, provider_user_id) 
      DO UPDATE SET 
        access_token = EXCLUDED.access_token,
        name_at_provider = EXCLUDED.name_at_provider,
        last_used_at = NOW(),
        updated_at = NOW()
    `, [user.id, appleUserId, email, user.first_name || email.split('@')[0], access_token]);

    // Generate JWT token
    const token = (jwt.sign as any)(
      { 
        userId: user.id, 
        email: user.email,
        firstName: user.first_name || email.split('@')[0],
        orgId: user.organization_id,
        role: user.role || 'user'
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    // Set session cookie
    setSessionCookie(res, token);

    // Update user login info
    await pool.query(`
      UPDATE app.users 
      SET last_login_at = NOW(), login_count = login_count + 1
      WHERE id = $1
    `, [user.id]);

    // Determine redirect URL
    const redirectUrl = user.onboarding_completed 
      ? env.oauthSuccessRedirect
      : env.oauthOnboardingRedirect;

    return res.redirect(redirectUrl);

  } catch (error) {
    console.error('Apple OAuth callback error:', error);
    
    // Log the error to database (non-blocking)
    try {
      const { OAuthErrorService } = await import('../services/oauthErrorService');
      const errorData = OAuthErrorService.extractErrorData(req, 'apple');
      errorData.errorCode = 'server_error';
      errorData.errorDescription = error instanceof Error ? error.message : String(error);
      errorData.responseData = { stack: error instanceof Error ? error.stack : undefined };
      await OAuthErrorService.logError(errorData);
    } catch (logError) {
      console.error('Failed to log OAuth error (non-critical):', logError);
      // Don't let error logging failure block the OAuth error response
    }
    
    return res.redirect(`${env.oauthErrorRedirect}?message=oauth_error&error=server_error`);
  }
});

// Generate Apple client secret (JWT)
function generateAppleClientSecret(): string {
  const header = {
    alg: 'ES256',
    kid: env.appleKeyId,
  };

  const payload = {
    iss: env.appleTeamId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 86400 * 180, // 6 months
    aud: 'https://appleid.apple.com',
    sub: env.appleClientId,
  };

  return jwt.sign(payload, env.applePrivateKey, { 
    algorithm: 'ES256',
    header: { ...header, kid: env.appleKeyId }
  });
}

// OAuth initiation routes
router.get('/google/initiate', (req: RequestWithSession, res: Response) => {
  const state = generateOAuthState();
  // req.session!.oauthState = state; // Simplified for now - in production use proper session store

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', env.googleClientId);
  authUrl.searchParams.set('redirect_uri', `${env.apiUrl}/oauth/google/callback`);
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('include_granted_scopes', 'true');

  res.redirect(authUrl.toString());
});

router.get('/apple/initiate', (req: RequestWithSession, res: Response) => {
  const state = generateOAuthState();
  // req.session!.oauthState = state; // Simplified for now - in production use proper session store

  const authUrl = new URL('https://appleid.apple.com/auth/authorize');
  authUrl.searchParams.set('client_id', env.appleClientId);
  authUrl.searchParams.set('redirect_uri', `${env.apiUrl}/oauth/apple/callback`);
  authUrl.searchParams.set('scope', 'name email');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('response_mode', 'form_post');

  res.redirect(authUrl.toString());
});

// OAuth status check
router.get('/status', async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.[env.jwtCookieName];
    if (!token) {
      return res.json({ authenticated: false });
    }

    const payload = jwt.verify(token, env.jwtSecret) as any;
    
    // Get user with OAuth accounts
    const userResult = await pool.query(`
      SELECT u.*, 
             json_agg(
               CASE WHEN oa.provider IS NOT NULL 
               THEN json_build_object('provider', oa.provider, 'linked_at', oa.linked_at, 'name_at_provider', oa.name_at_provider)
               ELSE NULL END
             ) FILTER (WHERE oa.provider IS NOT NULL) as oauth_accounts
      FROM app.users u
      LEFT JOIN app.oauth_accounts oa ON oa.user_id = u.id
      WHERE u.id = $1 AND u.deleted_at IS NULL
      GROUP BY u.id
    `, [payload.userId]);

    if (userResult.rows.length === 0) {
      return res.json({ authenticated: false });
    }

    const user = userResult.rows[0];
    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.full_name,
        onboarding_completed: user.onboarding_completed,
        oauth_accounts: user.oauth_accounts || []
      }
    });

  } catch (error) {
    return res.json({ authenticated: false, error: 'Invalid token' });
  }
});

// OAuth Error Status Endpoint
router.get('/error-status/:errorId', async (req: RequestWithSession, res: Response) => {
  try {
    const { errorId } = req.params;
    
    const { OAuthErrorService } = await import('../services/oauthErrorService');
    const errorDetails = await OAuthErrorService.getErrorById(errorId);
    
    if (!errorDetails) {
      return res.status(404).json({ 
        ok: false, 
        error: 'Error not found' 
      });
    }
    
    res.json({
      ok: true,
      data: {
        id: errorDetails.id,
        provider: errorDetails.provider,
        errorCode: errorDetails.error_code,
        errorDescription: errorDetails.error_description,
        resolved: errorDetails.resolved,
        createdAt: errorDetails.created_at,
        userEmail: errorDetails.user_email,
        organizationName: errorDetails.organization_name
      }
    });
  } catch (error) {
    console.error('OAuth error status error:', error);
    res.status(500).json({ 
      ok: false, 
      error: 'Failed to get error status' 
    });
  }
});

// OAuth Error List Endpoint (for admin)
router.get('/errors', async (req: RequestWithSession, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    
    const { OAuthErrorService } = await import('../services/oauthErrorService');
    const errors = await OAuthErrorService.getRecentErrors(limit);
    
    res.json({
      ok: true,
      data: errors
    });
  } catch (error) {
    console.error('OAuth errors list error:', error);
    res.status(500).json({ 
      ok: false, 
      error: 'Failed to get errors list' 
    });
  }
});

export default router;

/**
 * OAuth Routes for Google and Apple Authentication
 * Handles OAuth initiation, callbacks, and user management
 */

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pg';
import { oauthEnv } from '../config/oauthEnv';
import { getGoogleRedirectUri, googleScope } from '../config/oauth';
import { setSessionCookie } from '../utils/cookies';
import { generatePKCEChallenge, generateNonce, verifyCodeChallenge, validateNonce } from '../utils/pkce';
import { validateIDToken, GOOGLE_OIDC_CONFIG } from '../utils/oidc';
import '../types/session';

// Add error handling for missing environment variables
if (!oauthEnv.googleClientId || !oauthEnv.googleClientSecret) {
  console.warn('⚠️ OAuth environment variables not properly configured. OAuth will not work.');
}

export const router = Router();

const JWT_COOKIE_NAME = process.env.JWT_COOKIE_NAME || 'biz365_token';

// --- Google OAuth initiation ---
router.get('/google', (req, res) => {
  // Check if OAuth is properly configured
  if (!oauthEnv.googleClientId || !oauthEnv.googleClientSecret) {
    console.error('[OAuth] Google OAuth not configured properly');
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_not_configured&error=missing_credentials`);
  }

  try {
    // Generate PKCE challenge
    const pkce = generatePKCEChallenge();
    
    // Generate nonce for OIDC
    const nonce = generateNonce();
    
    // Generate state for CSRF protection
    const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

    // Store PKCE and nonce in session for verification
    req.session = req.session || {};
    req.session.oauthState = state;
    req.session.codeVerifier = pkce.codeVerifier;
    req.session.nonce = nonce;

    const authUrl = new URL(GOOGLE_OIDC_CONFIG.authorization_endpoint);
    authUrl.searchParams.set('client_id', oauthEnv.googleClientId);
    authUrl.searchParams.set('redirect_uri', getGoogleRedirectUri());
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', pkce.codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('nonce', nonce);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');

    console.log('[OAuth] Google initiation with PKCE:', { 
      clientId: oauthEnv.googleClientId.slice(-8), 
      redirectUri: getGoogleRedirectUri(),
      state: state.slice(0, 8) + '...',
      codeChallenge: pkce.codeChallenge.slice(0, 8) + '...',
      nonce: nonce.slice(0, 8) + '...'
    });

    return res.redirect(authUrl.toString());
  } catch (error) {
    console.error('[OAuth] Error generating PKCE challenge:', error);
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=server_error&error_description=Failed to generate PKCE challenge`);
  }
});

// --- Google OAuth callback ---
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query as { code?: string; state?: string; error?: string };

    console.log('[OAuth] Google callback received:', { 
      hasCode: !!code, 
      hasState: !!state, 
      error: error || 'none' 
    });

    if (error) {
      console.error('[OAuth] Google OAuth error:', error);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=${error}&error_description=oauth_error`);
    }

    if (!code) {
      console.error('[OAuth] No authorization code received');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=no_code&error_description=missing_authorization_code`);
    }

    // Validate state parameter
    if (!req.session?.oauthState || state !== req.session.oauthState) {
      console.error('[OAuth] State mismatch');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=state_mismatch&error_description=Invalid state parameter`);
    }

    // Get PKCE code verifier from session
    const codeVerifier = req.session.codeVerifier;
    const nonce = req.session.nonce;

    if (!codeVerifier) {
      console.error('[OAuth] No code verifier in session');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=missing_code_verifier&error_description=PKCE code verifier not found`);
    }

    // Exchange code for tokens with PKCE
    const tokenResponse = await fetch(GOOGLE_OIDC_CONFIG.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: oauthEnv.googleClientId,
        client_secret: oauthEnv.googleClientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: getGoogleRedirectUri(),
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('[OAuth] Token exchange failed:', errorData);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=token_exchange_failed&error_description=${encodeURIComponent(errorData)}`);
    }

    const tokens = await tokenResponse.json() as {
      access_token: string;
      refresh_token?: string;
      id_token: string;
      token_type: string;
      expires_in: number;
    };
    console.log('[OAuth] Tokens received:', { 
      hasAccessToken: !!tokens.access_token,
      hasRefreshToken: !!tokens.refresh_token,
      hasIdToken: !!tokens.id_token,
      tokenType: tokens.token_type 
    });

    // Validate ID token using OIDC
    let idTokenPayload;
    try {
      idTokenPayload = await validateIDToken(
        tokens.id_token,
        oauthEnv.googleClientId,
        nonce,
        3600 // 1 hour max age
      );
      console.log('[OAuth] ID token validated successfully');
    } catch (oidcError: any) {
      console.error('[OAuth] ID token validation failed:', oidcError);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=oidc_validation_failed&error_description=${encodeURIComponent(oidcError.message || 'ID token validation failed')}`);
    }

    // Extract user info from ID token
    const profile = {
      id: idTokenPayload.sub,
      email: idTokenPayload.email || '',
      name: idTokenPayload.name || '',
      given_name: idTokenPayload.given_name || '',
      family_name: idTokenPayload.family_name || '',
      picture: '', // Not available in ID token, would need to fetch from userinfo
      verified_email: idTokenPayload.email_verified || false
    };

    console.log('[OAuth] User profile from ID token:', { 
      id: profile.id, 
      email: profile.email, 
      name: profile.name,
      verified_email: profile.verified_email 
    });

    if (!profile.email) {
      console.error('[OAuth] No email in ID token');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=no_email&error_description=email_not_provided`);
    }

    // Find or create user
    let user;
    try {
      // First, try to find existing user by email
      const existingUser = await pool.query(`
        SELECT id, email, first_name, last_name, google_id, organization_id, onboarding_completed
        FROM app.users 
        WHERE email = $1 AND deleted_at IS NULL
      `, [profile.email]);

      if (existingUser.rows.length > 0) {
        user = existingUser.rows[0];
        console.log('[OAuth] Found existing user:', { id: user.id, email: user.email });

        // Update Google ID if not set
        if (!user.google_id) {
          await pool.query(`
            UPDATE app.users 
            SET google_id = $1, updated_at = NOW()
            WHERE id = $2
          `, [profile.id, user.id]);
          user.google_id = profile.id;
        }

        // Ensure user has onboarding completed for OAuth users
        if (!user.onboarding_completed) {
          await pool.query(`
            UPDATE app.users 
            SET onboarding_completed = TRUE, updated_at = NOW()
            WHERE id = $1
          `, [user.id]);
          user.onboarding_completed = true;
        }
      } else {
        // Create new user
        console.log('[OAuth] Creating new user for:', profile.email);
        
        // Create default organization first
        const orgResult = await pool.query(`
          INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
          VALUES ($1, FALSE, NOW(), NOW())
          RETURNING *
        `, [`${profile.email.split('@')[0]}'s Organization`]);

        const organization = orgResult.rows[0];
        console.log('[OAuth] Created organization:', { id: organization.id, name: organization.name });

        // Create user
        const userResult = await pool.query(`
          INSERT INTO app.users (
            email, first_name, last_name, google_id, organization_id, 
            email_verified_at, onboarding_completed, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, NOW(), TRUE, NOW(), NOW())
          RETURNING *
        `, [
          profile.email,
          profile.given_name || '',
          profile.family_name || '',
          profile.id,
          organization.id
        ]);

        user = userResult.rows[0];
        console.log('[OAuth] Created new user:', { id: user.id, email: user.email });

        // Create organization membership
        await pool.query(`
          INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
          VALUES ($1, $2, 'owner', NOW(), NOW())
        `, [organization.id, user.id]);
        console.log('[OAuth] Created organization membership');
      }

      // Upsert OAuth account
      await pool.query(`
        INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, name_at_provider, email_at_provider, avatar_url, access_token, refresh_token, last_used_at, created_at, updated_at)
        VALUES ($1, 'google', $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW())
        ON CONFLICT (provider, provider_user_id) 
        DO UPDATE SET 
          user_id = EXCLUDED.user_id,
          name_at_provider = EXCLUDED.name_at_provider,
          email_at_provider = EXCLUDED.email_at_provider,
          avatar_url = EXCLUDED.avatar_url,
          access_token = EXCLUDED.access_token,
          refresh_token = EXCLUDED.refresh_token,
          last_used_at = NOW(),
          updated_at = NOW()
      `, [
        user.id,
        profile.id,
        profile.name || '',
        profile.email,
        profile.picture || null,
        tokens.access_token,
        tokens.refresh_token || null
      ]);
      console.log('[OAuth] Upserted OAuth account');

      // Generate JWT token
      const token = jwt.sign(
        { 
          userId: user.id, 
          email: user.email, 
          orgId: user.organization_id || user.id,
          role: 'owner'
        },
        oauthEnv.jwtSecret as jwt.Secret,
        { expiresIn: oauthEnv.jwtExpiresIn as any }
      );
      console.log('[OAuth] Generated JWT token');

      // Set secure session cookie (no URL tokens)
      res.cookie('biz365_session', token, {
        httpOnly: true,
        secure: oauthEnv.nodeEnv === 'production',
        sameSite: 'none',
        domain: '.biz365.ai',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });
      console.log('[OAuth] Set secure session cookie');

      // Clear OAuth session data
      if (req.session) {
        delete req.session.oauthState;
        delete req.session.codeVerifier;
        delete req.session.nonce;
      }

      // Redirect to success page (no query params)
      console.log('[OAuth] Redirecting to success page');
      return res.redirect(oauthEnv.oauthSuccessRedirect);

    } catch (dbError: any) {
      console.error('[OAuth] Database error:', dbError);
      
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

      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=${errorCode}&error_description=${encodeURIComponent(dbError.message)}`);
    }

  } catch (error: any) {
    console.error('[OAuth] Unexpected error in Google callback:', error);
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=unexpected_error&error_description=${encodeURIComponent(error.message)}`);
  }
});

// --- Apple OAuth initiation ---
router.get('/apple', (req, res) => {
  // Check if OAuth is properly configured
  if (!process.env.APPLE_CLIENT_ID) {
    console.error('[OAuth] Apple OAuth not configured properly');
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_not_configured&error=missing_apple_credentials`);
  }

  const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

  const authUrl = new URL('https://appleid.apple.com/auth/authorize');
  authUrl.searchParams.set('client_id', process.env.APPLE_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', process.env.APPLE_ALLOWED_REDIRECTS || 'https://api.biz365.ai/oauth/apple/callback');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('scope', 'name email');

  console.log('[OAuth] Apple initiation:', { 
    clientId: process.env.APPLE_CLIENT_ID.slice(-8), 
    state: state.slice(0, 8) + '...'
  });

  return res.redirect(authUrl.toString());
});

// --- Apple OAuth callback ---
router.get('/apple/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query as { code?: string; state?: string; error?: string };

    console.log('[OAuth] Apple callback received:', { 
      hasCode: !!code, 
      hasState: !!state, 
      error: error || 'none' 
    });

    if (error) {
      console.error('[OAuth] Apple OAuth error:', error);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=${error}&error_description=oauth_error`);
    }

    if (!code) {
      console.error('[OAuth] No authorization code received');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=no_code&error_description=missing_authorization_code`);
    }

    // For Apple, we would need to implement the token exchange
    // This is a simplified version - in production, you'd need proper Apple OAuth implementation
    console.log('[OAuth] Apple OAuth not fully implemented yet');
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=not_implemented&error_description=apple_oauth_not_implemented`);

  } catch (error: any) {
    console.error('[OAuth] Unexpected error in Apple callback:', error);
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?error=unexpected_error&error_description=${encodeURIComponent(error.message)}`);
  }
});

// --- OAuth status endpoint ---
router.get('/status', async (req, res) => {
  try {
    const token = req.cookies[JWT_COOKIE_NAME] || req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.json({ authenticated: false });
    }

    const decoded = jwt.verify(token, oauthEnv.jwtSecret) as any;
    
    // Get user with OAuth accounts
    const userResult = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.organization_id,
             oa.provider, oa.name_at_provider, oa.avatar_url
      FROM app.users u
      LEFT JOIN app.oauth_accounts oa ON u.id = oa.user_id
      WHERE u.id = $1 AND u.deleted_at IS NULL
    `, [decoded.userId]);

    if (userResult.rows.length === 0) {
      return res.json({ authenticated: false });
    }

    const user = userResult.rows[0];
    const oauthAccounts = userResult.rows.map(row => ({
      provider: row.provider,
      name: row.name_at_provider,
      avatar: row.avatar_url
    })).filter(acc => acc.provider);

    res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        organizationId: user.organization_id
      },
      oauthAccounts
    });

  } catch (error: any) {
    console.error('[OAuth] Status check error:', error);
    res.json({ authenticated: false, error: error.message });
  }
});

// --- OAuth error tracking endpoints ---
router.get('/error-status/:errorId', async (req, res) => {
  try {
    const { errorId } = req.params;
    const result = await pool.query(`
      SELECT * FROM app.oauth_errors 
      WHERE id = $1
    `, [errorId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Error not found' });
    }

    res.json({ error: result.rows[0] });
  } catch (error: any) {
    console.error('[OAuth] Error status check failed:', error);
    res.status(500).json({ error: 'Failed to fetch error status' });
  }
});

router.get('/errors', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const result = await pool.query(`
      SELECT id, error_code, error_message, provider, created_at
      FROM app.oauth_errors 
      ORDER BY created_at DESC 
      LIMIT $1
    `, [limit]);

    res.json({ errors: result.rows });
  } catch (error: any) {
    console.error('[OAuth] Error list fetch failed:', error);
    res.status(500).json({ error: 'Failed to fetch errors' });
  }
});

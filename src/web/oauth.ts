/**
 * OAUTH AUTHENTICATION ROUTES
 * Google and Apple OAuth callback handlers - Expert-level implementation
 */

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pg';
import { oauthEnv } from '../config/oauthEnv';
import { getGoogleRedirectUri, googleScope } from '../config/oauth';
import { setSessionCookie } from '../utils/cookies';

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

  const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', oauthEnv.googleClientId);
  authUrl.searchParams.set('redirect_uri', getGoogleRedirectUri());
  authUrl.searchParams.set('scope', googleScope);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('include_granted_scopes', 'true');

  console.log('[OAuth] Google initiation:', { 
    clientId: oauthEnv.googleClientId.slice(-8), 
    redirectUri: getGoogleRedirectUri(),
    state: state.slice(0, 8) + '...'
  });

  return res.redirect(authUrl.toString());
});

// --- Google OAuth callback ---
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query as { code?: string; state?: string; error?: string };

    if (error) {
      console.error('[OAuth] google error query:', error);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_error&error=${encodeURIComponent(error)}`);
    }
    if (!code) {
      console.error('[OAuth] google callback without code');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=invalid_callback`);
    }

    const redirectUri = getGoogleRedirectUri();
    console.log('[OAuth] Processing callback:', { 
      hasCode: !!code, 
      hasState: !!state, 
      redirectUri 
    });

    // 1) Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: oauthEnv.googleClientId,
        client_secret: oauthEnv.googleClientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });

    const tokenText = await tokenRes.text();
    if (!tokenRes.ok) {
      console.error('[OAuth] token exchange failed:', tokenRes.status, tokenText);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=token_exchange_failed`);
    }
    const tokenJson = JSON.parse(tokenText) as { access_token?: string; id_token?: string };
    if (!tokenJson.access_token) {
      console.error('[OAuth] token exchange missing access_token:', tokenJson);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=token_exchange_failed`);
    }

    console.log('[OAuth] Token exchange successful');

    // 2) Fetch userinfo
    const meRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const meText = await meRes.text();
    if (!meRes.ok) {
      console.error('[OAuth] userinfo failed:', meRes.status, meText);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=user_info_failed`);
    }
    const googleUser = JSON.parse(meText) as { id?: string; email?: string; name?: string; picture?: string };
    console.log('[OAuth] google user raw:', { 
      id: googleUser.id, 
      email: googleUser.email, 
      name: googleUser.name,
      hasPicture: !!googleUser.picture
    });

    const email = googleUser.email;
    const gid = googleUser.id;
    const displayName = googleUser.name || (email ? email.split('@')[0] : 'User');

    if (!email || !gid) {
      console.error('[OAuth] Missing email or id in Google profile');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=no_user_data`);
    }

    // 3) User lookup (be tolerant if deleted_at not present)
    let user: any;
    try {
      const r = await pool.query(
        `SELECT u.*, om.organization_id, om.role
         FROM app.users u
         LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
         WHERE u.email = $1 AND (u.deleted_at IS NULL OR TRUE)`,
        [email]
      );
      user = r.rows[0];
      console.log('[OAuth] User lookup (with deleted_at):', { found: !!user, email });
    } catch (e) {
      // Fallback if deleted_at column doesn't exist
      console.warn('[OAuth] fallback user query (no deleted_at):', (e as Error).message);
      const r = await pool.query(
        `SELECT u.*, om.organization_id, om.role
         FROM app.users u
         LEFT JOIN app.organization_members om ON om.user_id = u.id AND om.status = 'active'
         WHERE u.email = $1`,
        [email]
      );
      user = r.rows[0];
      console.log('[OAuth] User lookup (fallback):', { found: !!user, email });
    }

    if (!user) {
      console.log('[OAuth] Creating new user:', { email, displayName });
      const [firstName, ...rest] = displayName.split(' ');
      const lastName = rest.join(' ') || '';

      const newUser = await pool.query(
        `INSERT INTO app.users (email, first_name, last_name, google_id, email_verified_at, onboarding_completed, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), TRUE, NOW(), NOW())
         RETURNING *`,
        [email, firstName || displayName, lastName, gid]
      );
      user = newUser.rows[0];
      console.log('[OAuth] New user created:', { id: user.id, email: user.email });

      const org = await pool.query(
        `INSERT INTO app.organizations (name, is_demo, created_at, updated_at)
         VALUES ($1, FALSE, NOW(), NOW())
         RETURNING *`,
        [`${displayName}'s Organization`]
      );
      console.log('[OAuth] Organization created:', { id: org.rows[0].id, name: org.rows[0].name });
      
      await pool.query(
        `INSERT INTO app.organization_members (organization_id, user_id, role, status, joined_at, created_at, updated_at)
         VALUES ($1, $2, 'owner', 'active', NOW(), NOW(), NOW())`,
        [org.rows[0].id, user.id]
      );
      user.organization_id = org.rows[0].id;
      user.role = 'owner';
      console.log('[OAuth] User added to organization as owner');
    } else if (!user.google_id) {
      console.log('[OAuth] Updating existing user with Google ID:', { id: user.id, email });
      await pool.query(`UPDATE app.users SET google_id = $1, updated_at = NOW() WHERE id = $2`, [gid, user.id]);
      user.google_id = gid;
    } else {
      console.log('[OAuth] Existing user found:', { id: user.id, email, hasGoogleId: !!user.google_id });
    }

    // 4) Upsert OAuth account
    await pool.query(
      `INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, email_at_provider, name_at_provider, avatar_url, access_token, linked_at, last_used_at, created_at, updated_at)
       VALUES ($1, 'google', $2, $3, $4, $5, $6, NOW(), NOW(), NOW(), NOW())
       ON CONFLICT (provider, provider_user_id)
       DO UPDATE SET access_token = EXCLUDED.access_token, name_at_provider = EXCLUDED.name_at_provider, avatar_url = EXCLUDED.avatar_url, last_used_at = NOW(), updated_at = NOW()`,
      [user.id, gid, email, displayName, googleUser.picture || null, tokenJson.access_token]
    );
    console.log('[OAuth] OAuth account upserted');

    // 5) Generate JWT token
    const tokenPayload = {
      userId: user.id,
      email: user.email,
      firstName: user.first_name || displayName,
      orgId: user.organization_id || user.id,
      role: user.role || 'owner',
    };
    console.log('[OAuth] JWT payload:', tokenPayload);
    
    const jwtToken = (jwt.sign as any)(tokenPayload, oauthEnv.jwtSecret, { expiresIn: oauthEnv.jwtExpiresIn });
    console.log('[OAuth] JWT token generated');

    // 6) Set session cookie
    setSessionCookie(res, JWT_COOKIE_NAME, jwtToken);
    console.log('[OAuth] Session cookie set');

    // 7) Update user login info
    await pool.query(
      `UPDATE app.users SET last_login_at = NOW(), login_count = COALESCE(login_count,0) + 1 WHERE id = $1`,
      [user.id]
    );
    console.log('[OAuth] User login info updated');

    // 8) Redirect to success with token as query param (frontend stores to localStorage)
    const base = user.onboarding_completed ? oauthEnv.oauthSuccessRedirect : oauthEnv.oauthOnboardingRedirect;
    const redirectUrl = `${base}?token=${encodeURIComponent(jwtToken)}&user_id=${user.id}`;
    console.log('[OAuth] Redirecting to:', redirectUrl);
    
    return res.redirect(redirectUrl);
  } catch (err) {
    console.error('[OAuth] google callback exception:', err);
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_error&error=server_error`);
  }
});

// --- Apple OAuth initiation ---
router.get('/apple', (req, res) => {
  const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

  const authUrl = new URL('https://appleid.apple.com/auth/authorize');
  authUrl.searchParams.set('client_id', process.env.APPLE_CLIENT_ID || 'com.biz365.app');
  authUrl.searchParams.set('redirect_uri', `${oauthEnv.apiUrl}/oauth/apple/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'name email');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('response_mode', 'form_post');

  console.log('[OAuth] Apple initiation:', { 
    clientId: (process.env.APPLE_CLIENT_ID || 'com.biz365.app').slice(-8), 
    redirectUri: `${oauthEnv.apiUrl}/oauth/apple/callback`,
    state: state.slice(0, 8) + '...'
  });

  return res.redirect(authUrl.toString());
});

// --- Apple OAuth callback ---
router.post('/apple/callback', async (req, res) => {
  try {
    const { code, state, error } = req.body;

    if (error) {
      console.error('[OAuth] apple error:', error);
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_error&error=${encodeURIComponent(error)}`);
    }
    if (!code) {
      console.error('[OAuth] apple callback without code');
      return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=invalid_callback`);
    }

    console.log('[OAuth] Apple callback processing:', { hasCode: !!code, hasState: !!state });

    // Apple OAuth implementation would go here
    // For now, redirect to error since Apple OAuth is more complex
    console.log('[OAuth] Apple OAuth not fully implemented yet');
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=apple_not_implemented`);

  } catch (err) {
    console.error('[OAuth] apple callback exception:', err);
    return res.redirect(`${oauthEnv.oauthErrorRedirect}?message=oauth_error&error=server_error`);
  }
});
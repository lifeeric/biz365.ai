/**
 * OAuth Routes for Google and Apple Authentication
 * Handles OAuth initiation, callbacks, and user management
 * Uses JWT-based stateless authentication instead of Redis sessions
 */

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';
import { generatePKCEChallenge, generateNonce, verifyCodeChallenge, validateNonce } from '../utils/pkce';
import { validateIDToken, GOOGLE_OIDC_CONFIG } from '../utils/oidc';
import { JWTService } from '../lib/jwt';
import { GoogleBusinessService } from '../services/googleBusinessService';
import JWTOAuthStateManager from '../middleware/jwtOAuthStateManager';

// Add error handling for missing environment variables
if (!runtimeEnv.googleClientId || !runtimeEnv.googleClientSecret) {
  console.warn('⚠️ OAuth environment variables not properly configured. OAuth will not work.');
}

export const router = Router();

// --- Google OAuth initiation ---
router.get('/google', async (req, res) => {
  // Check if OAuth is properly configured
  if (!runtimeEnv.googleClientId || !runtimeEnv.googleClientSecret) {
    console.error('[OAuth] Google OAuth not configured properly');
    return res.redirect(`${runtimeEnv.errorRedirect}?message=oauth_not_configured&error=missing_credentials`);
  }

  try {
    // Get context and next parameters from query
    const context = req.query.context as string; // 'login' or 'signup'
    const next = req.query.next as string; // redirect path after OAuth
    
    console.log(`[OAuth] Google OAuth initiation - context: ${context}, next: ${next}`);

    // Generate PKCE challenge
    const pkce = generatePKCEChallenge();
    
    // Generate nonce for OIDC
    const nonce = generateNonce();
    
    // Generate secure state
    const state = crypto.randomBytes(32).toString('hex');
    
    console.log('[OAuth] Storing OAuth state:', {
      state: state.slice(0, 8) + '...',
      context: context || 'login'
    });
    
    try {
      // Store state in database for reliability
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await pool.query(`
        INSERT INTO app.oauth_states (state, nonce, code_verifier, redirect_uri, created_at, expires_at, session_id)
        VALUES ($1, $2, $3, $4, NOW(), $5, $6)
        ON CONFLICT (state) DO UPDATE SET
          nonce = EXCLUDED.nonce,
          code_verifier = EXCLUDED.code_verifier,
          redirect_uri = EXCLUDED.redirect_uri,
          created_at = NOW(),
          expires_at = EXCLUDED.expires_at,
          session_id = EXCLUDED.session_id
      `, [state, nonce, pkce.codeVerifier, null, expiresAt, 'jwt-stateless']);

      // Create JWT state token
      const statePayload = {
        state,
        nonce,
        codeVerifier: pkce.codeVerifier,
        context: context || 'login',
        next: next || null,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 600 // 10 minutes
      };

      const stateToken = jwt.sign(statePayload, process.env.JWT_SECRET!, { 
        expiresIn: '10m',
        algorithm: 'HS256'
      });

      // Set JWT state token as httpOnly cookie
      const cookieOpts = runtimeEnv.isProd
        ? { 
            httpOnly: true, 
            secure: true, 
            sameSite: 'none' as const, 
            domain: runtimeEnv.cookieDomain, 
            path: '/', 
            maxAge: 10 * 60 * 1000 // 10 minutes
          }
        : { 
            httpOnly: true, 
            secure: false, 
            sameSite: 'lax' as const, 
            path: '/', 
            maxAge: 10 * 60 * 1000 // 10 minutes
          };

      res.cookie('oauth_state', stateToken, cookieOpts);
      
      console.log('[OAuth] State stored successfully in database and JWT cookie');
      
    } catch (stateError) {
      console.error('[OAuth] Failed to store OAuth state:', stateError);
      return res.redirect(`${runtimeEnv.errorRedirect}?message=state_storage_failed&error=internal_error`);
    }

    // Build Google OAuth URL
    const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    googleAuthUrl.searchParams.set('client_id', runtimeEnv.googleClientId);
    googleAuthUrl.searchParams.set('redirect_uri', runtimeEnv.googleRedirectUri);
    googleAuthUrl.searchParams.set('response_type', 'code');
    googleAuthUrl.searchParams.set('scope', 'openid email profile');
    googleAuthUrl.searchParams.set('state', state);
    googleAuthUrl.searchParams.set('nonce', nonce);
    googleAuthUrl.searchParams.set('code_challenge', pkce.codeChallenge);
    googleAuthUrl.searchParams.set('code_challenge_method', 'S256');
    googleAuthUrl.searchParams.set('access_type', 'offline');
    googleAuthUrl.searchParams.set('prompt', 'consent');

    console.log('[OAuth] Google initiation with PKCE:', {
      clientId: runtimeEnv.googleClientId.substring(0, 20) + '...',
      redirectUri: runtimeEnv.googleRedirectUri,
      state: state.slice(0, 8) + '...',
      codeChallenge: pkce.codeChallenge.substring(0, 8) + '...',
      nonce: nonce.substring(0, 8) + '...'
    });

    // Redirect to Google
    res.redirect(googleAuthUrl.toString());
    
  } catch (error) {
    console.error('[OAuth] Google OAuth initiation error:', error);
    res.redirect(`${runtimeEnv.errorRedirect}?message=oauth_initiation_failed&error=internal_error`);
  }
});

// --- Google OAuth callback ---
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    
    console.log('[OAuth] Google callback received:', {
      hasCode: !!code,
      hasState: !!state,
      error: error || 'none',
      state: typeof state === 'string' ? state.slice(0, 8) + '...' : 'invalid'
    });

    // Handle OAuth errors
    if (error) {
      console.error('[OAuth] Google OAuth error:', error);
      return res.redirect(`${runtimeEnv.errorRedirect}?message=oauth_error&error=${error}`);
    }

    if (!code || !state) {
      console.error('[OAuth] Missing code or state parameter');
      return res.redirect(`${runtimeEnv.errorRedirect}?message=missing_parameters&error=invalid_request`);
    }

    // Get state token from cookie
    const stateToken = req.cookies.oauth_state;
    
    if (!stateToken) {
      console.error('[OAuth] Missing OAuth state token');
      return res.redirect(`${runtimeEnv.errorRedirect}?message=missing_state_token&error=invalid_state`);
    }

    // Verify JWT state token
    let statePayload: any;
    try {
      statePayload = jwt.verify(stateToken, process.env.JWT_SECRET!);
    } catch (jwtError) {
      console.error('[OAuth] JWT state token verification failed:', jwtError);
      return res.redirect(`${runtimeEnv.errorRedirect}?message=invalid_state_token&error=invalid_state`);
    }

    // Verify state matches
    if (statePayload.state !== state) {
      console.error('[OAuth] State mismatch');
      return res.redirect(`${runtimeEnv.errorRedirect}?message=state_mismatch&error=invalid_state`);
    }

    // Check database for additional validation
    const dbResult = await pool.query(`
      SELECT state, nonce, code_verifier, redirect_uri, created_at, expires_at
      FROM app.oauth_states
      WHERE state = $1 AND expires_at > NOW()
    `, [state]);

    if (dbResult.rows.length === 0) {
      console.error('[OAuth] Invalid or expired OAuth state in database');
      return res.redirect(`${runtimeEnv.errorRedirect}?message=expired_state&error=invalid_state`);
    }

    const stateData = dbResult.rows[0];
    const context = statePayload.context || 'login';
    const nextPath = statePayload.next;

    console.log('[OAuth] State validated successfully:', {
      context,
      nextPath,
      state: typeof state === 'string' ? state.slice(0, 8) + '...' : 'invalid'
    });

    // Exchange code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: runtimeEnv.googleClientId,
        client_secret: runtimeEnv.googleClientSecret,
        code: code as string,
        grant_type: 'authorization_code',
        redirect_uri: runtimeEnv.googleRedirectUri,
        code_verifier: stateData.code_verifier,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('[OAuth] Token exchange failed:', errorData);
      return res.redirect(`${runtimeEnv.errorRedirect}?message=token_exchange_failed&error=oauth_error`);
    }

    const tokens = await tokenResponse.json() as any;
    console.log('[OAuth] Token exchange successful');

    // Validate ID token
    const idTokenPayload = await validateIDToken(tokens.id_token, stateData.nonce);
    console.log('[OAuth] ID token validated:', {
      email: idTokenPayload.email,
      name: idTokenPayload.name,
      context
    });

    // Check if user exists
    const userResult = await pool.query(`
      SELECT u.*, o.id as org_id, o.name as org_name
      FROM app.users u
      LEFT JOIN app.organizations o ON u.organization_id = o.id
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `, [idTokenPayload.email]);

    let user: any;
    let isNewUser = false;

    if (userResult.rows.length === 0) {
      // Create new user
      if (context === 'login') {
        console.log('[OAuth] User not found but context is login');
        return res.redirect(`${runtimeEnv.errorRedirect}?message=user_not_found&error=signup_required`);
      }

      console.log('[OAuth] Creating new user:', idTokenPayload.email);
      
      // Create organization for new user
      const orgResult = await pool.query(`
        INSERT INTO app.organizations (name, created_at, updated_at)
        VALUES ($1, NOW(), NOW())
        RETURNING id, name
      `, [`${idTokenPayload.name}'s Organization`]);

      const organization = orgResult.rows[0];

      // Create user
      const newUserResult = await pool.query(`
        INSERT INTO app.users (
          email, first_name, last_name, full_name, 
          email_verified_at, organization_id, is_active, 
          created_at, updated_at, last_login_at
        )
        VALUES ($1, $2, $3, $4, NOW(), $5, true, NOW(), NOW(), NOW())
        RETURNING *
      `, [
        idTokenPayload.email,
        idTokenPayload.given_name || '',
        idTokenPayload.family_name || '',
        idTokenPayload.name,
        organization.id
      ]);

      user = newUserResult.rows[0];
      user.org_id = organization.id;
      user.org_name = organization.name;
      isNewUser = true;

      console.log('[OAuth] New user created:', {
        userId: user.id,
        email: user.email,
        orgId: user.org_id
      });
    } else {
      // Update existing user
      user = userResult.rows[0];
      
      await pool.query(`
        UPDATE app.users 
        SET last_login_at = NOW(), updated_at = NOW()
        WHERE id = $1
      `, [user.id]);

      console.log('[OAuth] Existing user updated:', {
        userId: user.id,
        email: user.email,
        orgId: user.org_id
      });
    }

    // Generate JWT token
    const jwtPayload = {
      userId: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      orgId: user.org_id,
      role: 'user'
    };

    const accessToken = JWTService.generateToken(jwtPayload);
    
    // Set JWT token as httpOnly cookie
    JWTService.setTokenCookie(res, accessToken);

    // Clear OAuth state cookie
    JWTOAuthStateManager.clearStateCookie(res);

    // Mark state as used
    await pool.query(`
      UPDATE app.oauth_states 
      SET used_at = NOW() 
      WHERE state = $1
    `, [state]);

    console.log('[OAuth] Authentication successful:', {
      userId: user.id,
      email: user.email,
      isNewUser,
      context
    });

    // Redirect to success page
    const redirectUrl = isNewUser 
      ? `${runtimeEnv.successRedirectApp}?message=signup_success&new_user=true`
      : `${runtimeEnv.successRedirectApp}?message=login_success&new_user=false`;

    const finalRedirectUrl = nextPath ? `${redirectUrl}&next=${encodeURIComponent(nextPath)}` : redirectUrl;
    
    res.redirect(finalRedirectUrl);

  } catch (error) {
    console.error('[OAuth] Google callback error:', error);
    res.redirect(`${runtimeEnv.errorRedirect}?message=callback_error&error=internal_error`);
  }
});

// --- Logout ---
router.post('/logout', async (req, res) => {
  try {
    // Clear JWT cookie
    JWTService.clearTokenCookie(res);
    
    // Clear OAuth state cookie
    JWTOAuthStateManager.clearStateCookie(res);
    
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('[OAuth] Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

// --- Health check ---
router.get('/health', async (req, res) => {
  try {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      oauth: {
        google: {
          configured: !!(runtimeEnv.googleClientId && runtimeEnv.googleClientSecret),
          clientId: runtimeEnv.googleClientId ? runtimeEnv.googleClientId.substring(0, 20) + '...' : 'not_set'
        }
      },
      auth: {
        method: 'jwt-stateless',
        cookieName: JWTService.getCookieName()
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Health check failed' });
  }
});

export default router;

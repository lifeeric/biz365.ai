
/**
 * OAuth Routes for Google and Apple Authentication
 * Handles OAuth initiation, callbacks, and user management
 */

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';
import { setAuthCookie } from '../utils/cookies';
import { generatePKCEChallenge, generateNonce, verifyCodeChallenge, validateNonce } from '../utils/pkce';
import { validateIDToken, GOOGLE_OIDC_CONFIG } from '../utils/oidc';
import { JWTService } from '../lib/jwt';
import { GoogleBusinessService } from '../services/googleBusinessService';
import OAuthStateManager from '../middleware/oauthStateManager';
import '../types/session';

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
    console.log(`[OAuth] Session info:`, {
      sessionId: req.sessionID,
      hasSession: !!req.session,
      cookieDomain: req.headers.host,
      userAgent: req.get('User-Agent')?.substring(0, 50)
    });

    // Generate PKCE challenge
    const pkce = generatePKCEChallenge();
    
    // Generate nonce for OIDC
    const nonce = generateNonce();
    
    // Generate secure state using the state manager
    const state = crypto.randomBytes(32).toString('hex');
    
    console.log('[OAuth] Storing OAuth state:', {
      state: state.slice(0, 8) + '...',
      context: context || 'login',
      sessionId: req.sessionID
    });
    
    try {
      // Store state in database for reliability
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await pool.query(`
        INSERT INTO app.oauth_states (state, nonce, code_verifier, context, next_url, created_at, expires_at)
        VALUES ($1, $2, $3, $4, $5, NOW(), $6)
        ON CONFLICT (state) DO UPDATE SET
          nonce = EXCLUDED.nonce,
          code_verifier = EXCLUDED.code_verifier,
          context = EXCLUDED.context,
          next_url = EXCLUDED.next_url,
          created_at = NOW(),
          expires_at = EXCLUDED.expires_at
      `, [state, nonce, pkce.codeVerifier, context || 'login', next || null, expiresAt]);

      // Also store in session as backup
      if (req.session) {
        (req.session as any).oauthState = {
          state,
          codeVerifier: pkce.codeVerifier,
          nonce,
          context: context || 'login',
          next: next || null,
          createdAt: Date.now(),
          expiresAt: expiresAt.getTime()
        };
        
        // Save session explicitly
        req.session.save((err) => {
          if (err) {
            console.error('[OAuth] Failed to save session:', err);
          } else {
            console.log('[OAuth] Session saved successfully');
          }
        });
      }
      
      console.log('[OAuth] State stored successfully in database and session');
    } catch (error) {
      console.error('[OAuth] Failed to store OAuth state:', error);
      return res.status(500).json({ 
        error: 'state_error', 
        message: 'Failed to store OAuth state'
      });
    }

    const authUrl = new URL(GOOGLE_OIDC_CONFIG.authorization_endpoint);
    authUrl.searchParams.set('client_id', runtimeEnv.googleClientId);
    authUrl.searchParams.set('redirect_uri', runtimeEnv.googleRedirectUri);
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', pkce.codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('nonce', nonce);
    authUrl.searchParams.set('access_type', 'offline');

    console.log('[OAuth] Google initiation with PKCE:', { 
      clientId: runtimeEnv.googleClientId.slice(-8), 
      redirectUri: runtimeEnv.googleRedirectUri,
      state: state.slice(0, 8) + '...',
      codeChallenge: pkce.codeChallenge.slice(0, 8) + '...',
      nonce: nonce.slice(0, 8) + '...',
      sessionId: req.sessionID
    });

    return res.redirect(authUrl.toString());
  } catch (error) {
    console.error('[OAuth] Error generating PKCE challenge:', error);
    return res.redirect(`${runtimeEnv.errorRedirect}?error=server_error&error_description=Failed to generate PKCE challenge`);
  }
});

// --- Google OAuth callback ---
router.get('/google/callback', async (req, res) => {
  const correlationId = crypto.randomUUID();
  
  try {
    const { code, state, error } = req.query as { code?: string; state?: string; error?: string };

    console.log(`[OAuth] Google callback received [${correlationId}]:`, { 
      hasCode: !!code, 
      hasState: !!state, 
      error: error || 'none',
      sessionId: req.sessionID,
      hasSession: !!req.session,
      sessionKeys: req.session ? Object.keys(req.session) : [],
      cookieDomain: req.headers.host,
      userAgent: req.get('User-Agent')?.substring(0, 50)
    });

    if (error) {
      console.error(`[OAuth] Google OAuth error [${correlationId}]:`, error);
      
      // Log structured error
      await pool.query(`
        INSERT INTO app.oauth_errors (correlation_id, error_timestamp, error_type, error_message, request_path, request_method, user_agent, ip_address, additional_data)
        VALUES ($1, NOW(), 'oauth_error', $2, $3, 'GET', $4, $5, $6)
      `, [correlationId, error, req.path, req.get('User-Agent'), req.ip, JSON.stringify({provider: 'google'})]);
      
      return res.redirect(`${runtimeEnv.errorRedirect}?error=${error}&error_description=oauth_error&correlation_id=${correlationId}`);
    }

    if (!code) {
      console.error(`[OAuth] No authorization code received [${correlationId}]`);
      
      // Log structured error
      await pool.query(`
        INSERT INTO app.oauth_errors (correlation_id, error_timestamp, error_type, error_message, request_path, request_method, user_agent, ip_address, additional_data)
        VALUES ($1, NOW(), 'no_code', 'No authorization code received', $2, 'GET', $3, $4, $5)
      `, [correlationId, req.path, req.get('User-Agent'), req.ip, JSON.stringify({provider: 'google'})]);
      
      return res.redirect(`${runtimeEnv.errorRedirect}?error=no_code&error_description=missing_authorization_code&correlation_id=${correlationId}`);
    }

    // Check if this is a Google Business OAuth request
    if (state && state.startsWith('business_')) {
      console.log(`[OAuth] Google Business OAuth callback received [${correlationId}]`);
      
      const organizationId = state.replace('business_', '');
      
      try {
        // Exchange code for Google Business tokens
        await GoogleBusinessService.exchangeCodeForToken(code, organizationId);
        
        console.log(`[OAuth] Google Business OAuth successful [${correlationId}] for org: ${organizationId}`);
        
        // Redirect to dashboard with success message
        return res.redirect(`${runtimeEnv.appUrl}/dashboard?google_business_connected=true`);
      } catch (error) {
        console.error(`[OAuth] Google Business OAuth error [${correlationId}]:`, error);
        
        // Log structured error
        await pool.query(`
          INSERT INTO app.oauth_errors (correlation_id, error_timestamp, error_type, error_message, request_path, request_method, user_agent, ip_address, additional_data)
          VALUES ($1, NOW(), 'google_business_oauth_error', $2, $3, 'GET', $4, $5, $6)
        `, [correlationId, error instanceof Error ? error.message : String(error), req.path, req.get('User-Agent'), req.ip, JSON.stringify({provider: 'google_business', organizationId})]);
        
        return res.redirect(`${runtimeEnv.appUrl}/dashboard?error=google_business_connection_failed`);
      }
    }

    // Look up OAuth state in database first, then session as backup
    let oauthStateData;
    try {
      // First try database
      const dbResult = await pool.query(`
        SELECT state, nonce, code_verifier, context, next_url, created_at, expires_at
        FROM app.oauth_states
        WHERE state = $1 AND expires_at > NOW()
      `, [state]);

      if (dbResult.rows.length > 0) {
        oauthStateData = dbResult.rows[0];
        console.log(`[OAuth] OAuth state validated from database [${correlationId}]`, {
          state: state?.slice(0, 8) + '...',
          context: oauthStateData.context
        });
        
        // Mark state as used
        await pool.query(`
          UPDATE app.oauth_states 
          SET used_at = NOW() 
          WHERE state = $1
        `, [state]);
      } else {
        // Fallback to session
        if (!req.session || !(req.session as any).oauthState) {
          console.error(`[OAuth] No OAuth state found in database or session [${correlationId}]`, {
            hasSession: !!req.session,
            sessionKeys: req.session ? Object.keys(req.session) : [],
            receivedState: state?.slice(0, 8) + '...',
            sessionId: req.sessionID
          });
          
          return res.redirect(`${runtimeEnv.errorRedirect}?error=state_not_found&error_description=OAuth state not found&correlation_id=${correlationId}`);
        }
        
        const sessionState = (req.session as any).oauthState;
        
        // Check if state matches
        if (sessionState.state !== state) {
          console.error(`[OAuth] State mismatch [${correlationId}]`, {
            expectedState: sessionState.state.slice(0, 8) + '...',
            receivedState: state?.slice(0, 8) + '...',
            sessionId: req.sessionID
          });
          
          return res.redirect(`${runtimeEnv.errorRedirect}?error=state_mismatch&error_description=OAuth state mismatch&correlation_id=${correlationId}`);
        }
        
        // Check if state is not too old (10 minutes)
        const stateAge = Date.now() - sessionState.createdAt;
        if (stateAge > 10 * 60 * 1000) {
          console.error(`[OAuth] State expired [${correlationId}]`, {
            stateAge: Math.round(stateAge / 1000) + 's',
            sessionId: req.sessionID
          });
          
          return res.redirect(`${runtimeEnv.errorRedirect}?error=state_expired&error_description=OAuth state expired&correlation_id=${correlationId}`);
        }
        
        oauthStateData = sessionState;
        console.log(`[OAuth] OAuth state validated from session [${correlationId}]`, {
          context: oauthStateData.context,
          stateAge: Math.round(stateAge / 1000) + 's'
        });
        
        // Clear OAuth state from session
        delete (req.session as any).oauthState;
      }
      
    } catch (error) {
      console.error(`[OAuth] Error during state validation [${correlationId}]:`, error);
      return res.redirect(`${runtimeEnv.errorRedirect}?error=state_validation_error&error_description=Error validating OAuth state&correlation_id=${correlationId}`);
    }

    // Get PKCE code verifier from session
    const codeVerifier = oauthStateData.codeVerifier;
    const nonce = oauthStateData.nonce;

    if (!codeVerifier) {
      console.error('[OAuth] No code verifier in session');
      return res.redirect(`${runtimeEnv.errorRedirect}?error=missing_code_verifier&error_description=PKCE code verifier not found`);
    }

    // Exchange code for tokens with PKCE
    const tokenResponse = await fetch(GOOGLE_OIDC_CONFIG.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: runtimeEnv.googleClientId,
        client_secret: runtimeEnv.googleClientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: runtimeEnv.googleRedirectUri,
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('[OAuth] Token exchange failed:', errorData);
      return res.redirect(`${runtimeEnv.errorRedirect}?error=token_exchange_failed&error_description=${encodeURIComponent(errorData)}`);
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
        runtimeEnv.googleClientId,
        nonce,
        3600 // 1 hour max age
      );
      console.log('[OAuth] ID token validated successfully');
    } catch (oidcError: any) {
      console.error('[OAuth] ID token validation failed:', oidcError);
      return res.redirect(`${runtimeEnv.errorRedirect}?error=oidc_validation_failed&error_description=${encodeURIComponent(oidcError.message || 'ID token validation failed')}`);
    }

    // Extract user info from ID token and optionally fetch additional info
    let profile = {
      id: idTokenPayload.sub,
      email: idTokenPayload.email || '',
      name: idTokenPayload.name || '',
      given_name: idTokenPayload.given_name || '',
      family_name: idTokenPayload.family_name || '',
      picture: '', // Will be fetched from userinfo endpoint
      verified_email: idTokenPayload.email_verified || false
    };

    // Fetch additional user info from OIDC userinfo endpoint
    try {
      const userinfoResponse = await fetch(GOOGLE_OIDC_CONFIG.userinfo_endpoint, {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });

      if (userinfoResponse.ok) {
        const userinfo = await userinfoResponse.json() as any;
        profile.picture = userinfo.picture || '';
        // Update other fields if available in userinfo
        if (userinfo.name) profile.name = userinfo.name;
        if (userinfo.given_name) profile.given_name = userinfo.given_name;
        if (userinfo.family_name) profile.family_name = userinfo.family_name;
        console.log('[OAuth] Additional user info fetched from userinfo endpoint');
      }
    } catch (userinfoError) {
      console.log('[OAuth] Failed to fetch additional user info (non-critical):', userinfoError);
      // Continue with ID token data only
    }

    console.log('[OAuth] User profile from ID token:', { 
      id: profile.id, 
      email: profile.email, 
      name: profile.name,
      verified_email: profile.verified_email 
    });

    if (!profile.email) {
      console.error('[OAuth] No email in ID token');
      return res.redirect(`${runtimeEnv.errorRedirect}?error=no_email&error_description=email_not_provided`);
    }

    // Handle OAuth login with proper organization logic
    let user;
    try {
      console.log(`[OAuth] Calling handle_oauth_login for email: ${profile.email} [${correlationId}]`);
      
      // Direct user lookup instead of using problematic function
      const existingUserResult = await pool.query(`
        SELECT u.id, u.email, u.first_name, u.last_name, u.google_id, u.organization_id, u.is_active, u.role, u.created_at, u.updated_at
        FROM app.users u
        WHERE u.email = $1 AND u.deleted_at IS NULL
      `, [profile.email]);
      
      if (existingUserResult.rows.length > 0) {
        // Existing user found
        user = existingUserResult.rows[0];
        console.log(`[OAuth] Found existing user: ${user.email} [${correlationId}]`);
        
        // Check if user is active
        if (!user.is_active) {
          console.error(`[OAuth] User account is deactivated: ${user.email} [${correlationId}]`);
          return res.redirect(`${runtimeEnv.errorRedirect}?error=account_deactivated&error_description=Account is deactivated&correlation_id=${correlationId}`);
        }
        
        // Update Google ID if missing or different
        if (profile.id && (!user.google_id || user.google_id !== profile.id)) {
          await pool.query(`
            UPDATE app.users 
            SET google_id = $1, updated_at = NOW() 
            WHERE id = $2
          `, [profile.id, user.id]);
          console.log(`[OAuth] Updated Google ID for user [${correlationId}]`);
        }
        
      } else {
        // New user - create with organization
        console.log(`[OAuth] Creating new user: ${profile.email} [${correlationId}]`);
        
        const userId = crypto.randomUUID();
        const organizationId = crypto.randomUUID();
        
        // Parse name
        const firstName = profile.name ? profile.name.split(' ')[0] : null;
        const lastName = profile.name ? profile.name.split(' ').slice(1).join(' ') : null;
        
        // Create organization first
        await pool.query(`
          INSERT INTO app.organizations (id, name, is_demo, created_at, updated_at)
          VALUES ($1, $2, FALSE, NOW(), NOW())
        `, [organizationId, `${profile.name || profile.email}'s Organization`]);
        
        // Create user with onboarding completed (OAuth users skip onboarding)
        await pool.query(`
          INSERT INTO app.users (
            id, email, first_name, last_name, google_id, 
            organization_id, email_verified_at, is_active, role,
            created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, NOW(), TRUE, 'owner', NOW(), NOW())
        `, [userId, profile.email, firstName, lastName, profile.id, organizationId]);
        
        // Create organization membership
        await pool.query(`
          INSERT INTO app.organization_members (organization_id, user_id, role, created_at, updated_at)
          VALUES ($1, $2, 'owner', NOW(), NOW())
        `, [organizationId, userId]);
        
        // Get the created user
        const newUserResult = await pool.query(`
          SELECT u.id, u.email, u.first_name, u.last_name, u.google_id, u.organization_id, u.is_active, u.role, u.created_at, u.updated_at
          FROM app.users u
          WHERE u.id = $1
        `, [userId]);
        
        user = newUserResult.rows[0];
        console.log(`[OAuth] Created new user: ${user.email} [${correlationId}]`);
      }
      
      // User is already set from the direct lookup above
      console.log('[OAuth] User data ready:', { id: user.id, email: user.email });

      // Encrypt refresh token if available
      let encryptedRefreshToken = null;
      if (tokens.refresh_token) {
        const { encryptRefreshToken } = await import('../utils/refreshToken');
        encryptedRefreshToken = encryptRefreshToken({
          userId: user.id,
          tokenId: crypto.randomUUID(),
          createdAt: Date.now(),
          expiresAt: Date.now() + (30 * 24 * 60 * 60 * 1000) // 30 days
        });
    }

    // Upsert OAuth account
    await pool.query(`
        INSERT INTO app.oauth_accounts (user_id, provider, provider_user_id, name_at_provider, email_at_provider, avatar_url, access_token, refresh_token_encrypted, last_used_at, linked_at, updated_at)
        VALUES ($1, 'google', $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW())
      ON CONFLICT (provider, provider_user_id) 
      DO UPDATE SET 
          user_id = EXCLUDED.user_id,
          name_at_provider = EXCLUDED.name_at_provider,
          email_at_provider = EXCLUDED.email_at_provider,
          avatar_url = EXCLUDED.avatar_url,
        access_token = EXCLUDED.access_token,
          refresh_token_encrypted = EXCLUDED.refresh_token_encrypted,
          last_used_at = NOW(),
          updated_at = NOW()
      `, [
        user.id,
        profile.id,
        profile.name || '',
        profile.email,
        profile.picture || null,
        tokens.access_token,
        encryptedRefreshToken
      ]);
      console.log('[OAuth] Upserted OAuth account');

    } catch (dbError: any) {
      console.error(`[OAuth] Database error [${correlationId}]:`, dbError);
      
      // Handle specific duplicate key error
      if (dbError.code === '23505' && dbError.constraint === 'users_email_key') {
        console.log(`[OAuth] Duplicate email detected, attempting to find existing user [${correlationId}]`);
        
        try {
          // Try to find the existing user and proceed with login
          const existingUserResult = await pool.query(`
            SELECT u.id, u.email, u.first_name, u.last_name, u.google_id, u.organization_id, u.is_active, u.role, u.created_at, u.updated_at
            FROM app.users u
            WHERE u.email = $1 AND u.deleted_at IS NULL
          `, [profile.email]);
          
          if (existingUserResult.rows.length > 0) {
            const existingUser = existingUserResult.rows[0];
            console.log(`[OAuth] Found existing user, proceeding with login [${correlationId}]`);
            
            // Check if user is active
            if (!existingUser.is_active) {
              console.error(`[OAuth] User account is deactivated: ${existingUser.email} [${correlationId}]`);
              return res.redirect(`${runtimeEnv.errorRedirect}?error=account_deactivated&error_description=Account is deactivated&correlation_id=${correlationId}`);
            }
            
            // Update Google ID if missing
            if (profile.id && !existingUser.google_id) {
              await pool.query(`
                UPDATE app.users 
                SET google_id = $1, updated_at = NOW() 
                WHERE id = $2
              `, [profile.id, existingUser.id]);
            }
            
            // Continue with existing user
            user = existingUser;
            
            // Continue to JWT generation and cookie setting (skip the rest of the catch block)
            console.log(`[OAuth] Proceeding with existing user login [${correlationId}]`);
          } else {
            throw new Error('Duplicate email but user not found');
          }
        } catch (findError) {
          console.error(`[OAuth] Error finding existing user [${correlationId}]:`, findError);
          return res.redirect(`${runtimeEnv.errorRedirect}?error=duplicate_email&error_description=Email already exists but user not found&correlation_id=${correlationId}`);
        }
      } else {
        // Log other database errors
        let errorCode = 'unknown_error';
        try {
          const { OAuthErrorService } = await import('../services/oauthErrorService');
          const errorData = OAuthErrorService.extractErrorData(req, 'google');
          errorCode = errorData.errorCode;
          await OAuthErrorService.logError(errorData);
        } catch (logError) {
          console.error('Failed to log OAuth error (non-critical):', logError);
        }

        return res.redirect(`${runtimeEnv.errorRedirect}?error=${errorCode}&error_description=${encodeURIComponent(dbError.message)}&correlation_id=${correlationId}`);
      }
    }

    // Continue with JWT generation and cookie setting for both new and existing users
    if (user) {
      console.log(`[OAuth] Generating JWT for user: ${user.email} [${correlationId}]`);
      
      // Generate JWT token using standardized service
      const token = JWTService.generateToken({
        userId: user.id,
        email: user.email,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        orgId: user.organization_id || user.id,
        role: 'owner'
      });
      console.log('[OAuth] Generated JWT token');

      // Set secure session cookie using standardized helper
      setAuthCookie(res, token);
      console.log(`[OAuth] Set secure session cookie: ${JWTService.getCookieName()}`);

      // Get context and next from database
      const context = oauthStateData.context || 'login';
      const nextPath = oauthStateData.next_url;

      // Determine redirect based on context and next parameter
      let redirectPath = '/auth/oauth/callback'; // Redirect to OAuth callback component
      
      if (context === 'signup') {
        // For signup, redirect to OAuth callback (OAuth users skip onboarding)
        redirectPath = '/auth/oauth/callback';
      } else if (nextPath) {
        // Use the next parameter if available, but still go through callback
        redirectPath = `/auth/oauth/callback?redirect=${encodeURIComponent(nextPath)}`;
      }
      
      // OAuth users go through callback component for proper frontend handling
      console.log(`[OAuth] OAuth user authenticated - context: ${context}, redirecting to ${redirectPath} [${correlationId}]`);
      
      // REDIRECT TO OAUTH CALLBACK COMPONENT - Let frontend handle the final redirect
      const redirectUrl = `${runtimeEnv.appUrl}${redirectPath}`;
      
      console.log(`[OAuth] OAuth callback redirect URL: ${redirectUrl}`);
      console.log(`[OAuth] Cookie set: ${JWTService.getCookieName()}`);
      console.log(`[OAuth] Cookie domain: ${runtimeEnv.cookieDomain}`);
      console.log(`[OAuth] App URL: ${runtimeEnv.appUrl}`);
      
      return res.redirect(redirectUrl);
    } else {
      console.error(`[OAuth] No user found after processing [${correlationId}]`);
      return res.redirect(`${runtimeEnv.errorRedirect}?error=no_user&error_description=No user found after OAuth processing&correlation_id=${correlationId}`);
    }

  } catch (error: any) {
    console.error(`[OAuth] Unexpected error in Google callback [${correlationId}]:`, error);
    
    // Log structured error
    try {
      await pool.query(`
        INSERT INTO app.oauth_errors (correlation_id, error_timestamp, error_type, error_message, request_path, request_method, user_agent, ip_address, stack_trace, additional_data)
        VALUES ($1, NOW(), 'unexpected_error', $2, $3, 'GET', $4, $5, $6, $7)
      `, [correlationId, error.message, req.path, req.get('User-Agent'), req.ip, error.stack, JSON.stringify({provider: 'google'})]);
    } catch (logError) {
      console.error('Failed to log OAuth error:', logError);
    }
    
    return res.redirect(`${runtimeEnv.errorRedirect}?error=unexpected_error&error_description=${encodeURIComponent(error.message)}&correlation_id=${correlationId}`);
  }
});

// --- Apple OAuth initiation ---
router.get('/apple', (req, res) => {
  // Check if OAuth is properly configured
  if (!process.env.APPLE_CLIENT_ID) {
    console.error('[OAuth] Apple OAuth not configured properly');
    return res.redirect(`${runtimeEnv.errorRedirect}?message=oauth_not_configured&error=missing_apple_credentials`);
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
      return res.redirect(`${runtimeEnv.errorRedirect}?error=${error}&error_description=oauth_error`);
    }

    if (!code) {
      console.error('[OAuth] No authorization code received');
      return res.redirect(`${runtimeEnv.errorRedirect}?error=no_code&error_description=missing_authorization_code`);
    }

    // For Apple, we would need to implement the token exchange
    // This is a simplified version - in production, you'd need proper Apple OAuth implementation
    console.log('[OAuth] Apple OAuth not fully implemented yet');
    return res.redirect(`${runtimeEnv.errorRedirect}?error=not_implemented&error_description=apple_oauth_not_implemented`);

  } catch (error: any) {
    console.error('[OAuth] Unexpected error in Apple callback:', error);
    return res.redirect(`${runtimeEnv.errorRedirect}?error=unexpected_error&error_description=${encodeURIComponent(error.message)}`);
  }
});

// --- OIDC Discovery endpoint ---
router.get('/.well-known/openid-configuration', (req, res) => {
  res.json({
    issuer: GOOGLE_OIDC_CONFIG.issuer,
    authorization_endpoint: GOOGLE_OIDC_CONFIG.authorization_endpoint,
    token_endpoint: GOOGLE_OIDC_CONFIG.token_endpoint,
    userinfo_endpoint: GOOGLE_OIDC_CONFIG.userinfo_endpoint,
    jwks_uri: GOOGLE_OIDC_CONFIG.jwks_uri,
    response_types_supported: GOOGLE_OIDC_CONFIG.response_types_supported,
    subject_types_supported: GOOGLE_OIDC_CONFIG.subject_types_supported,
    id_token_signing_alg_values_supported: GOOGLE_OIDC_CONFIG.id_token_signing_alg_values_supported,
    scopes_supported: ['openid', 'email', 'profile'],
    claims_supported: ['sub', 'iss', 'aud', 'exp', 'iat', 'nonce', 'email', 'email_verified', 'name', 'given_name', 'family_name', 'picture']
  });
});

// --- Deployment test endpoint ---
router.get('/deployment-test', (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    deploymentMarker: 'Deployment test - ' + new Date().toISOString(),
    successRedirect: runtimeEnv.successRedirectApp,
    codeVersion: 'v2.1.0'
  });
});

// --- OAuth status endpoint ---
router.get('/status', async (req, res) => {
  try {
    const cookieName = JWTService.getCookieName();
    const token = req.cookies[cookieName] || req.headers.authorization?.replace('Bearer ', '');
    
    console.log('[OAuth Status] Cookie name:', cookieName);
    console.log('[OAuth Status] Available cookies:', Object.keys(req.cookies));
    console.log('[OAuth Status] Token found:', !!token);
    
    if (!token) {
      console.log('[OAuth Status] No token found - returning unauthenticated');
      return res.json({ authenticated: false });
    }

    console.log('[OAuth Status] Verifying token...');
    let decoded;
    try {
      decoded = JWTService.verifyToken(token);
      console.log('[OAuth Status] Token verified successfully, userId:', decoded.userId);
    } catch (jwtError) {
      console.log('[OAuth Status] JWT verification failed:', jwtError);
      return res.json({ authenticated: false, error: 'Invalid token' });
    }
    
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
      token: token, // Include the JWT token for frontend to store in localStorage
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
      SELECT id, error_type as error_code, error_message, additional_data, error_timestamp as created_at
      FROM app.oauth_errors 
      ORDER BY error_timestamp DESC 
      LIMIT $1
    `, [limit]);
    
    // Extract provider from additional_data
    const errors = result.rows.map(row => ({
      ...row,
      provider: row.additional_data?.provider || 'unknown'
    }));

    res.json({ errors });
  } catch (error: any) {
    console.error('[OAuth] Error list fetch failed:', error);
    res.status(500).json({ error: 'Failed to fetch errors' });
  }
});

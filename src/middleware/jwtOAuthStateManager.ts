import { Request, Response, NextFunction } from 'express';
import { pool } from '../db/pg';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { runtimeEnv } from '../config/runtimeEnv';

interface OAuthStatePayload {
  state: string;
  nonce: string;
  codeVerifier?: string;
  redirectUri?: string;
  context?: string;
  next?: string;
  iat: number;
  exp: number;
}

interface OAuthState {
  state: string;
  nonce: string;
  codeVerifier?: string;
  redirectUri?: string;
  context?: string;
  next?: string;
  createdAt: Date;
  expiresAt: Date;
}

class JWTOAuthStateManager {
  private static readonly STATE_TTL = 10 * 60 * 1000; // 10 minutes
  private static readonly JWT_SECRET = process.env.JWT_SECRET || 'fallback-jwt-secret-for-development-only';

  /**
   * Generate and store OAuth state using JWT + Database
   */
  static async generateState(req: Request, res: Response, next: NextFunction) {
    try {
      const state = crypto.randomBytes(32).toString('hex');
      const nonce = crypto.randomBytes(16).toString('hex');
      const codeVerifier = crypto.randomBytes(32).toString('base64url');
      
      // Get context and next parameters
      const context = req.query.context as string;
      const nextPath = req.query.next as string;
      const redirectUri = req.query.redirect_uri as string;
      
      // Create JWT payload
      const now = Math.floor(Date.now() / 1000);
      const payload: OAuthStatePayload = {
        state,
        nonce,
        codeVerifier,
        redirectUri: redirectUri || undefined,
        context: context || undefined,
        next: nextPath || undefined,
        iat: now,
        exp: now + (this.STATE_TTL / 1000) // 10 minutes
      };

      // Create JWT token
      const stateToken = jwt.sign(payload, this.JWT_SECRET, { 
        expiresIn: '10m',
        algorithm: 'HS256'
      });

      // Store state in database with expiration
      const expiresAt = new Date(Date.now() + this.STATE_TTL);
      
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
      `, [state, nonce, codeVerifier, redirectUri || null, expiresAt, 'jwt-stateless']);

      // Set JWT state token as httpOnly cookie
      const cookieOpts = runtimeEnv.isProd
        ? { 
            httpOnly: true, 
            secure: true, 
            sameSite: 'none' as const, 
            domain: runtimeEnv.cookieDomain, 
            path: '/', 
            maxAge: this.STATE_TTL // 10 minutes
          }
        : { 
            httpOnly: true, 
            secure: false, 
            sameSite: 'lax' as const, 
            path: '/', 
            maxAge: this.STATE_TTL // 10 minutes
          };

      res.cookie('oauth_state', stateToken, cookieOpts);

      // Return state to client
      res.json({ state, nonce });
    } catch (error) {
      console.error('Error generating OAuth state:', error);
      res.status(500).json({ error: 'Failed to generate OAuth state' });
    }
  }

  /**
   * Validate OAuth state from JWT cookie + Database
   */
  static async validateState(req: Request, res: Response, next: NextFunction) {
    try {
      const { state } = req.query;
      
      if (!state || typeof state !== 'string') {
        return res.status(400).json({ error: 'Missing or invalid state parameter' });
      }

      // Get state token from cookie
      const stateToken = req.cookies.oauth_state;
      
      if (!stateToken) {
        return res.status(400).json({ error: 'Missing OAuth state token' });
      }

      // Verify JWT token
      let payload: OAuthStatePayload;
      try {
        payload = jwt.verify(stateToken, this.JWT_SECRET) as OAuthStatePayload;
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError);
        return res.status(400).json({ error: 'Invalid or expired OAuth state token' });
      }

      // Verify state matches
      if (payload.state !== state) {
        return res.status(400).json({ error: 'State mismatch' });
      }

      // Check database for additional validation
      const dbResult = await pool.query(`
        SELECT state, nonce, code_verifier, redirect_uri, created_at, expires_at, session_id
        FROM app.oauth_states
        WHERE state = $1 AND expires_at > NOW()
      `, [state]);

      if (dbResult.rows.length === 0) {
        return res.status(400).json({ error: 'Invalid or expired OAuth state' });
      }

      // Store validated state info in request
      (req as any).oauthState = {
        state: payload.state,
        nonce: payload.nonce,
        codeVerifier: payload.codeVerifier,
        redirectUri: payload.redirectUri,
        context: payload.context,
        next: payload.next,
        createdAt: new Date(payload.iat * 1000),
        expiresAt: new Date(payload.exp * 1000)
      };
      
      next();
    } catch (error) {
      console.error('Error validating OAuth state:', error);
      res.status(500).json({ error: 'Failed to validate OAuth state' });
    }
  }

  /**
   * Clean up expired states
   */
  static async cleanupExpiredStates() {
    try {
      await pool.query(`
        DELETE FROM app.oauth_states
        WHERE expires_at < NOW()
      `);
    } catch (error) {
      console.error('Error cleaning up expired OAuth states:', error);
    }
  }

  /**
   * Clear OAuth state cookie
   */
  static clearStateCookie(res: Response) {
    const cookieOpts = runtimeEnv.isProd
      ? { 
          httpOnly: true, 
          secure: true, 
          sameSite: 'none' as const, 
          domain: runtimeEnv.cookieDomain, 
          path: '/'
        }
      : { 
          httpOnly: true, 
          secure: false, 
          sameSite: 'lax' as const, 
          path: '/'
        };

    res.clearCookie('oauth_state', cookieOpts);
  }

  /**
   * Create OAuth states table if it doesn't exist
   */
  static async ensureTableExists() {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS app.oauth_states (
          id SERIAL PRIMARY KEY,
          state VARCHAR(64) UNIQUE NOT NULL,
          nonce VARCHAR(32) NOT NULL,
          code_verifier VARCHAR(255),
          redirect_uri TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          expires_at TIMESTAMP NOT NULL,
          session_id VARCHAR(255),
          used_at TIMESTAMP
        )
      `);

      // Create indexes if they don't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON app.oauth_states (state)
      `);
      
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON app.oauth_states (expires_at)
      `);
    } catch (error) {
      console.error('Error creating OAuth states table:', error);
    }
  }
}

export default JWTOAuthStateManager;

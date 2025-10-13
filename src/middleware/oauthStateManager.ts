import { Request, Response, NextFunction } from 'express';
import { pool } from '../db/pg';
import crypto from 'crypto';

interface OAuthState {
  state: string;
  nonce: string;
  codeVerifier?: string;
  redirectUri?: string;
  createdAt: Date;
  expiresAt: Date;
  userId?: string;
}

class OAuthStateManager {
  private static readonly STATE_TTL = 10 * 60 * 1000; // 10 minutes

  /**
   * Generate and store OAuth state
   */
  static async generateState(req: Request, res: Response, next: NextFunction) {
    try {
      const state = crypto.randomBytes(32).toString('hex');
      const nonce = crypto.randomBytes(16).toString('hex');
      const codeVerifier = crypto.randomBytes(32).toString('base64url');
      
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
      `, [state, nonce, codeVerifier, req.query.redirect_uri || null, expiresAt, req.sessionID]);

      // Also store in session as backup
      req.session.oauthState = JSON.stringify({
        state,
        nonce,
        codeVerifier,
        redirectUri: req.query.redirect_uri || null,
        createdAt: new Date(),
        expiresAt
      });

      // Return state to client
      res.json({ state, nonce });
    } catch (error) {
      console.error('Error generating OAuth state:', error);
      res.status(500).json({ error: 'Failed to generate OAuth state' });
    }
  }

  /**
   * Validate OAuth state
   */
  static async validateState(req: Request, res: Response, next: NextFunction) {
    try {
      const { state } = req.query;
      
      if (!state || typeof state !== 'string') {
        return res.status(400).json({ error: 'Missing or invalid state parameter' });
      }

      // Check database first
      const dbResult = await pool.query(`
        SELECT state, nonce, code_verifier, redirect_uri, created_at, expires_at, session_id
        FROM app.oauth_states
        WHERE state = $1 AND expires_at > NOW()
      `, [state]);

      if (dbResult.rows.length === 0) {
        // Check session as backup
        if (!req.session.oauthState) {
          return res.status(400).json({ error: 'Invalid or expired OAuth state' });
        }
        
        const sessionState = JSON.parse(req.session.oauthState);
        if (sessionState.state !== state || new Date() > new Date(sessionState.expiresAt)) {
          return res.status(400).json({ error: 'Invalid or expired OAuth state' });
        }
      }

      // Store validated state info in request
      (req as any).oauthState = dbResult.rows[0] || (req.session.oauthState ? JSON.parse(req.session.oauthState) : null);
      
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
          used_at TIMESTAMP,
          INDEX idx_oauth_states_state (state),
          INDEX idx_oauth_states_expires (expires_at)
        )
      `);
    } catch (error) {
      console.error('Error creating OAuth states table:', error);
    }
  }
}

export default OAuthStateManager;

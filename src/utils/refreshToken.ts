import crypto from 'crypto';
import { pool } from '../db/pg';

/**
 * Refresh token handling with encryption and rotation
 * Implements secure refresh token management
 */

const REFRESH_TOKEN_KEY = process.env.REFRESH_TOKEN_KEY || crypto.randomBytes(32).toString('hex');
const ALGORITHM = 'aes-256-gcm';

export interface RefreshTokenData {
  userId: string;
  tokenId: string;
  createdAt: number;
  expiresAt: number;
}

/**
 * Encrypt refresh token data
 */
export function encryptRefreshToken(data: RefreshTokenData): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipher(ALGORITHM, REFRESH_TOKEN_KEY);
  cipher.setAAD(Buffer.from('refresh-token', 'utf8'));
  
  let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  // Combine IV, auth tag, and encrypted data
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

/**
 * Decrypt refresh token data
 */
export function decryptRefreshToken(encryptedToken: string): RefreshTokenData | null {
  try {
    const parts = encryptedToken.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid token format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];
    
    const decipher = crypto.createDecipher(ALGORITHM, REFRESH_TOKEN_KEY);
    decipher.setAAD(Buffer.from('refresh-token', 'utf8'));
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted) as RefreshTokenData;
  } catch (error) {
    console.error('Failed to decrypt refresh token:', error);
    return null;
  }
}

/**
 * Generate a new refresh token
 */
export function generateRefreshToken(userId: string, expiresInDays: number = 30): string {
  const tokenId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = now + (expiresInDays * 24 * 60 * 60 * 1000);
  
  const tokenData: RefreshTokenData = {
    userId,
    tokenId,
    createdAt: now,
    expiresAt
  };
  
  return encryptRefreshToken(tokenData);
}

/**
 * Validate refresh token
 */
export function validateRefreshToken(encryptedToken: string): RefreshTokenData | null {
  const tokenData = decryptRefreshToken(encryptedToken);
  
  if (!tokenData) {
    return null;
  }
  
  // Check expiration
  if (Date.now() > tokenData.expiresAt) {
    return null;
  }
  
  return tokenData;
}

/**
 * Store refresh token in database
 */
export async function storeRefreshToken(
  userId: string, 
  encryptedToken: string, 
  accessToken: string,
  expiresAt: Date
): Promise<void> {
  const tokenData = decryptRefreshToken(encryptedToken);
  if (!tokenData) {
    throw new Error('Invalid refresh token');
  }
  
  await pool.query(`
    INSERT INTO app.refresh_tokens (
      id, user_id, token_encrypted, access_token_hash, 
      expires_at, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    ON CONFLICT (id) DO UPDATE SET
      token_encrypted = EXCLUDED.token_encrypted,
      access_token_hash = EXCLUDED.access_token_hash,
      expires_at = EXCLUDED.expires_at,
      updated_at = NOW()
  `, [
    tokenData.tokenId,
    userId,
    encryptedToken,
    crypto.createHash('sha256').update(accessToken).digest('hex'),
    expiresAt
  ]);
}

/**
 * Rotate refresh token (invalidate old, create new)
 */
export async function rotateRefreshToken(
  oldEncryptedToken: string,
  userId: string,
  newAccessToken: string
): Promise<string> {
  const oldTokenData = validateRefreshToken(oldEncryptedToken);
  if (!oldTokenData) {
    throw new Error('Invalid refresh token');
  }
  
  // Revoke old token
  await pool.query(`
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE id = $1 AND user_id = $2
  `, [oldTokenData.tokenId, userId]);
  
  // Generate new refresh token
  const newEncryptedToken = generateRefreshToken(userId);
  const newTokenData = decryptRefreshToken(newEncryptedToken);
  if (!newTokenData) {
    throw new Error('Failed to generate new refresh token');
  }
  
  // Store new token
  await storeRefreshToken(
    userId, 
    newEncryptedToken, 
    newAccessToken,
    new Date(newTokenData.expiresAt)
  );
  
  return newEncryptedToken;
}

/**
 * Revoke refresh token
 */
export async function revokeRefreshToken(encryptedToken: string): Promise<void> {
  const tokenData = decryptRefreshToken(encryptedToken);
  if (!tokenData) {
    return; // Already invalid
  }
  
  await pool.query(`
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE id = $1
  `, [tokenData.tokenId]);
}

/**
 * Revoke all refresh tokens for a user
 */
export async function revokeAllUserRefreshTokens(userId: string): Promise<void> {
  await pool.query(`
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE user_id = $1 AND revoked_at IS NULL
  `, [userId]);
}

/**
 * Clean up expired refresh tokens
 */
export async function cleanupExpiredRefreshTokens(): Promise<number> {
  const result = await pool.query(`
    UPDATE app.refresh_tokens 
    SET revoked_at = NOW(), updated_at = NOW()
    WHERE expires_at < NOW() AND revoked_at IS NULL
  `);
  
  return result.rowCount || 0;
}

/**
 * Get active refresh tokens for a user (last 3)
 */
export async function getUserActiveRefreshTokens(userId: string): Promise<any[]> {
  const result = await pool.query(`
    SELECT id, created_at, expires_at, last_used_at
    FROM app.refresh_tokens 
    WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 3
  `, [userId]);
  
  return result.rows;
}

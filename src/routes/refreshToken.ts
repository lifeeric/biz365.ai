import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pg';
import { runtimeEnv } from '../config/runtimeEnv';
import { env } from '../config/env';
import { 
  validateRefreshToken, 
  rotateRefreshToken, 
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
  getUserActiveRefreshTokens,
  cleanupExpiredRefreshTokens
} from '../utils/refreshToken';

const router = Router();

/**
 * POST /api/refresh-token - Refresh access token using refresh token
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refresh_token } = req.body;
    
    if (!refresh_token) {
      return res.status(400).json({
        error: 'Refresh token required',
        code: 'MISSING_REFRESH_TOKEN'
      });
    }
    
    // Validate refresh token
    const tokenData = validateRefreshToken(refresh_token);
    if (!tokenData) {
      return res.status(401).json({
        error: 'Invalid or expired refresh token',
        code: 'INVALID_REFRESH_TOKEN'
      });
    }
    
    // Check if token exists in database and is not revoked
    const tokenResult = await pool.query(`
      SELECT rt.*, u.id, u.email, u.first_name, u.last_name, u.organization_id
      FROM app.refresh_tokens rt
      JOIN app.users u ON rt.user_id = u.id
      WHERE rt.id = $1 AND rt.revoked_at IS NULL AND rt.expires_at > NOW()
    `, [tokenData.tokenId]);
    
    if (tokenResult.rows.length === 0) {
      return res.status(401).json({
        error: 'Refresh token not found or revoked',
        code: 'REFRESH_TOKEN_NOT_FOUND'
      });
    }
    
    const user = tokenResult.rows[0];
    
    // Generate new access token
    const newAccessToken = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        orgId: user.organization_id || user.id,
        role: 'owner'
      },
      env.jwtSecret as jwt.Secret,
      { expiresIn: env.jwtExpiresIn as any }
    );
    
    // Rotate refresh token (invalidate old, create new)
    const newRefreshToken = await rotateRefreshToken(
      refresh_token,
      user.id,
      newAccessToken
    );
    
    // Update last used timestamp
    await pool.query(`
      UPDATE app.refresh_tokens 
      SET last_used_at = NOW(), updated_at = NOW()
      WHERE id = $1
    `, [tokenData.tokenId]);
    
    res.json({
      success: true,
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
      token_type: 'Bearer',
      expires_in: 7 * 24 * 60 * 60 // 7 days
    });
    
  } catch (error: any) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      error: 'Failed to refresh token',
      code: 'REFRESH_TOKEN_ERROR'
    });
  }
});

/**
 * POST /api/refresh-token/revoke - Revoke a specific refresh token
 */
router.post('/revoke', async (req: Request, res: Response) => {
  try {
    const { refresh_token } = req.body;
    
    if (!refresh_token) {
      return res.status(400).json({
        error: 'Refresh token required',
        code: 'MISSING_REFRESH_TOKEN'
      });
    }
    
    await revokeRefreshToken(refresh_token);
    
    res.json({
      success: true,
      message: 'Refresh token revoked successfully'
    });
    
  } catch (error: any) {
    console.error('Revoke refresh token error:', error);
    res.status(500).json({
      error: 'Failed to revoke refresh token',
      code: 'REVOKE_TOKEN_ERROR'
    });
  }
});

/**
 * POST /api/refresh-token/revoke-all - Revoke all refresh tokens for a user
 */
router.post('/revoke-all', async (req: Request, res: Response) => {
  try {
    const { user_id } = req.body;
    
    if (!user_id) {
      return res.status(400).json({
        error: 'User ID required',
        code: 'MISSING_USER_ID'
      });
    }
    
    const revokedCount = await revokeAllUserRefreshTokens(user_id);
    
    res.json({
      success: true,
      message: `Revoked ${revokedCount} refresh tokens`,
      revoked_count: revokedCount
    });
    
  } catch (error: any) {
    console.error('Revoke all refresh tokens error:', error);
    res.status(500).json({
      error: 'Failed to revoke all refresh tokens',
      code: 'REVOKE_ALL_TOKENS_ERROR'
    });
  }
});

/**
 * GET /api/refresh-token/active - Get active refresh tokens for a user
 */
router.get('/active', async (req: Request, res: Response) => {
  try {
    const { user_id } = req.query;
    
    if (!user_id) {
      return res.status(400).json({
        error: 'User ID required',
        code: 'MISSING_USER_ID'
      });
    }
    
    const activeTokens = await getUserActiveRefreshTokens(user_id as string);
    
    res.json({
      success: true,
      tokens: activeTokens.map(token => ({
        id: token.id,
        created_at: token.created_at,
        expires_at: token.expires_at,
        last_used_at: token.last_used_at
      }))
    });
    
  } catch (error: any) {
    console.error('Get active refresh tokens error:', error);
    res.status(500).json({
      error: 'Failed to get active refresh tokens',
      code: 'GET_ACTIVE_TOKENS_ERROR'
    });
  }
});

/**
 * POST /api/refresh-token/cleanup - Clean up expired refresh tokens (admin only)
 */
router.post('/cleanup', async (req: Request, res: Response) => {
  try {
    const cleanedCount = await cleanupExpiredRefreshTokens();
    
    res.json({
      success: true,
      message: `Cleaned up ${cleanedCount} expired refresh tokens`,
      cleaned_count: cleanedCount
    });
    
  } catch (error: any) {
    console.error('Cleanup expired refresh tokens error:', error);
    res.status(500).json({
      error: 'Failed to cleanup expired refresh tokens',
      code: 'CLEANUP_TOKENS_ERROR'
    });
  }
});

export default router;

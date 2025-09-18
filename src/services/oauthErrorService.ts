import { pool } from '../db/pg';
import { Request } from 'express';

export interface OAuthErrorData {
  provider: 'google' | 'apple';
  errorCode: string;
  errorDescription?: string;
  errorUri?: string;
  state?: string;
  clientIp?: string;
  userAgent?: string;
  requestParams?: any;
  responseData?: any;
  userId?: string;
  organizationId?: string;
}

export class OAuthErrorService {
  /**
   * Log an OAuth error to the database
   */
  static async logError(errorData: OAuthErrorData): Promise<string> {
    try {
      const result = await pool.query(`
        INSERT INTO app.oauth_errors (
          provider,
          error_code,
          error_description,
          error_uri,
          state,
          client_ip,
          user_agent,
          request_params,
          response_data,
          user_id,
          organization_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id
      `, [
        errorData.provider,
        errorData.errorCode,
        errorData.errorDescription,
        errorData.errorUri,
        errorData.state,
        errorData.clientIp,
        errorData.userAgent,
        errorData.requestParams ? JSON.stringify(errorData.requestParams) : null,
        errorData.responseData ? JSON.stringify(errorData.responseData) : null,
        errorData.userId,
        errorData.organizationId
      ]);

      const errorId = result.rows[0].id;
      console.error(`OAuth Error logged: ${errorId} - ${errorData.provider}:${errorData.errorCode}`);
      return errorId;
    } catch (error) {
      console.error('Failed to log OAuth error:', error);
      return '';
    }
  }

  /**
   * Extract error data from request
   */
  static extractErrorData(req: Request, provider: 'google' | 'apple'): OAuthErrorData {
    const query = req.query;
    const clientIp = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    const userAgent = req.get('User-Agent');

    return {
      provider,
      errorCode: query.error as string || 'unknown_error',
      errorDescription: query.error_description as string,
      errorUri: query.error_uri as string,
      state: query.state as string,
      clientIp,
      userAgent,
      requestParams: {
        query: req.query,
        headers: {
          'user-agent': userAgent,
          'x-forwarded-for': req.get('X-Forwarded-For'),
          'x-real-ip': req.get('X-Real-IP')
        }
      }
    };
  }

  /**
   * Get error details by ID
   */
  static async getErrorById(errorId: string) {
    try {
      const result = await pool.query(`
        SELECT 
          oe.*,
          u.email as user_email,
          o.name as organization_name
        FROM app.oauth_errors oe
        LEFT JOIN app.users u ON u.id = oe.user_id
        LEFT JOIN app.organizations o ON o.id = oe.organization_id
        WHERE oe.id = $1
      `, [errorId]);

      return result.rows[0] || null;
    } catch (error) {
      console.error('Failed to get OAuth error:', error);
      return null;
    }
  }

  /**
   * Get recent errors for monitoring
   */
  static async getRecentErrors(limit: number = 50) {
    try {
      const result = await pool.query(`
        SELECT 
          oe.*,
          u.email as user_email,
          o.name as organization_name
        FROM app.oauth_errors oe
        LEFT JOIN app.users u ON u.id = oe.user_id
        LEFT JOIN app.organizations o ON o.id = oe.organization_id
        ORDER BY oe.created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      console.error('Failed to get recent OAuth errors:', error);
      return [];
    }
  }

  /**
   * Mark error as resolved
   */
  static async resolveError(errorId: string, resolvedBy: string, notes?: string) {
    try {
      await pool.query(`
        UPDATE app.oauth_errors 
        SET 
          resolved = true,
          resolved_at = NOW(),
          resolved_by = $2,
          resolution_notes = $3,
          updated_at = NOW()
        WHERE id = $1
      `, [errorId, resolvedBy, notes]);

      console.log(`OAuth Error resolved: ${errorId} by ${resolvedBy}`);
    } catch (error) {
      console.error('Failed to resolve OAuth error:', error);
    }
  }

  /**
   * Get error statistics
   */
  static async getErrorStats(days: number = 7) {
    try {
      const result = await pool.query(`
        SELECT 
          provider,
          error_code,
          COUNT(*) as count,
          COUNT(*) FILTER (WHERE resolved = true) as resolved_count,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '${days} days') as recent_count
        FROM app.oauth_errors
        WHERE created_at > NOW() - INTERVAL '${days} days'
        GROUP BY provider, error_code
        ORDER BY count DESC
      `);

      return result.rows;
    } catch (error) {
      console.error('Failed to get OAuth error stats:', error);
      return [];
    }
  }
}

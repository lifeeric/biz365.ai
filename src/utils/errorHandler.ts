import { Request, Response } from 'express';
import { pool } from '../db/pg';
import crypto from 'crypto';

/**
 * OAuth Error Types
 */
export enum OAuthErrorType {
  STATE_MISMATCH = 'state_mismatch',
  NONCE_MISMATCH = 'nonce_mismatch',
  INVALID_GRANT = 'invalid_grant',
  REDIRECT_URI_MISMATCH = 'redirect_uri_mismatch',
  TOKEN_EXCHANGE_FAILED = 'token_exchange_failed',
  OIDC_VALIDATION_FAILED = 'oidc_validation_failed',
  MISSING_CODE_VERIFIER = 'missing_code_verifier',
  INVALID_REFRESH_TOKEN = 'invalid_refresh_token',
  REFRESH_TOKEN_NOT_FOUND = 'refresh_token_not_found',
  USER_NOT_FOUND = 'user_not_found',
  ORGANIZATION_ERROR = 'organization_error',
  DATABASE_ERROR = 'database_error',
  SERVER_ERROR = 'server_error'
}

/**
 * Error context interface
 */
export interface ErrorContext {
  correlationId: string;
  timestamp: Date;
  userId?: string;
  sessionId?: string;
  userAgent?: string;
  ipAddress?: string;
  requestPath?: string;
  requestMethod?: string;
  errorType: OAuthErrorType;
  errorMessage: string;
  stackTrace?: string;
  additionalData?: Record<string, any>;
}

/**
 * Generate correlation ID for request tracking
 */
export function generateCorrelationId(): string {
  return crypto.randomUUID();
}

/**
 * Extract client information from request
 */
export function extractClientInfo(req: Request): Partial<ErrorContext> {
  return {
    userAgent: req.get('User-Agent'),
    ipAddress: req.ip || req.connection.remoteAddress,
    requestPath: req.path,
    requestMethod: req.method,
    sessionId: req.sessionID
  };
}

/**
 * Log error to database with structured data
 */
export async function logOAuthError(context: ErrorContext): Promise<string> {
  try {
    const result = await pool.query(`
      INSERT INTO app.oauth_errors (
        correlation_id, timestamp, user_id, session_id, user_agent, 
        ip_address, request_path, request_method, error_type, 
        error_message, stack_trace, additional_data, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
      RETURNING id
    `, [
      context.correlationId,
      context.timestamp,
      context.userId,
      context.sessionId,
      context.userAgent,
      context.ipAddress,
      context.requestPath,
      context.requestMethod,
      context.errorType,
      context.errorMessage,
      context.stackTrace,
      context.additionalData ? JSON.stringify(context.additionalData) : null
    ]);
    
    return result.rows[0].id;
  } catch (error) {
    console.error('Failed to log OAuth error to database:', error);
    return 'logging-failed';
  }
}

/**
 * Create structured error response
 */
export function createErrorResponse(
  errorType: OAuthErrorType,
  message: string,
  correlationId: string,
  additionalData?: Record<string, any>
) {
  return {
    error: errorType,
    error_description: message,
    correlation_id: correlationId,
    timestamp: new Date().toISOString(),
    ...additionalData
  };
}

/**
 * OAuth error handler middleware
 */
export function oauthErrorHandler(error: any, req: Request, res: Response, next: any) {
  const correlationId = generateCorrelationId();
  const clientInfo = extractClientInfo(req);
  
  // Determine error type
  let errorType: OAuthErrorType = OAuthErrorType.SERVER_ERROR;
  let errorMessage = error.message || 'Unknown error occurred';
  
  if (error.message?.includes('state_mismatch')) {
    errorType = OAuthErrorType.STATE_MISMATCH;
  } else if (error.message?.includes('nonce_mismatch')) {
    errorType = OAuthErrorType.NONCE_MISMATCH;
  } else if (error.message?.includes('invalid_grant')) {
    errorType = OAuthErrorType.INVALID_GRANT;
  } else if (error.message?.includes('redirect_uri_mismatch')) {
    errorType = OAuthErrorType.REDIRECT_URI_MISMATCH;
  } else if (error.message?.includes('token_exchange_failed')) {
    errorType = OAuthErrorType.TOKEN_EXCHANGE_FAILED;
  } else if (error.message?.includes('oidc_validation_failed')) {
    errorType = OAuthErrorType.OIDC_VALIDATION_FAILED;
  } else if (error.message?.includes('missing_code_verifier')) {
    errorType = OAuthErrorType.MISSING_CODE_VERIFIER;
  } else if (error.message?.includes('invalid_refresh_token')) {
    errorType = OAuthErrorType.INVALID_REFRESH_TOKEN;
  } else if (error.message?.includes('user_not_found')) {
    errorType = OAuthErrorType.USER_NOT_FOUND;
  } else if (error.message?.includes('organization_error')) {
    errorType = OAuthErrorType.ORGANIZATION_ERROR;
  } else if (error.message?.includes('database_error')) {
    errorType = OAuthErrorType.DATABASE_ERROR;
  }
  
  // Create error context
  const errorContext: ErrorContext = {
    correlationId,
    timestamp: new Date(),
    errorType,
    errorMessage,
    stackTrace: error.stack,
    additionalData: {
      originalError: error.name,
      ...clientInfo
    }
  };
  
  // Log error (non-blocking)
  logOAuthError(errorContext).catch(console.error);
  
  // Create error response
  const errorResponse = createErrorResponse(
    errorType,
    errorMessage,
    correlationId,
    { request_id: correlationId }
  );
  
  // Send error response
  res.status(500).json(errorResponse);
}

/**
 * Normalize OAuth errors to standard format
 */
export function normalizeOAuthError(error: any, context: Partial<ErrorContext> = {}): {
  type: OAuthErrorType;
  message: string;
  correlationId: string;
} {
  const correlationId = context.correlationId || generateCorrelationId();
  
  let type: OAuthErrorType = OAuthErrorType.SERVER_ERROR;
  let message = error.message || 'Unknown error occurred';
  
  // Normalize common OAuth errors
  if (error.message?.includes('state_mismatch') || error.message?.includes('Invalid state parameter')) {
    type = OAuthErrorType.STATE_MISMATCH;
    message = 'Invalid state parameter - possible CSRF attack';
  } else if (error.message?.includes('nonce_mismatch') || error.message?.includes('Nonce mismatch')) {
    type = OAuthErrorType.NONCE_MISMATCH;
    message = 'Nonce mismatch - possible replay attack';
  } else if (error.message?.includes('invalid_grant') || error.message?.includes('Authorization code is invalid')) {
    type = OAuthErrorType.INVALID_GRANT;
    message = 'Authorization code is invalid or expired';
  } else if (error.message?.includes('redirect_uri_mismatch') || error.message?.includes('Redirect URI does not match')) {
    type = OAuthErrorType.REDIRECT_URI_MISMATCH;
    message = 'Redirect URI does not match registered URI';
  } else if (error.message?.includes('token_exchange_failed') || error.message?.includes('Token exchange failed')) {
    type = OAuthErrorType.TOKEN_EXCHANGE_FAILED;
    message = 'Failed to exchange authorization code for tokens';
  } else if (error.message?.includes('oidc_validation_failed') || error.message?.includes('ID token validation failed')) {
    type = OAuthErrorType.OIDC_VALIDATION_FAILED;
    message = 'ID token validation failed';
  } else if (error.message?.includes('missing_code_verifier') || error.message?.includes('PKCE code verifier not found')) {
    type = OAuthErrorType.MISSING_CODE_VERIFIER;
    message = 'PKCE code verifier not found in session';
  } else if (error.message?.includes('invalid_refresh_token') || error.message?.includes('Invalid or expired refresh token')) {
    type = OAuthErrorType.INVALID_REFRESH_TOKEN;
    message = 'Invalid or expired refresh token';
  } else if (error.message?.includes('user_not_found') || error.message?.includes('User not found')) {
    type = OAuthErrorType.USER_NOT_FOUND;
    message = 'User not found or account deleted';
  } else if (error.message?.includes('organization_error') || error.message?.includes('Organization error')) {
    type = OAuthErrorType.ORGANIZATION_ERROR;
    message = 'Failed to handle organization logic';
  } else if (error.message?.includes('database_error') || error.message?.includes('Database error')) {
    type = OAuthErrorType.DATABASE_ERROR;
    message = 'Database operation failed';
  }
  
  return { type, message, correlationId };
}

/**
 * Get error statistics for monitoring
 */
export async function getErrorStatistics(hours: number = 24): Promise<{
  total_errors: number;
  errors_by_type: Record<string, number>;
  errors_by_hour: Array<{ hour: string; count: number }>;
  top_errors: Array<{ error_type: string; count: number; last_occurrence: Date }>;
}> {
  try {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    // Total errors
    const totalResult = await pool.query(`
      SELECT COUNT(*) as total
      FROM app.oauth_errors 
      WHERE timestamp >= $1
    `, [since]);
    
    // Errors by type
    const typeResult = await pool.query(`
      SELECT error_type, COUNT(*) as count
      FROM app.oauth_errors 
      WHERE timestamp >= $1
      GROUP BY error_type
      ORDER BY count DESC
    `, [since]);
    
    // Errors by hour
    const hourResult = await pool.query(`
      SELECT 
        DATE_TRUNC('hour', timestamp) as hour,
        COUNT(*) as count
      FROM app.oauth_errors 
      WHERE timestamp >= $1
      GROUP BY DATE_TRUNC('hour', timestamp)
      ORDER BY hour DESC
    `, [since]);
    
    // Top errors
    const topResult = await pool.query(`
      SELECT 
        error_type,
        COUNT(*) as count,
        MAX(timestamp) as last_occurrence
      FROM app.oauth_errors 
      WHERE timestamp >= $1
      GROUP BY error_type
      ORDER BY count DESC
      LIMIT 10
    `, [since]);
    
    return {
      total_errors: parseInt(totalResult.rows[0]?.total || '0'),
      errors_by_type: typeResult.rows.reduce((acc, row) => {
        acc[row.error_type] = parseInt(row.count);
        return acc;
      }, {} as Record<string, number>),
      errors_by_hour: hourResult.rows.map(row => ({
        hour: row.hour.toISOString(),
        count: parseInt(row.count)
      })),
      top_errors: topResult.rows.map(row => ({
        error_type: row.error_type,
        count: parseInt(row.count),
        last_occurrence: row.last_occurrence
      }))
    };
  } catch (error) {
    console.error('Failed to get error statistics:', error);
    return {
      total_errors: 0,
      errors_by_type: {},
      errors_by_hour: [],
      top_errors: []
    };
  }
}

/**
 * Clean up old error logs
 */
export async function cleanupOldErrorLogs(days: number = 30): Promise<number> {
  try {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const result = await pool.query(`
      DELETE FROM app.oauth_errors 
      WHERE timestamp < $1
    `, [cutoff]);
    
    return result.rowCount || 0;
  } catch (error) {
    console.error('Failed to cleanup old error logs:', error);
    return 0;
  }
}

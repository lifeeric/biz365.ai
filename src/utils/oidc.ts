import jwt from 'jsonwebtoken';
import crypto from 'crypto';

/**
 * OIDC (OpenID Connect) validation utilities
 * Implements OIDC Core 1.0 specification
 */

export interface OIDCConfig {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  jwks_uri: string;
  response_types_supported: string[];
  subject_types_supported: string[];
  id_token_signing_alg_values_supported: string[];
}

export interface JWK {
  kty: string;
  use: string;
  kid: string;
  x5t: string;
  n: string;
  e: string;
  x5c: string[];
}

export interface JWKSet {
  keys: JWK[];
}

export interface IDTokenPayload {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  iat: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

/**
 * Google OIDC configuration
 */
export const GOOGLE_OIDC_CONFIG: OIDCConfig = {
  issuer: 'https://accounts.google.com',
  authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint: 'https://oauth2.googleapis.com/token',
  userinfo_endpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
  jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
  response_types_supported: ['code'],
  subject_types_supported: ['public'],
  id_token_signing_alg_values_supported: ['RS256']
};

/**
 * Fetch Google's JWKS (JSON Web Key Set)
 */
export async function fetchGoogleJWKS(): Promise<JWKSet> {
  const response = await fetch(GOOGLE_OIDC_CONFIG.jwks_uri);
  if (!response.ok) {
    throw new Error(`Failed to fetch JWKS: ${response.statusText}`);
  }
  return response.json() as Promise<JWKSet>;
}

/**
 * Convert JWK to PEM format for verification
 */
export function jwkToPem(jwk: JWK): string {
  // Convert base64url to base64
  const n = jwk.n.replace(/-/g, '+').replace(/_/g, '/');
  const e = jwk.e.replace(/-/g, '+').replace(/_/g, '/');
  
  // Add padding if needed
  const nPadded = n + '='.repeat((4 - n.length % 4) % 4);
  const ePadded = e + '='.repeat((4 - e.length % 4) % 4);
  
  // Create JWK object for Node.js crypto
  const jwkObject = {
    kty: jwk.kty,
    n: nPadded,
    e: ePadded,
    use: jwk.use,
    kid: jwk.kid
  };
  
  // Convert to PEM format
  const publicKey = crypto.createPublicKey({
    key: jwkObject,
    format: 'jwk'
  });
  
  return publicKey.export({ type: 'spki', format: 'pem' }) as string;
}

/**
 * Verify ID token signature using Google's JWKS
 */
export async function verifyIDTokenSignature(idToken: string): Promise<IDTokenPayload> {
  // Decode header to get key ID
  const [headerB64, payloadB64, signatureB64] = idToken.split('.');
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString());
  
  if (!header.kid) {
    throw new Error('ID token missing key ID');
  }
  
  // Fetch JWKS
  const jwks = await fetchGoogleJWKS();
  const jwk = jwks.keys.find(key => key.kid === header.kid);
  
  if (!jwk) {
    throw new Error(`Key ID ${header.kid} not found in JWKS`);
  }
  
  // Convert JWK to PEM
  const publicKeyPem = jwkToPem(jwk);
  
  // Verify signature
  const payload = jwt.verify(idToken, publicKeyPem, {
    algorithms: ['RS256'],
    issuer: GOOGLE_OIDC_CONFIG.issuer
  }) as IDTokenPayload;
  
  return payload;
}

/**
 * Validate ID token claims
 */
export function validateIDTokenClaims(
  payload: IDTokenPayload,
  expectedAudience: string,
  expectedNonce?: string,
  maxAge?: number
): void {
  const now = Math.floor(Date.now() / 1000);
  
  // Check issuer
  if (payload.iss !== GOOGLE_OIDC_CONFIG.issuer) {
    throw new Error(`Invalid issuer: ${payload.iss}`);
  }
  
  // Check audience
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(expectedAudience)) {
    throw new Error(`Invalid audience: ${payload.aud}`);
  }
  
  // Check expiration
  if (payload.exp <= now) {
    throw new Error('ID token has expired');
  }
  
  // Check issued at (not too old)
  if (payload.iat > now + 60) { // Allow 1 minute clock skew
    throw new Error('ID token issued in the future');
  }
  
  // Check nonce if provided
  if (expectedNonce && payload.nonce !== expectedNonce) {
    throw new Error('Nonce mismatch');
  }
  
  // Check max age if provided
  if (maxAge && (now - payload.iat) > maxAge) {
    throw new Error('ID token too old');
  }
}

/**
 * Complete ID token validation
 */
export async function validateIDToken(
  idToken: string,
  expectedAudience: string,
  expectedNonce?: string,
  maxAge?: number
): Promise<IDTokenPayload> {
  // Verify signature
  const payload = await verifyIDTokenSignature(idToken);
  
  // Validate claims
  validateIDTokenClaims(payload, expectedAudience, expectedNonce, maxAge);
  
  return payload;
}

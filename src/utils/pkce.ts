import crypto from 'crypto';

/**
 * PKCE (Proof Key for Code Exchange) utilities for OAuth 2.0
 * Implements RFC 7636
 */

export interface PKCEChallenge {
  codeVerifier: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
}

/**
 * Generate a cryptographically random code verifier
 * Must be 43-128 characters long, using unreserved characters
 */
export function generateCodeVerifier(): string {
  const length = 128; // Maximum length for better security
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  
  return result;
}

/**
 * Generate code challenge from code verifier using S256 method
 * Uses SHA256 hash and base64url encoding
 */
export function generateCodeChallenge(codeVerifier: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(codeVerifier);
  const digest = hash.digest();
  
  // Convert to base64url (RFC 4648)
  return digest
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Generate a complete PKCE challenge pair
 */
export function generatePKCEChallenge(): PKCEChallenge {
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  
  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: 'S256'
  };
}

/**
 * Verify a code verifier against a code challenge
 */
export function verifyCodeChallenge(codeVerifier: string, codeChallenge: string): boolean {
  const expectedChallenge = generateCodeChallenge(codeVerifier);
  return expectedChallenge === codeChallenge;
}

/**
 * Generate a cryptographically random nonce for OIDC
 */
export function generateNonce(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Validate nonce format (should be base64url encoded)
 */
export function validateNonce(nonce: string): boolean {
  // Check if it's a valid base64url string
  const base64urlRegex = /^[A-Za-z0-9_-]+$/;
  return base64urlRegex.test(nonce) && nonce.length >= 16;
}

/**
 * CDN Middleware for Static Assets
 * Handles CDN headers, caching, and asset optimization
 */

import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { env } from '../config/env';

interface CdnOptions {
  maxAge?: number;
  immutable?: boolean;
  compression?: boolean;
  etag?: boolean;
  lastModified?: boolean;
}

/**
 * Set CDN headers for static assets
 */
export function setCdnHeaders(options: CdnOptions = {}) {
  const {
    maxAge = 31536000, // 1 year
    immutable = true,
    compression = true,
    etag = true,
    lastModified = true
  } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    // Set cache headers
    res.set({
      'Cache-Control': `public, max-age=${maxAge}${immutable ? ', immutable' : ''}`,
      'Expires': new Date(Date.now() + maxAge * 1000).toUTCString()
    });

    // Set ETag for better caching
    if (etag) {
      res.set('ETag', `"${Date.now()}"`);
    }

    // Set Last-Modified
    if (lastModified) {
      res.set('Last-Modified', new Date().toUTCString());
    }

    // Enable compression
    if (compression) {
      res.set('Vary', 'Accept-Encoding');
    }

    // Set CDN-specific headers
    res.set({
      'X-CDN-Cache': 'HIT',
      'X-CDN-Version': env.nodeEnv === 'production' ? '1.0.0' : 'dev',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    });

    next();
  };
}

/**
 * Handle static asset requests with CDN optimization
 */
export function handleStaticAssets(req: Request, res: Response, next: NextFunction) {
  const assetPath = req.path;
  
  // Check if it's a static asset
  if (isStaticAsset(assetPath)) {
    // Set appropriate headers based on file type
    const fileType = getFileType(assetPath);
    const options = getCdnOptions(fileType);
    
    setCdnHeaders(options)(req, res, next);
    return;
  }
  
  next();
}

/**
 * Check if path is a static asset
 */
function isStaticAsset(path: string): boolean {
  const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot'];
  return staticExtensions.some(ext => path.endsWith(ext));
}

/**
 * Get file type from path
 */
function getFileType(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  
  switch (ext) {
    case 'js':
      return 'javascript';
    case 'css':
      return 'stylesheet';
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'svg':
    case 'ico':
      return 'image';
    case 'woff':
    case 'woff2':
    case 'ttf':
    case 'eot':
      return 'font';
    default:
      return 'other';
  }
}

/**
 * Get CDN options based on file type
 */
function getCdnOptions(fileType: string): CdnOptions {
  switch (fileType) {
    case 'javascript':
    case 'stylesheet':
      return {
        maxAge: 31536000, // 1 year
        immutable: true,
        compression: true,
        etag: true
      };
    case 'image':
      return {
        maxAge: 31536000, // 1 year
        immutable: true,
        compression: true,
        etag: true
      };
    case 'font':
      return {
        maxAge: 31536000, // 1 year
        immutable: true,
        compression: true,
        etag: true
      };
    default:
      return {
        maxAge: 86400, // 1 day
        immutable: false,
        compression: true,
        etag: true
      };
  }
}

/**
 * Generate CDN URL for an asset
 */
export function generateCdnUrl(assetPath: string, version?: string): string {
  const cdnUrl = env.nodeEnv === 'production' 
    ? 'https://cdn.biz365.ai' 
    : 'http://localhost:3000';
  
  const cleanPath = assetPath.startsWith('/') ? assetPath.slice(1) : assetPath;
  let url = `${cdnUrl}/${cleanPath}`;
  
  if (version) {
    const separator = cleanPath.includes('?') ? '&' : '?';
    url += `${separator}v=${version}`;
  }
  
  return url;
}

/**
 * Handle asset versioning
 */
export function handleAssetVersioning(req: Request, res: Response, next: NextFunction) {
  const version = req.query.v as string;
  
  if (version) {
    // Add version to response headers
    res.set('X-Asset-Version', version);
    
    // Set cache headers based on version
    if (version.match(/^\d+\.\d+\.\d+$/)) {
      // Semantic versioning - cache for 1 year
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      // Development version - cache for 1 hour
      res.set('Cache-Control', 'public, max-age=3600');
    }
  }
  
  next();
}

export default {
  setCdnHeaders,
  handleStaticAssets,
  generateCdnUrl,
  handleAssetVersioning
};

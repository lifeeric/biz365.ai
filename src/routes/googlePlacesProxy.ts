import { Router, Request, Response } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Proxy endpoint for Google Places API to bypass referrer restrictions
 * POST /api/google-places/search
 */
router.post('/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      return res.status(400).json({ 
        error: 'Query is required and must be at least 2 characters long' 
      });
    }

    if (!runtimeEnv.googleMapsApiKey) {
      return res.status(500).json({ 
        error: 'Google Maps API key not configured' 
      });
    }

    console.log('Proxying Google Places search for:', query);

    // Use a more robust approach with proper headers and user agent
    const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=establishment&key=${runtimeEnv.googleMapsApiKey}`;
    
    const response = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Cache-Control': 'max-age=0'
      },
      // Add timeout and retry logic
      signal: AbortSignal.timeout(10000) // 10 second timeout
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Google Places API error:', response.status, errorText);
      throw new Error(`Google Places API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json() as any;
    console.log('Google Places API response:', { status: data.status, resultCount: data.results?.length || 0 });

    if (data.status === 'REQUEST_DENIED') {
      console.error('Google Places API REQUEST_DENIED - API key restrictions issue');
      // Return a more helpful error message
      return res.status(403).json({
        error: 'Google Places API access denied',
        details: 'API key has referrer restrictions that prevent server-side usage',
        suggestion: 'Please contact administrator to update API key restrictions',
        fallback: true
      });
    }

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      console.error('Google Places API error:', data);
      throw new Error(`Google Places API error: ${data.status} - ${data.error_message || 'Unknown error'}`);
    }

    // Return the results directly
    res.json({
      results: data.results || [],
      status: data.status,
      totalResults: data.results?.length || 0
    });

  } catch (error) {
    console.error('Google Places proxy error:', error);
    
    // If it's a timeout or network error, provide a more specific message
    if (error instanceof Error && error.name === 'AbortError') {
      return res.status(408).json({ 
        error: 'Request timeout',
        details: 'Google Places API request timed out',
        fallback: true
      });
    }

    res.status(500).json({ 
      error: 'Failed to search businesses',
      details: error instanceof Error ? error.message : 'Unknown error',
      fallback: true
    });
  }
});

export default router;

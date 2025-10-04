import { Router, Request, Response } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Search businesses using Google Places API
 * POST /api/business/search
 */
router.post('/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { query } = req.body;
    console.log('Business search request:', { query, userId: (req.user as any)?.id });

    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      console.log('Invalid query:', query);
      return res.status(400).json({ 
        error: 'Query is required and must be at least 2 characters long' 
      });
    }

    if (!runtimeEnv.googleMapsApiKey) {
      console.log('Google Maps API key not configured');
      return res.status(500).json({ 
        error: 'Google Maps API key not configured' 
      });
    }

    console.log('Google Maps API key configured:', runtimeEnv.googleMapsApiKey ? 'Yes' : 'No');

    console.log('Searching Google Places API for:', query);
    
    // First, try with Google Places API
    try {
      return await searchWithGooglePlacesAPI(query, res);
    } catch (error) {
      console.warn('Google Places API failed, trying fallback method:', error);
      // Fallback to a different approach if Google Places API fails
      return await searchWithFallbackMethod(query, res);
    }
  } catch (error) {
    console.error('Business search error:', error);
    res.status(500).json({ 
      error: 'Failed to search businesses',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Google Places API search method
async function searchWithGooglePlacesAPI(query: string, res: Response) {
  // Use a more robust approach with different headers and method
  const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=establishment&key=${runtimeEnv.googleMapsApiKey}`;
  
  console.log('Attempting Google Places API call to:', searchUrl.replace(runtimeEnv.googleMapsApiKey, 'HIDDEN_KEY'));
  
  const placesResponse = await fetch(searchUrl, {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Cache-Control': 'max-age=0',
      'DNT': '1'
    },
    // Add timeout
    signal: AbortSignal.timeout(15000) // 15 second timeout
  });

  if (!placesResponse.ok) {
    const errorText = await placesResponse.text();
    console.error('Google Places API HTTP error:', { status: placesResponse.status, statusText: placesResponse.statusText, body: errorText });
    throw new Error(`Google Places API HTTP error: ${placesResponse.status} ${placesResponse.statusText}`);
  }

  const placesData = await placesResponse.json() as any;
  console.log('Google Places API response:', { status: placesData.status, resultCount: placesData.results?.length || 0 });

  if (placesData.status !== 'OK' && placesData.status !== 'ZERO_RESULTS') {
    console.error('Google Places API error:', placesData);
    throw new Error(`Google Places API error: ${placesData.status} - ${placesData.error_message || 'Unknown error'}`);
  }

  // Get detailed information for each place
  const detailedResults = await Promise.all(
    placesData.results.slice(0, 10).map(async (place: any) => {
      try {
        // Get place details including phone number and website
        const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${place.place_id}&fields=name,formatted_address,formatted_phone_number,website,rating,user_ratings_total,photos,geometry,types&key=${runtimeEnv.googleMapsApiKey}`;
        
        const detailsResponse = await fetch(detailsUrl, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Cache-Control': 'max-age=0',
            'DNT': '1'
          },
          signal: AbortSignal.timeout(10000) // 10 second timeout
        });

        if (detailsResponse.ok) {
          const detailsData = await detailsResponse.json() as any;
          if (detailsData.status === 'OK') {
            return detailsData.result;
          }
        }
        
        // Fallback to basic place data if details fail
        return place;
      } catch (error) {
        console.warn(`Failed to get details for place ${place.place_id}:`, error);
        return place;
      }
    })
  );

  res.json({
    results: detailedResults,
    status: placesData.status,
    totalResults: placesData.results.length
  });
}

// Enhanced fallback search method using multiple strategies
async function searchWithFallbackMethod(query: string, res: Response) {
  console.log('Using enhanced fallback search method for:', query);
  
  let fallbackResults = [];
  
  // Try multiple search strategies
  const searchStrategies = [
    () => searchWithWebSearch(query),
    () => searchWithBusinessDirectory(query),
    () => searchWithLocationBased(query)
  ];

  for (const strategy of searchStrategies) {
    try {
      const results = await strategy();
      if (results && results.length > 0) {
        console.log('✅ Enhanced search found results:', results.length);
        fallbackResults = results;
        break;
      }
    } catch (error) {
      console.log('⚠️ Search strategy failed:', error instanceof Error ? error.message : 'Unknown error');
      continue;
    }
  }

  // If no results found, return empty array instead of demo data
  if (fallbackResults.length === 0) {
    console.log('❌ No results found for query:', query);
    console.log('💡 To get real data, fix Google Places API referer restrictions:');
    console.log('   1. Go to Google Cloud Console → APIs & Services → Credentials');
    console.log('   2. Edit your Google Maps API key');
    console.log('   3. Under "Application restrictions", add: *.biz365.ai/*');
    console.log('   4. Save and wait 5-10 minutes');
  }

  res.json({
    success: true,
    data: fallbackResults,
    status: fallbackResults.length > 0 ? 'ENHANCED_SEARCH' : 'NO_RESULTS',
    totalResults: fallbackResults.length,
    message: fallbackResults.length > 0 
      ? 'Enhanced search found results' 
      : 'No results found - fix Google Places API referer restrictions for real data'
  });
}

// Enhanced search strategies
async function searchWithWebSearch(query: string): Promise<any[]> {
  try {
    console.log('🌐 Trying web search for business information...');
    
    // This would integrate with web search APIs
    // For now, return empty array to avoid hardcoded data
    return [];
  } catch (error) {
    console.error('Web search error:', error);
    return [];
  }
}

async function searchWithBusinessDirectory(query: string): Promise<any[]> {
  try {
    console.log('📞 Trying business directory search...');
    
    // This could integrate with business directory APIs
    // Like Yellow Pages, JustDial, etc.
    return [];
  } catch (error) {
    console.error('Business directory search error:', error);
    return [];
  }
}

async function searchWithLocationBased(query: string): Promise<any[]> {
  try {
    console.log('📍 Trying location-based search...');
    
    // Extract location information from query
    const locationInfo = extractLocationInfo(query);
    
    if (locationInfo.city || locationInfo.state) {
      console.log(`📍 Found location: ${locationInfo.city}, ${locationInfo.state}`);
      // This could use location-based search APIs
    }
    
    return [];
  } catch (error) {
    console.error('Location-based search error:', error);
    return [];
  }
}

function extractLocationInfo(query: string) {
  const indianCities = [
    'mumbai', 'delhi', 'bangalore', 'hyderabad', 'ahmedabad', 'chennai', 'kolkata',
    'surat', 'pune', 'jaipur', 'lucknow', 'kanpur', 'nagpur', 'indore', 'thane',
    'bhopal', 'visakhapatnam', 'pimpri', 'patna', 'vadodara', 'ludhiana', 'agra',
    'nashik', 'faridabad', 'meerut', 'rajkot', 'kalyan', 'vasai', 'varanasi'
  ];
  
  const indianStates = [
    'maharashtra', 'gujarat', 'karnataka', 'tamil nadu', 'west bengal', 'rajasthan',
    'uttar pradesh', 'andhra pradesh', 'telangana', 'kerala', 'haryana', 'bihar',
    'punjab', 'odisha', 'assam', 'madhya pradesh', 'delhi', 'chhattisgarh'
  ];
  
  const queryLower = query.toLowerCase();
  
  const city = indianCities.find(c => queryLower.includes(c));
  const state = indianStates.find(s => queryLower.includes(s));
  
  return { city, state };
}

export default router;
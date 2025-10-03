import { Router, Request, Response } from 'express';
import { runtimeEnv } from '../config/runtimeEnv';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types/auth';

const router = Router();

/**
 * Get Google Places API configuration for client-side usage
 * GET /api/google-places/config
 */
router.get('/config', authenticateToken, async (req: Request, res: Response) => {
  try {
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    // Validate API key before returning
    if (!runtimeEnv.googleMapsApiKey) {
      console.error('Google Maps API key not configured in environment');
      return res.status(500).json({ 
        success: false, 
        message: 'Google Maps API key not configured' 
      });
    }

    console.log('Google Maps API key configured:', runtimeEnv.googleMapsApiKey ? 'Yes' : 'No');
    console.log('API key length:', runtimeEnv.googleMapsApiKey.length);
    console.log('API key starts with:', runtimeEnv.googleMapsApiKey.substring(0, 10) + '...');

    // Return the API key and configuration for client-side usage
    res.json({
      success: true,
      data: {
        apiKey: runtimeEnv.googleMapsApiKey,
        // Add any additional configuration needed for client-side usage
        config: {
          libraries: ['places'],
          language: 'en',
          region: 'IN' // India region for better local results
        }
      }
    });
  } catch (error: any) {
    console.error('Error getting Google Places config:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to get Google Places configuration' 
    });
  }
});

/**
 * Validate business search results from client-side
 * POST /api/google-places/validate
 */
router.post('/validate', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { placeId, businessData } = req.body;
    const organizationId = (req as AuthenticatedRequest).user?.orgId;
    
    if (!organizationId) {
      return res.status(403).json({ 
        success: false, 
        message: 'Organization ID not found' 
      });
    }

    if (!placeId || !businessData) {
      return res.status(400).json({ 
        success: false, 
        message: 'Place ID and business data are required' 
      });
    }

    // Log the business selection for analytics
    console.log('Business selected:', {
      organizationId,
      placeId,
      businessName: businessData.name,
      address: businessData.formatted_address,
      phone: businessData.formatted_phone_number
    });

    // Here you could save the business data to your database
    // or perform additional validation

    res.json({
      success: true,
      message: 'Business data validated successfully',
      data: {
        placeId,
        businessData
      }
    });
  } catch (error: any) {
    console.error('Error validating business data:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to validate business data' 
    });
  }
});

export default router;

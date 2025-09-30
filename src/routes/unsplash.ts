/**
 * Unsplash Routes
 * API endpoints for Unsplash photo integration
 */

import { Router, Request, Response } from 'express';
import { query, param, validationResult } from 'express-validator';
import unsplashService from '../services/unsplashService';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * GET /api/unsplash/search
 * Search for photos on Unsplash
 */
router.get('/search', [
  query('query').notEmpty().withMessage('Search query is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('per_page').optional().isInt({ min: 1, max: 30 }).withMessage('Per page must be between 1 and 30')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { query: searchQuery, page = 1, per_page = 20 } = req.query;

    const results = await unsplashService.searchPhotos(
      searchQuery as string,
      parseInt(page as string),
      parseInt(per_page as string)
    );

    res.json({
      success: true,
      data: results
    });
  } catch (error) {
    console.error('Error searching Unsplash photos:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to search photos'
    });
  }
});

/**
 * GET /api/unsplash/photo/:id
 * Get a specific photo by ID
 */
router.get('/photo/:id', [
  param('id').notEmpty().withMessage('Photo ID is required')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const photo = await unsplashService.getPhoto(id);

    res.json({
      success: true,
      data: photo
    });
  } catch (error) {
    console.error('Error getting Unsplash photo:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get photo'
    });
  }
});

/**
 * GET /api/unsplash/random
 * Get random photos
 */
router.get('/random', [
  query('count').optional().isInt({ min: 1, max: 30 }).withMessage('Count must be between 1 and 30'),
  query('query').optional().isString().withMessage('Query must be a string')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { count = 10, query: searchQuery } = req.query;
    const photos = await unsplashService.getRandomPhotos(
      parseInt(count as string),
      searchQuery as string
    );

    res.json({
      success: true,
      data: photos
    });
  } catch (error) {
    console.error('Error getting random Unsplash photos:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get random photos'
    });
  }
});

/**
 * GET /api/unsplash/curated
 * Get curated photos
 */
router.get('/curated', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('per_page').optional().isInt({ min: 1, max: 30 }).withMessage('Per page must be between 1 and 30')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { page = 1, per_page = 20 } = req.query;
    const results = await unsplashService.getCuratedPhotos(
      parseInt(page as string),
      parseInt(per_page as string)
    );

    res.json({
      success: true,
      data: results
    });
  } catch (error) {
    console.error('Error getting curated Unsplash photos:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get curated photos'
    });
  }
});

/**
 * POST /api/unsplash/track-download
 * Track photo download for Unsplash API compliance
 */
router.post('/track-download', [
  query('download_location').isURL().withMessage('Download location must be a valid URL')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { download_location } = req.query;
    await unsplashService.trackDownload(download_location as string);

    res.json({
      success: true,
      message: 'Download tracked successfully'
    });
  } catch (error) {
    console.error('Error tracking download:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to track download'
    });
  }
});

/**
 * GET /api/unsplash/status
 * Get Unsplash API status
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const status = await unsplashService.getApiStatus();

    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Error getting Unsplash API status:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get API status'
    });
  }
});

/**
 * GET /api/unsplash/suggest
 * Get suggested images based on campaign title
 * Automatically extracts keywords and returns relevant images
 */
router.get('/suggest', [
  query('title').notEmpty().withMessage('Campaign title is required'),
  query('count').optional().isInt({ min: 1, max: 30 }).withMessage('Count must be between 1 and 30')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { title, count = 12 } = req.query;
    const photos = await unsplashService.getSuggestedImages(
      title as string,
      parseInt(count as string)
    );

    res.json({
      success: true,
      data: {
        title: title as string,
        count: photos.length,
        photos
      },
      message: `Found ${photos.length} suggested images for "${title}"`
    });
  } catch (error) {
    console.error('Error getting suggested images:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get suggested images'
    });
  }
});

/**
 * GET /api/unsplash/campaign-banners
 * Get banner-optimized images for campaigns
 * Returns landscape-oriented images suitable for campaign banners
 */
router.get('/campaign-banners', [
  query('query').optional().isString().withMessage('Query must be a string'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('per_page').optional().isInt({ min: 1, max: 30 }).withMessage('Per page must be between 1 and 30')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { query: searchQuery = 'business marketing', page = 1, per_page = 20 } = req.query;
    
    // Search for banner-appropriate images
    const results = await unsplashService.searchPhotos(
      searchQuery as string,
      parseInt(page as string),
      parseInt(per_page as string)
    );

    // Filter for landscape images suitable for banners
    const bannerPhotos = results.results.filter(photo => {
      const aspectRatio = photo.width / photo.height;
      return aspectRatio >= 1.5 && aspectRatio <= 3.0; // Banner-like aspect ratios
    });

    res.json({
      success: true,
      data: {
        total: bannerPhotos.length,
        page: parseInt(page as string),
        per_page: parseInt(per_page as string),
        photos: bannerPhotos
      },
      message: `Found ${bannerPhotos.length} banner-appropriate images`
    });
  } catch (error) {
    console.error('Error getting campaign banner images:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get banner images'
    });
  }
});

/**
 * GET /api/unsplash/categories
 * Get popular image categories for campaigns
 */
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const categories = [
      { name: 'Business', query: 'business office', icon: '🏢' },
      { name: 'Food & Drink', query: 'food restaurant', icon: '🍽️' },
      { name: 'Technology', query: 'technology digital', icon: '💻' },
      { name: 'Fashion', query: 'fashion style', icon: '👗' },
      { name: 'Health & Fitness', query: 'health fitness', icon: '💪' },
      { name: 'Travel', query: 'travel vacation', icon: '✈️' },
      { name: 'Nature', query: 'nature landscape', icon: '🌿' },
      { name: 'Lifestyle', query: 'lifestyle modern', icon: '🏠' },
      { name: 'Shopping', query: 'shopping retail', icon: '🛍️' },
      { name: 'Entertainment', query: 'entertainment fun', icon: '🎭' }
    ];

    res.json({
      success: true,
      data: categories,
      message: 'Campaign image categories retrieved successfully'
    });
  } catch (error) {
    console.error('Error getting categories:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get categories'
    });
  }
});

/**
 * GET /api/unsplash/trending
 * Get trending images for campaigns
 */
router.get('/trending', [
  query('count').optional().isInt({ min: 1, max: 30 }).withMessage('Count must be between 1 and 30')
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { count = 15 } = req.query;
    const photos = await unsplashService.getCuratedPhotos(1, parseInt(count as string));

    res.json({
      success: true,
      data: {
        count: photos.results.length,
        photos: photos.results
      },
      message: `Retrieved ${photos.results.length} trending images`
    });
  } catch (error) {
    console.error('Error getting trending images:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get trending images'
    });
  }
});

export default router;

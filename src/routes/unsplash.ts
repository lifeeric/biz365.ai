/**
 * Unsplash Routes - Simplified Search Only
 * API endpoints for Unsplash photo search integration
 */

import { Router, Request, Response } from 'express';
import { query, validationResult } from 'express-validator';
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
 * GET /api/unsplash/suggest
 * Get suggested images based on campaign title
 * Simplified to use search functionality only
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

export default router;

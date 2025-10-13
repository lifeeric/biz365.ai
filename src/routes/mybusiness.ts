import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { pool } from '../db/database';
import { authenticateToken } from '../lib/jwt';

const router = Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Helper function to get user's organization ID
const getUserOrgId = (req: Request): string => {
  return (req as any).user?.orgId;
};

const getUserId = (req: Request): string => {
  return (req as any).user?.userId;
};

// Helper function to sync business profile with user profile and onboarding
async function syncWithProfile(profileData: any, userId: string, organizationId: string) {
  try {
    // Update user profile with business data
    if (profileData.first_name || profileData.last_name || profileData.mobile_number || profileData.email) {
      await pool.query(`
        UPDATE app.users
        SET 
          first_name = COALESCE($1, first_name),
          last_name = COALESCE($2, last_name),
          phone = COALESCE($3, phone),
          email = COALESCE($4, email),
          updated_at = NOW()
        WHERE id = $5
      `, [
        profileData.first_name,
        profileData.last_name,
        profileData.mobile_number,
        profileData.email,
        userId
      ]);
    }

    // Update onboarding step 1 (company info) if business data exists
    if (profileData.business_name || profileData.industry || profileData.sub_industry) {
      // Check if onboarding step 1 exists
      const step1Result = await pool.query(`
        SELECT id FROM app.onboarding_steps
        WHERE user_id = $1 AND step_name = 'step1_company_info'
      `, [userId]);

      if (step1Result.rows.length > 0) {
        // Update existing step
        await pool.query(`
          UPDATE app.onboarding_steps
          SET 
            step_data = jsonb_set(
              jsonb_set(
                jsonb_set(
                  COALESCE(step_data, '{}'),
                  '{companyName}', to_jsonb($1)
                ),
                '{industry}', to_jsonb($2)
              ),
              '{subIndustry}', to_jsonb($3)
            ),
            updated_at = NOW()
          WHERE user_id = $4 AND step_name = 'step1_company_info'
        `, [
          profileData.business_name || '',
          profileData.industry || '',
          profileData.sub_industry || '',
          userId
        ]);
      } else {
        // Create new step
        await pool.query(`
          INSERT INTO app.onboarding_steps (
            user_id, step_name, step_data, is_completed, created_at, updated_at
          ) VALUES ($1, 'step1_company_info', $2, true, NOW(), NOW())
        `, [userId, JSON.stringify({
          companyName: profileData.business_name || '',
          industry: profileData.industry || '',
          subIndustry: profileData.sub_industry || '',
          numberOfBranches: 1
        })]);
      }
    }

    // Update onboarding step 2 (business details) if location data exists
    if (profileData.address_line1 || profileData.city || profileData.state || profileData.country || profileData.zip_code) {
      // Check if onboarding step 2 exists
      const step2Result = await pool.query(`
        SELECT id FROM app.onboarding_steps
        WHERE user_id = $1 AND step_name = 'step2_business_details'
      `, [userId]);

      if (step2Result.rows.length > 0) {
        // Update existing step
        await pool.query(`
          UPDATE app.onboarding_steps
          SET 
            step_data = jsonb_set(
              jsonb_set(
                jsonb_set(
                  jsonb_set(
                    jsonb_set(
                      COALESCE(step_data, '{}'),
                      '{address}', to_jsonb($1)
                    ),
                    '{city}', to_jsonb($2)
                  ),
                  '{state}', to_jsonb($3)
                ),
                '{country}', to_jsonb($4)
              ),
              '{pincode}', to_jsonb($5)
            ),
            updated_at = NOW()
          WHERE user_id = $6 AND step_name = 'step2_business_details'
        `, [
          profileData.address_line1 || '',
          profileData.city || '',
          profileData.state || '',
          profileData.country || 'US',
          profileData.zip_code || '',
          userId
        ]);
      } else {
        // Create new step
        await pool.query(`
          INSERT INTO app.onboarding_steps (
            user_id, step_name, step_data, is_completed, created_at, updated_at
          ) VALUES ($1, 'step2_business_details', $2, true, NOW(), NOW())
        `, [userId, JSON.stringify({
          address: profileData.address_line1 || '',
          city: profileData.city || '',
          state: profileData.state || '',
          country: profileData.country || 'US',
          pincode: profileData.zip_code || ''
        })]);
      }
    }

    console.log('✅ Profile synchronization completed successfully');
  } catch (error) {
    console.error('❌ Profile synchronization failed:', error);
    // Don't throw error - profile sync is not critical
  }
}

// GET /api/mybusiness/profile - Get business profile
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT * FROM app.business_profiles
      WHERE organization_id = $1 AND user_id = $2
    `, [organizationId, userId]);

    if (result.rows.length > 0) {
      res.json({
        success: true,
        profile: result.rows[0]
      });
    } else {
      // Return empty profile if none exists
      res.json({
        success: true,
        profile: {
          first_name: '',
          last_name: '',
          mobile_number: '',
          email: '',
          business_name: '',
          address_line1: '',
          address_line2: '',
          city: '',
          state: '',
          country: 'US',
          zip_code: '',
          industry: '',
          sub_industry: '',
          business_segment: 'both',
          loyalty_conversion_ratio: 1.0000,
          loyalty_conversion_enabled: true
        }
      });
    }
  } catch (error) {
    console.error('Error fetching business profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch business profile'
    });
  }
});

// POST /api/mybusiness/profile - Create or update business profile
router.post('/profile', [
  body('first_name').optional().isString().trim(),
  body('last_name').optional().isString().trim(),
  body('mobile_number').optional().isString().trim(),
  body('email').optional().isEmail(),
  body('business_name').optional().isString().trim(),
  body('address_line1').optional().isString().trim(),
  body('address_line2').optional().isString().trim(),
  body('city').optional().isString().trim(),
  body('state').optional().isString().trim(),
  body('country').optional().isString().trim(),
  body('zip_code').optional().isString().trim(),
  body('industry').optional().isString().trim(),
  body('sub_industry').optional().isString().trim(),
  body('business_segment').optional().isIn(['products', 'services', 'both']),
  body('loyalty_conversion_ratio').optional().isFloat({ min: 0.0001, max: 100 }),
  body('loyalty_conversion_enabled').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const profileData = req.body;

    // Check if profile exists
    const existingResult = await pool.query(`
      SELECT id FROM app.business_profiles
      WHERE organization_id = $1 AND user_id = $2
    `, [organizationId, userId]);

    if (existingResult.rows.length > 0) {
      // Update existing profile
      const updateResult = await pool.query(`
        UPDATE app.business_profiles
        SET 
          first_name = COALESCE($3, first_name),
          last_name = COALESCE($4, last_name),
          mobile_number = COALESCE($5, mobile_number),
          email = COALESCE($6, email),
          business_name = COALESCE($7, business_name),
          address_line1 = COALESCE($8, address_line1),
          address_line2 = COALESCE($9, address_line2),
          city = COALESCE($10, city),
          state = COALESCE($11, state),
          country = COALESCE($12, country),
          zip_code = COALESCE($13, zip_code),
          industry = COALESCE($14, industry),
          sub_industry = COALESCE($15, sub_industry),
          business_segment = COALESCE($16, business_segment),
          loyalty_conversion_ratio = COALESCE($17, loyalty_conversion_ratio),
          loyalty_conversion_enabled = COALESCE($18, loyalty_conversion_enabled),
          updated_at = NOW()
        WHERE organization_id = $1 AND user_id = $2
        RETURNING *
      `, [
        organizationId, userId,
        profileData.first_name,
        profileData.last_name,
        profileData.mobile_number,
        profileData.email,
        profileData.business_name,
        profileData.address_line1,
        profileData.address_line2,
        profileData.city,
        profileData.state,
        profileData.country,
        profileData.zip_code,
        profileData.industry,
        profileData.sub_industry,
        profileData.business_segment,
        profileData.loyalty_conversion_ratio,
        profileData.loyalty_conversion_enabled
      ]);

      // Sync with Profile module
      await syncWithProfile(profileData, userId, organizationId);

      res.json({
        success: true,
        profile: updateResult.rows[0],
        message: 'Business profile updated successfully'
      });
    } else {
      // Create new profile
      const insertResult = await pool.query(`
        INSERT INTO app.business_profiles (
          organization_id, user_id, first_name, last_name, mobile_number, email,
          business_name, address_line1, address_line2, city, state, country, zip_code,
          industry, sub_industry, business_segment, loyalty_conversion_ratio, loyalty_conversion_enabled
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        RETURNING *
      `, [
        organizationId, userId,
        profileData.first_name || '',
        profileData.last_name || '',
        profileData.mobile_number || '',
        profileData.email || '',
        profileData.business_name || '',
        profileData.address_line1 || '',
        profileData.address_line2 || '',
        profileData.city || '',
        profileData.state || '',
        profileData.country || 'US',
        profileData.zip_code || '',
        profileData.industry || '',
        profileData.sub_industry || '',
        profileData.business_segment || 'both',
        profileData.loyalty_conversion_ratio || 1.0000,
        profileData.loyalty_conversion_enabled !== undefined ? profileData.loyalty_conversion_enabled : true
      ]);

      // Sync with Profile module
      await syncWithProfile(profileData, userId, organizationId);

      res.json({
        success: true,
        profile: insertResult.rows[0],
        message: 'Business profile created successfully'
      });
    }
  } catch (error) {
    console.error('Error saving business profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save business profile'
    });
  }
});

// GET /api/mybusiness/categories - Get categories
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT * FROM app.business_categories
      WHERE organization_id = $1 AND user_id = $2 AND is_active = true
      ORDER BY category_type, sort_order, category_name
    `, [organizationId, userId]);

    res.json({
      success: true,
      categories: result.rows
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch categories'
    });
  }
});

// POST /api/mybusiness/categories - Add category
router.post('/categories', [
  body('category_name').notEmpty().isString().trim(),
  body('category_type').isIn(['product', 'service']),
  body('description').optional().isString().trim(),
  body('color_code').optional().isString().matches(/^#[0-9A-F]{6}$/i)
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { category_name, category_type, description, color_code } = req.body;

    const result = await pool.query(`
      INSERT INTO app.business_categories (
        organization_id, user_id, category_name, category_type, description, color_code
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [organizationId, userId, category_name, category_type, description || '', color_code || '#3B82F6']);

    res.json({
      success: true,
      category: result.rows[0],
      message: 'Category added successfully'
    });
  } catch (error) {
    console.error('Error adding category:', error);
    if ((error as any).code === '23505') {
      res.status(400).json({
        success: false,
        error: 'Category with this name already exists'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to add category'
      });
    }
  }
});

// GET /api/mybusiness/products - Get products
router.get('/products', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT 
        p.*,
        c.category_name,
        c.color_code
      FROM app.business_products p
      LEFT JOIN app.business_categories c ON p.category_id = c.id
      WHERE p.organization_id = $1 AND p.user_id = $2 AND p.is_active = true
      ORDER BY p.serial_number
    `, [organizationId, userId]);

    res.json({
      success: true,
      products: result.rows
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch products'
    });
  }
});

// POST /api/mybusiness/products - Add product
router.post('/products', [
  body('product_name').notEmpty().isString().trim(),
  body('description').optional().isString().trim(),
  body('price').isFloat({ min: 0 }),
  body('price_range_min').optional().isFloat({ min: 0 }),
  body('price_range_max').optional().isFloat({ min: 0 }),
  body('category_id').optional().isUUID(),
  body('is_available').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { product_name, description, price, price_range_min, price_range_max, category_id, is_available } = req.body;

    // Get next serial number
    const serialResult = await pool.query(`
      SELECT COALESCE(MAX(serial_number), 0) + 1 as next_serial
      FROM app.business_products
      WHERE organization_id = $1 AND user_id = $2
    `, [organizationId, userId]);

    const serialNumber = serialResult.rows[0].next_serial;

    const result = await pool.query(`
      INSERT INTO app.business_products (
        organization_id, user_id, category_id, serial_number,
        product_name, description, price, price_range_min, price_range_max, is_available
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      organizationId, userId, category_id || null, serialNumber,
      product_name, description || '', price, price_range_min || null, price_range_max || null, is_available !== undefined ? is_available : true
    ]);

    res.json({
      success: true,
      product: result.rows[0],
      message: 'Product added successfully'
    });
  } catch (error) {
    console.error('Error adding product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add product'
    });
  }
});

// PUT /api/mybusiness/products/:id - Update product
router.put('/products/:id', [
  body('product_name').optional().isString().trim(),
  body('description').optional().isString().trim(),
  body('price').optional().isFloat({ min: 0 }),
  body('price_range_min').optional().isFloat({ min: 0 }),
  body('price_range_max').optional().isFloat({ min: 0 }),
  body('category_id').optional().isUUID(),
  body('is_available').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const productId = req.params.id;
    const updateData = req.body;

    const result = await pool.query(`
      UPDATE app.business_products
      SET 
        product_name = COALESCE($3, product_name),
        description = COALESCE($4, description),
        price = COALESCE($5, price),
        price_range_min = COALESCE($6, price_range_min),
        price_range_max = COALESCE($7, price_range_max),
        category_id = COALESCE($8, category_id),
        is_available = COALESCE($9, is_available),
        updated_at = NOW()
      WHERE id = $1 AND organization_id = $2 AND user_id = $2
      RETURNING *
    `, [
      productId, organizationId, userId,
      updateData.product_name,
      updateData.description,
      updateData.price,
      updateData.price_range_min,
      updateData.price_range_max,
      updateData.category_id,
      updateData.is_available
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    res.json({
      success: true,
      product: result.rows[0],
      message: 'Product updated successfully'
    });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update product'
    });
  }
});

// DELETE /api/mybusiness/products/:id - Delete product
router.delete('/products/:id', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const productId = req.params.id;

    const result = await pool.query(`
      UPDATE app.business_products
      SET is_active = false, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2 AND user_id = $3
      RETURNING id
    `, [productId, organizationId, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete product'
    });
  }
});

// GET /api/mybusiness/services - Get services
router.get('/services', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);

    const result = await pool.query(`
      SELECT 
        s.*,
        c.category_name,
        c.color_code
      FROM app.business_services s
      LEFT JOIN app.business_categories c ON s.category_id = c.id
      WHERE s.organization_id = $1 AND s.user_id = $2 AND s.is_active = true
      ORDER BY s.serial_number
    `, [organizationId, userId]);

    res.json({
      success: true,
      services: result.rows
    });
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch services'
    });
  }
});

// POST /api/mybusiness/services - Add service
router.post('/services', [
  body('service_name').notEmpty().isString().trim(),
  body('description').optional().isString().trim(),
  body('price').isFloat({ min: 0 }),
  body('price_range_min').optional().isFloat({ min: 0 }),
  body('price_range_max').optional().isFloat({ min: 0 }),
  body('category_id').optional().isUUID(),
  body('is_available').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { service_name, description, price, price_range_min, price_range_max, category_id, is_available } = req.body;

    // Get next serial number
    const serialResult = await pool.query(`
      SELECT COALESCE(MAX(serial_number), 0) + 1 as next_serial
      FROM app.business_services
      WHERE organization_id = $1 AND user_id = $2
    `, [organizationId, userId]);

    const serialNumber = serialResult.rows[0].next_serial;

    const result = await pool.query(`
      INSERT INTO app.business_services (
        organization_id, user_id, category_id, serial_number,
        service_name, description, price, price_range_min, price_range_max, is_available
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      organizationId, userId, category_id || null, serialNumber,
      service_name, description || '', price, price_range_min || null, price_range_max || null, is_available !== undefined ? is_available : true
    ]);

    res.json({
      success: true,
      service: result.rows[0],
      message: 'Service added successfully'
    });
  } catch (error) {
    console.error('Error adding service:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add service'
    });
  }
});

// PUT /api/mybusiness/services/:id - Update service
router.put('/services/:id', [
  body('service_name').optional().isString().trim(),
  body('description').optional().isString().trim(),
  body('price').optional().isFloat({ min: 0 }),
  body('price_range_min').optional().isFloat({ min: 0 }),
  body('price_range_max').optional().isFloat({ min: 0 }),
  body('category_id').optional().isUUID(),
  body('is_available').optional().isBoolean()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const serviceId = req.params.id;
    const updateData = req.body;

    const result = await pool.query(`
      UPDATE app.business_services
      SET 
        service_name = COALESCE($3, service_name),
        description = COALESCE($4, description),
        price = COALESCE($5, price),
        price_range_min = COALESCE($6, price_range_min),
        price_range_max = COALESCE($7, price_range_max),
        category_id = COALESCE($8, category_id),
        is_available = COALESCE($9, is_available),
        updated_at = NOW()
      WHERE id = $1 AND organization_id = $2 AND user_id = $2
      RETURNING *
    `, [
      serviceId, organizationId, userId,
      updateData.service_name,
      updateData.description,
      updateData.price,
      updateData.price_range_min,
      updateData.price_range_max,
      updateData.category_id,
      updateData.is_available
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Service not found'
      });
    }

    res.json({
      success: true,
      service: result.rows[0],
      message: 'Service updated successfully'
    });
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update service'
    });
  }
});

// DELETE /api/mybusiness/services/:id - Delete service
router.delete('/services/:id', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const serviceId = req.params.id;

    const result = await pool.query(`
      UPDATE app.business_services
      SET is_active = false, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2 AND user_id = $3
      RETURNING id
    `, [serviceId, organizationId, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Service not found'
      });
    }

    res.json({
      success: true,
      message: 'Service deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete service'
    });
  }
});

// POST /api/mybusiness/products/reorder - Reorder products
router.post('/products/reorder', [
  body('item_ids').isArray().notEmpty()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { item_ids } = req.body;

    // Update serial numbers based on new order
    for (let i = 0; i < item_ids.length; i++) {
      await pool.query(`
        UPDATE app.business_products
        SET serial_number = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3 AND user_id = $4
      `, [i + 1, item_ids[i], organizationId, userId]);
    }

    res.json({
      success: true,
      message: 'Products reordered successfully'
    });
  } catch (error) {
    console.error('Error reordering products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reorder products'
    });
  }
});

// POST /api/mybusiness/services/reorder - Reorder services
router.post('/services/reorder', [
  body('item_ids').isArray().notEmpty()
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { item_ids } = req.body;

    // Update serial numbers based on new order
    for (let i = 0; i < item_ids.length; i++) {
      await pool.query(`
        UPDATE app.business_services
        SET serial_number = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3 AND user_id = $4
      `, [i + 1, item_ids[i], organizationId, userId]);
    }

    res.json({
      success: true,
      message: 'Services reordered successfully'
    });
  } catch (error) {
    console.error('Error reordering services:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reorder services'
    });
  }
});

// POST /api/mybusiness/products/reorder - Reorder products
router.post('/products/reorder', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { products } = req.body;

    if (!Array.isArray(products)) {
      return res.status(400).json({
        success: false,
        error: 'Products array is required'
      });
    }

    // Update serial numbers for each product
    for (const product of products) {
      await pool.query(`
        UPDATE app.business_products
        SET serial_number = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3 AND user_id = $4
      `, [product.serial_number, product.id, organizationId, userId]);
    }

    res.json({
      success: true,
      message: 'Products reordered successfully'
    });
  } catch (error) {
    console.error('Error reordering products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reorder products'
    });
  }
});

// POST /api/mybusiness/services/reorder - Reorder services
router.post('/services/reorder', async (req: Request, res: Response) => {
  try {
    const organizationId = getUserOrgId(req);
    const userId = getUserId(req);
    const { services } = req.body;

    if (!Array.isArray(services)) {
      return res.status(400).json({
        success: false,
        error: 'Services array is required'
      });
    }

    // Update serial numbers for each service
    for (const service of services) {
      await pool.query(`
        UPDATE app.business_services
        SET serial_number = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3 AND user_id = $4
      `, [service.serial_number, service.id, organizationId, userId]);
    }

    res.json({
      success: true,
      message: 'Services reordered successfully'
    });
  } catch (error) {
    console.error('Error reordering services:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reorder services'
    });
  }
});

export default router;

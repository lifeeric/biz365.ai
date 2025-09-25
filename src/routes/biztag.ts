import { Router } from 'express';
import { query } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// POST /biztag/validate-code - Validate BizCode format and availability
router.post('/validate-code', async (req, res) => {
  try {
    const { bizCode } = req.body;

    if (!bizCode) {
      return res.status(400).json({
        ok: false,
        error: 'BizCode is required'
      });
    }

    // Validate BizCode format (BZ + 6 alphanumeric characters)
    if (!bizCode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    // Check if BizCode exists in database
    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        description,
        active_target_url,
        is_active,
        organization_id,
        created_at
      FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizCode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizCode not found. Please check your code and try again.'
      });
    }

    const tag = result.rows[0];
    
    // Check if tag is active
    if (!tag.is_active) {
      return res.status(400).json({
        ok: false,
        error: 'This BizCode is currently inactive. Please contact support.'
      });
    }

    // Check if BizCode is available for configuration
    const isAvailable = !tag.active_target_url || tag.active_target_url.trim() === '';
    
    // Return validation success with tag info
    res.json({
      ok: true,
      data: {
        valid: true,
        available: isAvailable,
        bizCode: tag.bizcode,
        uid: tag.uid,
        title: tag.title || 'Untitled BizTag',
        description: tag.description || '',
        currentRedirectUrl: tag.active_target_url || '',
        isConfigured: !isAvailable,
        qrCode: `https://get.biz365.ai/q/${tag.uid}`,
        nfcLink: `https://get.biz365.ai/nfc/${tag.uid}`,
        createdAt: tag.created_at
      }
    });
  } catch (error: any) {
    console.error('Error validating BizCode:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// POST /biztag/configure - Configure BizTag with business/product data
router.post('/configure', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    console.log('🔍 Authenticated user ID:', userId);
    console.log('🔍 User object:', req.user);

    const { 
      bizCode, 
      businessType, 
      businessName, 
      productName, 
      productDescription, 
      redirectUrl, 
      contactInfo,
      socialMedia,
      customFields 
    } = req.body;

    // Validate required fields
    if (!bizCode || !businessType || !businessName || !redirectUrl) {
      return res.status(400).json({
        ok: false,
        error: 'BizCode, business type, business name, and redirect URL are required'
      });
    }

    // Validate BizCode format
    if (!bizCode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format'
      });
    }

    // Get user's organization_id first
    const userResult = await query(`
      SELECT organization_id FROM app.users 
      WHERE id = $1
    `, [userId]);
    
    let userOrgId = null;
    if (userResult.rows.length > 0) {
      userOrgId = userResult.rows[0].organization_id;
      console.log(`✅ Found user ${userId} with organization ${userOrgId}`);
    } else {
      console.log(`❌ User ${userId} not found in database - using default organization`);
    }
    
    // If user not found or has no organization, assign to default organization
    if (!userOrgId) {
      const defaultOrgResult = await query(`
        SELECT id FROM app.organizations 
        WHERE name = 'Biz365 Demo' 
        LIMIT 1
      `);
      
      if (defaultOrgResult.rows.length > 0) {
        userOrgId = defaultOrgResult.rows[0].id;
        console.log(`🔗 Using default organization ${userOrgId}`);
        
        // Only update user's organization_id if user exists
        if (userResult.rows.length > 0) {
          await query(`
            UPDATE app.users 
            SET organization_id = $1, updated_at = NOW()
            WHERE id = $2
          `, [userOrgId, userId]);
          console.log(`✅ Updated user ${userId} with default organization`);
        }
      }
    }
    
    console.log(`🔍 User organization ID: ${userOrgId}`);

    // Check if BizTag exists and is already configured by this organization
    const checkResult = await query(`
      SELECT id, user_id, uid, organization_id, title, active_target_url FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizCode]);

    if (checkResult.rows.length === 0) {
      console.log(`❌ BizCode ${bizCode} not found in database - attempting to create new NFC tag`);
      
      // Try to create a new NFC tag with the provided BizCode
      try {
        const generateUidResult = await query('SELECT app.generate_uid() as uid');
        const newUid = generateUidResult.rows[0].uid;
        
        const createResult = await query(`
          INSERT INTO app.nfc_tags (
            uid, bizcode, organization_id, user_id, title, description, 
            active_target_url, is_active, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
          RETURNING id, uid, bizcode, organization_id
        `, [
          newUid,
          bizCode,
          userOrgId,
          userId,
          `${businessName} - ${productName || 'BizTag'}`,
          `${businessType} business BizTag for ${businessName}`,
          redirectUrl || 'https://app.biz365.ai/signup',
          true
        ]);
        
        console.log(`✅ Created new NFC tag for BizCode ${bizCode} with UID ${newUid}`);
        // Continue with the configuration process
        const newTag = createResult.rows[0];
        // Update the checkResult to include the newly created tag
        checkResult.rows = [newTag];
      } catch (createError) {
        console.error(`❌ Failed to create NFC tag for BizCode ${bizCode}:`, createError);
        return res.status(404).json({
          ok: false,
          error: `BizCode '${bizCode}' not found and could not be created. Please verify the code and try again.`,
          code: 'BIZCODE_NOT_FOUND'
        });
      }
    }

    const tag = checkResult.rows[0];
    
    // Check if BizCode is already configured (has active_target_url)
    if (tag.active_target_url && tag.active_target_url.trim() !== '') {
      console.log(`❌ BizCode ${bizCode} is already configured with redirect URL: ${tag.active_target_url}`);
      return res.status(409).json({
        ok: false,
        error: 'This BizCode is already configured and not available for use',
        code: 'BIZCODE_ALREADY_CONFIGURED',
        currentRedirectUrl: tag.active_target_url
      });
    }
    
    console.log(`✅ BizCode ${bizCode} is available for configuration`);
    
    // NEW LOGIC: If BizTag is not configured (no active_target_url), anyone can configure it
    // Only restrict if the BizTag is already configured by someone else
    if (tag.active_target_url && tag.active_target_url.trim() !== '') {
      // BizTag is already configured - check if user owns it
      if (tag.organization_id && tag.organization_id !== userOrgId) {
        console.log(`❌ BizTag ${bizCode} is already configured by another organization`);
        return res.status(409).json({
          ok: false,
          error: 'This BizTag is already configured by another organization',
          code: 'BIZCODE_ALREADY_CONFIGURED',
          currentRedirectUrl: tag.active_target_url
        });
      }
    }
    
    // If tag has no owner or is unconfigured, assign it to current user's organization
    if (!tag.organization_id || (!tag.active_target_url || tag.active_target_url.trim() === '')) {
      console.log(`🔗 Assigning BizTag ${bizCode} to organization ${userOrgId}`);
      await query(`
        UPDATE app.nfc_tags 
        SET organization_id = $1, updated_at = NOW()
        WHERE bizcode = $2 AND deleted_at IS NULL
      `, [userOrgId, bizCode]);
    }

    // Use the provided redirect URL (required field)
    const finalRedirectUrl = redirectUrl;

    // Update BizTag with configuration
    const updateResult = await query(`
      UPDATE app.nfc_tags 
      SET 
        title = $1,
        description = $2,
        active_target_url = $3,
        updated_at = NOW()
      WHERE bizcode = $4 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, click_count, created_at, updated_at
    `, [
      `${businessName} - ${productName || 'BizTag'}`,
      productDescription || `Contact ${businessName} for more information`,
      finalRedirectUrl,
      bizCode
    ]);

    if (updateResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'Failed to update BizTag'
      });
    }

    const updatedTag = updateResult.rows[0];

    // Store business configuration in a separate table (if it exists)
    try {
      await query(`
        INSERT INTO app.biztag_configurations (
          nfc_tag_id, 
          bizcode, 
          business_type, 
          business_name, 
          product_name, 
          product_description, 
          contact_info, 
          social_media, 
          custom_fields, 
          created_by, 
          created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (bizcode) DO UPDATE SET
          business_type = EXCLUDED.business_type,
          business_name = EXCLUDED.business_name,
          product_name = EXCLUDED.product_name,
          product_description = EXCLUDED.product_description,
          contact_info = EXCLUDED.contact_info,
          social_media = EXCLUDED.social_media,
          custom_fields = EXCLUDED.custom_fields,
          updated_at = NOW()
      `, [
        updatedTag.id,
        bizCode,
        businessType,
        businessName,
        productName || '',
        productDescription || '',
        JSON.stringify(contactInfo || {}),
        JSON.stringify(socialMedia || {}),
        JSON.stringify(customFields || {}),
        userId
      ]);
    } catch (error) {
      console.log('Note: biztag_configurations table may not exist, skipping configuration storage');
    }

    const configuredBizTag = {
      id: updatedTag.id,
      uid: updatedTag.uid,
      bizCode: updatedTag.bizcode,
      title: updatedTag.title,
      description: updatedTag.description,
      redirectUrl: updatedTag.active_target_url,
      qrCode: `https://get.biz365.ai/q/${updatedTag.uid}`,
      nfcLink: `https://get.biz365.ai/nfc/${updatedTag.uid}`,
      clickCount: updatedTag.click_count || 0,
      createdAt: updatedTag.created_at,
      updatedAt: updatedTag.updated_at,
      businessType,
      businessName,
      productName,
      productDescription
    };

    console.log(`✅ Configured BizTag ${bizCode} for user ${userId}`);
    res.json({ ok: true, data: configuredBizTag });
  } catch (error: any) {
    console.error('Error configuring BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /biztag/configurations - Get user's BizTag configurations
router.get('/configurations', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const result = await query(`
      SELECT 
        nt.id,
        nt.uid,
        nt.bizcode,
        nt.title,
        nt.description,
        nt.active_target_url as redirect_url,
        nt.click_count,
        nt.created_at,
        nt.updated_at,
        bc.business_type,
        bc.business_name,
        bc.product_name,
        bc.product_description,
        bc.contact_info,
        bc.social_media,
        bc.custom_fields
      FROM app.nfc_tags nt
      LEFT JOIN app.biztag_configurations bc ON nt.bizcode = bc.bizcode
      WHERE nt.organization_id = $1 AND nt.deleted_at IS NULL
      ORDER BY nt.updated_at DESC
    `, [userId]);

    const configurations = result.rows.map(row => ({
      id: row.id,
      uid: row.uid,
      bizCode: row.bizcode,
      title: row.title || 'Untitled BizTag',
      description: row.description || '',
      redirectUrl: row.redirect_url || '',
      qrCode: `https://get.biz365.ai/q/${row.uid}`,
      nfcLink: `https://get.biz365.ai/nfc/${row.uid}`,
      clickCount: row.click_count || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      businessType: row.business_type,
      businessName: row.business_name,
      productName: row.product_name,
      productDescription: row.product_description,
      contactInfo: row.contact_info ? JSON.parse(row.contact_info) : {},
      socialMedia: row.social_media ? JSON.parse(row.social_media) : {},
      customFields: row.custom_fields ? JSON.parse(row.custom_fields) : {}
    }));

    res.json({ ok: true, data: configurations });
  } catch (error: any) {
    console.error('Error fetching BizTag configurations:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /biztag/:bizcode - Get specific BizTag configuration
router.get('/:bizcode', async (req, res) => {
  try {
    const { bizcode } = req.params;

    // Validate bizcode format
    if (!bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format'
      });
    }

    const result = await query(`
      SELECT 
        nt.id,
        nt.uid,
        nt.bizcode,
        nt.title,
        nt.description,
        nt.active_target_url as redirect_url,
        nt.click_count,
        nt.created_at,
        nt.updated_at,
        bc.business_type,
        bc.business_name,
        bc.product_name,
        bc.product_description,
        bc.contact_info,
        bc.social_media,
        bc.custom_fields
      FROM app.nfc_tags nt
      LEFT JOIN app.biztag_configurations bc ON nt.bizcode = bc.bizcode
      WHERE nt.bizcode = $1 AND nt.deleted_at IS NULL
    `, [bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const row = result.rows[0];
    const biztag = {
      id: row.id,
      uid: row.uid,
      bizCode: row.bizcode,
      title: row.title || 'Untitled BizTag',
      description: row.description || '',
      redirectUrl: row.redirect_url || '',
      qrCode: `https://get.biz365.ai/q/${row.uid}`,
      nfcLink: `https://get.biz365.ai/nfc/${row.uid}`,
      clickCount: row.click_count || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      businessType: row.business_type,
      businessName: row.business_name,
      productName: row.product_name,
      productDescription: row.product_description,
      contactInfo: row.contact_info ? JSON.parse(row.contact_info) : {},
      socialMedia: row.social_media ? JSON.parse(row.social_media) : {},
      customFields: row.custom_fields ? JSON.parse(row.custom_fields) : {}
    };

    res.json({ ok: true, data: biztag });
  } catch (error: any) {
    console.error('Error fetching BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// PUT /biztag/:bizcode - Update BizTag configuration
router.put('/:bizcode', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { bizcode } = req.params;
    const { 
      businessType, 
      businessName, 
      productName, 
      productDescription, 
      redirectUrl, 
      contactInfo,
      socialMedia,
      customFields 
    } = req.body;

    // Validate bizcode format
    if (!bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format'
      });
    }

    // Check ownership
    const checkResult = await query(`
      SELECT id, organization_id FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const tag = checkResult.rows[0];
    if (tag.organization_id !== userId) {
      return res.status(403).json({
        ok: false,
        error: 'You can only update BizTags that belong to you'
      });
    }

    // Update BizTag
    const updateResult = await query(`
      UPDATE app.nfc_tags 
      SET 
        title = $1,
        description = $2,
        active_target_url = $3,
        updated_at = NOW()
      WHERE bizcode = $4 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, click_count, created_at, updated_at
    `, [
      `${businessName} - ${productName || 'BizTag'}`,
      productDescription || `Contact ${businessName} for more information`,
      redirectUrl,
      bizcode
    ]);

    if (updateResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'Failed to update BizTag'
      });
    }

    const updatedTag = updateResult.rows[0];

    // Update business configuration
    try {
      await query(`
        UPDATE app.biztag_configurations 
        SET 
          business_type = $1,
          business_name = $2,
          product_name = $3,
          product_description = $4,
          contact_info = $5,
          social_media = $6,
          custom_fields = $7,
          updated_at = NOW()
        WHERE bizcode = $8
      `, [
        businessType,
        businessName,
        productName || '',
        productDescription || '',
        JSON.stringify(contactInfo || {}),
        JSON.stringify(socialMedia || {}),
        JSON.stringify(customFields || {}),
        bizcode
      ]);
    } catch (error) {
      console.log('Note: biztag_configurations table may not exist, skipping configuration update');
    }

    const updatedBizTag = {
      id: updatedTag.id,
      uid: updatedTag.uid,
      bizCode: updatedTag.bizcode,
      title: updatedTag.title,
      description: updatedTag.description,
      redirectUrl: updatedTag.active_target_url,
      qrCode: `https://get.biz365.ai/q/${updatedTag.uid}`,
      nfcLink: `https://get.biz365.ai/nfc/${updatedTag.uid}`,
      clickCount: updatedTag.click_count || 0,
      createdAt: updatedTag.created_at,
      updatedAt: updatedTag.updated_at,
      businessType,
      businessName,
      productName,
      productDescription
    };

    console.log(`✅ Updated BizTag ${bizcode} for user ${userId}`);
    res.json({ ok: true, data: updatedBizTag });
  } catch (error: any) {
    console.error('Error updating BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// DELETE /biztag/:bizcode - Delete BizTag configuration (soft delete)
router.delete('/:bizcode', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

    const { bizcode } = req.params;

    // Validate bizcode format
    if (!bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format'
      });
    }

    // Check ownership and get tag details
    const checkResult = await query(`
      SELECT id, organization_id, title, active_target_url FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizTag not found'
      });
    }

    const tag = checkResult.rows[0];
    if (tag.organization_id !== userId) {
      return res.status(403).json({
        ok: false,
        error: 'You can only delete BizTags that belong to you'
      });
    }

    console.log(`🗑️ Deleting BizTag ${bizcode} for user ${userId}`);

    // Soft delete the BizTag (set deleted_at timestamp)
    const deleteResult = await query(`
      UPDATE app.nfc_tags 
      SET 
        deleted_at = NOW(),
        updated_at = NOW()
      WHERE bizcode = $1 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, click_count, created_at, updated_at
    `, [bizcode]);

    if (deleteResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'Failed to delete BizTag'
      });
    }

    const deletedTag = deleteResult.rows[0];

    // Delete business configuration (if exists)
    try {
      await query(`
        DELETE FROM app.biztag_configurations 
        WHERE bizcode = $1
      `, [bizcode]);
      console.log(`✅ Deleted business configuration for ${bizcode}`);
    } catch (error) {
      console.log('Note: biztag_configurations table may not exist, skipping configuration deletion');
    }

    const deletedBizTag = {
      id: deletedTag.id,
      uid: deletedTag.uid,
      bizCode: deletedTag.bizcode,
      title: deletedTag.title,
      description: deletedTag.description,
      redirectUrl: deletedTag.active_target_url,
      qrCode: `https://get.biz365.ai/q/${deletedTag.uid}`,
      nfcLink: `https://get.biz365.ai/nfc/${deletedTag.uid}`,
      clickCount: deletedTag.click_count || 0,
      createdAt: deletedTag.created_at,
      updatedAt: deletedTag.updated_at,
      deletedAt: new Date().toISOString()
    };

    console.log(`✅ BizTag ${bizcode} deleted successfully`);

    res.json({
      ok: true,
      message: 'BizTag deleted successfully',
      data: deletedBizTag
    });
  } catch (error: any) {
    console.error('Error deleting BizTag:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// POST /biztag/validate - Validate BizCode (for frontend compatibility)
router.post('/validate', async (req, res) => {
  try {
    const { bizcode } = req.body;

    if (!bizcode) {
      return res.status(400).json({
        ok: false,
        error: 'BizCode is required'
      });
    }

    // Validate BizCode format (BZ + 6 alphanumeric characters)
    if (!bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    // Check if BizCode exists in database
    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        description,
        active_target_url,
        target_url,
        is_active,
        organization_id
      FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizCode not found'
      });
    }

    const tag = result.rows[0];

    res.json({
      ok: true,
      data: {
        id: tag.id,
        uid: tag.uid,
        bizcode: tag.bizcode,
        title: tag.title || 'Untitled BizTag',
        description: tag.description || '',
        redirect_url: tag.active_target_url || tag.target_url || '',
        is_active: tag.is_active,
        organization_id: tag.organization_id
      }
    });
  } catch (error: any) {
    console.error('Error validating BizCode:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// POST /biztag/configure - Configure business data for BizTag (unauthenticated fallback)
router.post('/configure', async (req, res) => {
  try {
    console.log('🔍 Received unauthenticated configure request:', JSON.stringify(req.body, null, 2));
    
    const { bizcode, businessData } = req.body;

    if (!bizcode) {
      console.log('❌ Missing bizcode in request');
      return res.status(400).json({
        ok: false,
        error: 'BizCode is required'
      });
    }

    if (!businessData) {
      console.log('❌ Missing businessData in request');
      return res.status(400).json({
        ok: false,
        error: 'Business data is required'
      });
    }

    // Validate that redirect URL is provided
    const redirectUrl = businessData.website || businessData.redirect_url;
    if (!redirectUrl || redirectUrl.trim() === '') {
      console.log('❌ Missing redirect URL in business data');
      return res.status(400).json({
        ok: false,
        error: 'Redirect URL (website or redirect_url) is required in business data'
      });
    }

    // Validate BizCode format
    if (!bizcode.match(/^BZ[A-Z0-9]{6}$/)) {
      console.log('❌ Invalid BizCode format:', bizcode);
      return res.status(400).json({
        ok: false,
        error: 'Invalid BizCode format. Must be BZ followed by 6 alphanumeric characters.'
      });
    }

    // Check if BizCode exists
    console.log('🔍 Checking if BizCode exists:', bizcode);
    const checkResult = await query(`
      SELECT id, organization_id FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    console.log('📊 Database check result:', checkResult.rows.length, 'rows found');

    // Get default organization for unauthenticated users first
    const defaultOrgResult = await query(`
      SELECT id FROM app.organizations 
      WHERE name = 'Biz365 Demo' 
      LIMIT 1
    `);
    
    const defaultOrgId = defaultOrgResult.rows.length > 0 ? defaultOrgResult.rows[0].id : null;
    console.log('🔍 Default organization ID:', defaultOrgId);

    if (checkResult.rows.length === 0) {
      console.log('❌ BizCode not found in database - attempting to create new NFC tag');
      
      // Try to create a new NFC tag with the provided BizCode
      try {
        const generateUidResult = await query('SELECT app.generate_uid() as uid');
        const newUid = generateUidResult.rows[0].uid;
        
        const createResult = await query(`
          INSERT INTO app.nfc_tags (
            uid, bizcode, organization_id, title, description, 
            active_target_url, is_active, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
          RETURNING id, uid, bizcode, organization_id
        `, [
          newUid,
          bizcode,
          defaultOrgId,
          businessData.name || businessData.plateName || 'Untitled BizTag',
          businessData.description || `Business: ${businessData.name}`,
          businessData.website || businessData.redirect_url || 'https://app.biz365.ai/signup',
          true
        ]);
        
        console.log(`✅ Created new NFC tag for BizCode ${bizcode} with UID ${newUid}`);
        // Update the checkResult to include the newly created tag
        checkResult.rows = [createResult.rows[0]];
      } catch (createError) {
        console.error(`❌ Failed to create NFC tag for BizCode ${bizcode}:`, createError);
        return res.status(404).json({
          ok: false,
          error: `BizCode '${bizcode}' not found and could not be created. Please verify the code and try again.`
        });
      }
    }

    const tag = checkResult.rows[0];

    // Check if BizCode is already configured (has active_target_url)
    if (tag.active_target_url && tag.active_target_url.trim() !== '') {
      console.log(`❌ BizCode ${bizcode} is already configured with redirect URL: ${tag.active_target_url}`);
      return res.status(409).json({
        ok: false,
        error: 'This BizCode is already configured and not available for use',
        code: 'BIZCODE_ALREADY_CONFIGURED',
        currentRedirectUrl: tag.active_target_url
      });
    }
    
    console.log(`✅ BizCode ${bizcode} is available for configuration`);

    // Update the BizTag with business data
    console.log('🔧 Updating BizTag with data:', {
      name: businessData.name || businessData.plateName,
      description: businessData.description || `Business: ${businessData.name}`,
      website: businessData.website || businessData.redirect_url
    });
    
    const result = await query(`
      UPDATE app.nfc_tags 
      SET 
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        active_target_url = COALESCE($3, active_target_url),
        organization_id = COALESCE($4, organization_id),
        updated_at = NOW()
      WHERE bizcode = $5 AND deleted_at IS NULL
      RETURNING id, uid, bizcode, title, description, active_target_url, target_url, click_count, created_at, updated_at
    `, [
      businessData.name || businessData.plateName,
      businessData.description || `Business: ${businessData.name}`,
      businessData.website || businessData.redirect_url,
      defaultOrgId,
      bizcode
    ]);

    if (result.rows.length === 0) {
      console.log('❌ No rows updated - BizCode not found during update');
      return res.status(404).json({
        ok: false,
        error: 'BizCode not found'
      });
    }

    const updatedTag = result.rows[0];
    console.log('✅ Successfully updated BizTag:', updatedTag.bizcode);

    res.json({
      ok: true,
      data: {
        id: updatedTag.id,
        uid: updatedTag.uid,
        bizcode: updatedTag.bizcode,
        title: updatedTag.title || 'Untitled BizTag',
        description: updatedTag.description || '',
        redirect_url: updatedTag.active_target_url || updatedTag.target_url || '',
        click_count: updatedTag.click_count || 0,
        created_at: updatedTag.created_at,
        updated_at: updatedTag.updated_at
      }
    });
  } catch (error: any) {
    console.error('Error configuring BizTag:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// GET /biztag/analytics - Get BizTag analytics
router.get('/analytics', async (req, res) => {
  try {
    const { bizcode } = req.query;

    if (!bizcode) {
      return res.status(400).json({
        ok: false,
        error: 'BizCode is required'
      });
    }

    // Get analytics for the BizTag
    const result = await query(`
      SELECT 
        id,
        uid,
        bizcode,
        title,
        click_count,
        last_clicked,
        created_at
      FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizCode not found'
      });
    }

    const tag = result.rows[0];

    res.json({
      ok: true,
      data: {
        bizcode: tag.bizcode,
        title: tag.title || 'Untitled BizTag',
        total_scans: tag.click_count || 0,
        unique_scans: Math.floor((tag.click_count || 0) * 0.7),
        last_scan: tag.last_clicked,
        created_at: tag.created_at
      }
    });
  } catch (error: any) {
    console.error('Error fetching BizTag analytics:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

// POST /biztag/scan - Record a scan event
router.post('/scan', async (req, res) => {
  try {
    const { bizcode, client_ip, user_agent, resolved_url } = req.body;

    if (!bizcode) {
      return res.status(400).json({
        ok: false,
        error: 'BizCode is required'
      });
    }

    // Find the BizTag
    const tagResult = await query(`
      SELECT id FROM app.nfc_tags 
      WHERE bizcode = $1 AND deleted_at IS NULL
    `, [bizcode]);

    if (tagResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: 'BizCode not found'
      });
    }

    const tagId = tagResult.rows[0].id;

    // Update click count
    await query(`
      UPDATE app.nfc_tags 
      SET click_count = COALESCE(click_count, 0) + 1, 
          last_clicked = NOW(),
          updated_at = NOW()
      WHERE id = $1
    `, [tagId]);

    // Record redirect event
    try {
      await query(`
        INSERT INTO app.nfc_redirects (nfc_tag_id, resolved_url, client_ip, user_agent)
        VALUES ($1, $2, $3, $4)
      `, [tagId, resolved_url, client_ip, user_agent]);
    } catch (error) {
      console.error('Failed to record redirect:', error);
    }

    res.json({
      ok: true,
      message: 'Scan recorded successfully'
    });
  } catch (error: any) {
    console.error('Error recording scan:', error);
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

export default router;

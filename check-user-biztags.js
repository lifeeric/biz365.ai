/**
 * Check user's BizTags in database to identify format issues
 */

const { Pool } = require('pg');

async function checkUserBizTags() {
  console.log('🔍 Checking User BizTags in Database...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Find the admin user
    console.log('1️⃣ Finding admin user...');
    
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, ['admin@biz365.ai']);
    
    if (userResult.rows.length === 0) {
      console.log('❌ Admin user not found');
      await pool.end();
      return;
    }
    
    const user = userResult.rows[0];
    console.log('✅ Admin user found:');
    console.log(`   ID: ${user.id}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Name: ${user.first_name} ${user.last_name}`);
    
    // Check all NFC tags for this user
    console.log('\n2️⃣ Checking NFC tags for admin user...');
    
    const tagsResult = await pool.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        description,
        active_target_url as redirect_url,
        click_count as total_scans,
        last_clicked as last_scan,
        is_active,
        created_at,
        updated_at,
        user_id,
        created_by
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [user.id]);
    
    console.log(`✅ Found ${tagsResult.rows.length} NFC tags for admin user`);
    
    if (tagsResult.rows.length > 0) {
      console.log('\n3️⃣ NFC Tags Details:');
      tagsResult.rows.forEach((tag, index) => {
        console.log(`\n   Tag ${index + 1}:`);
        console.log(`     ID: ${tag.id}`);
        console.log(`     UID: ${tag.uid}`);
        console.log(`     BizCode: ${tag.bizcode}`);
        console.log(`     Name: ${tag.name || 'Untitled'}`);
        console.log(`     Active: ${tag.is_active}`);
        console.log(`     Created: ${tag.created_at}`);
        
        // Check BizCode format
        if (tag.bizcode) {
          const isValidFormat = tag.bizcode.match(/^BZ[A-Z0-9]{6}$/);
          console.log(`     BizCode Format: ${isValidFormat ? '✅ Valid' : '❌ Invalid'}`);
          if (!isValidFormat) {
            console.log(`     ❌ Invalid format: "${tag.bizcode}" should be BZ + 6 alphanumeric characters`);
          }
        } else {
          console.log(`     ❌ No BizCode set`);
        }
      });
    } else {
      console.log('\n3️⃣ No NFC tags found for admin user');
    }
    
    // Check all NFC tags in the database (regardless of user)
    console.log('\n4️⃣ Checking all NFC tags in database...');
    
    const allTagsResult = await pool.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        user_id,
        created_at
      FROM app.nfc_tags 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    console.log(`✅ Found ${allTagsResult.rows.length} total NFC tags in database`);
    
    if (allTagsResult.rows.length > 0) {
      console.log('\n5️⃣ Recent NFC Tags:');
      allTagsResult.rows.forEach((tag, index) => {
        console.log(`\n   Tag ${index + 1}:`);
        console.log(`     ID: ${tag.id}`);
        console.log(`     UID: ${tag.uid}`);
        console.log(`     BizCode: ${tag.bizcode}`);
        console.log(`     Name: ${tag.name || 'Untitled'}`);
        console.log(`     User ID: ${tag.user_id}`);
        console.log(`     Created: ${tag.created_at}`);
        
        // Check BizCode format
        if (tag.bizcode) {
          const isValidFormat = tag.bizcode.match(/^BZ[A-Z0-9]{6}$/);
          console.log(`     BizCode Format: ${isValidFormat ? '✅ Valid' : '❌ Invalid'}`);
          if (!isValidFormat) {
            console.log(`     ❌ Invalid format: "${tag.bizcode}" should be BZ + 6 alphanumeric characters`);
          }
        } else {
          console.log(`     ❌ No BizCode set`);
        }
      });
    }
    
    await pool.end();
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
    await pool.end();
  }
}

checkUserBizTags().catch(console.error);

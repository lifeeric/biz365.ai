/**
 * Assign NFC tags to admin user
 */

const { Pool } = require('pg');

async function assignTagsToAdmin() {
  console.log('🔍 Assigning NFC Tags to Admin User...\n');
  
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
    
    // Find NFC tags with null user_id
    console.log('\n2️⃣ Finding unassigned NFC tags...');
    
    const tagsResult = await pool.query(`
      SELECT id, uid, bizcode, title
      FROM app.nfc_tags 
      WHERE user_id IS NULL AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 5
    `);
    
    console.log(`✅ Found ${tagsResult.rows.length} unassigned NFC tags`);
    
    if (tagsResult.rows.length === 0) {
      console.log('❌ No unassigned NFC tags found');
      await pool.end();
      return;
    }
    
    // Assign the first 3 tags to the admin user
    console.log('\n3️⃣ Assigning NFC tags to admin user...');
    
    const tagIds = tagsResult.rows.slice(0, 3).map(tag => tag.id);
    
    const updateResult = await pool.query(`
      UPDATE app.nfc_tags 
      SET 
        user_id = $1,
        updated_at = NOW()
      WHERE id = ANY($2) AND deleted_at IS NULL
    `, [user.id, tagIds]);
    
    console.log(`✅ Assigned ${updateResult.rowCount} NFC tags to admin user`);
    
    // Verify the assignment
    console.log('\n4️⃣ Verifying assignment...');
    
    const verifyResult = await pool.query(`
      SELECT 
        id,
        uid,
        bizcode,
        title as name,
        user_id,
        created_at
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [user.id]);
    
    console.log(`✅ Admin user now has ${verifyResult.rows.length} NFC tags:`);
    
    verifyResult.rows.forEach((tag, index) => {
      console.log(`\n   Tag ${index + 1}:`);
      console.log(`     ID: ${tag.id}`);
      console.log(`     UID: ${tag.uid}`);
      console.log(`     BizCode: ${tag.bizcode}`);
      console.log(`     Name: ${tag.name || 'Untitled'}`);
      console.log(`     User ID: ${tag.user_id}`);
    });
    
    await pool.end();
    
    console.log('\n🎉 NFC tags successfully assigned to admin user!');
    console.log('✅ The /nfc/tags/user endpoint should now return these tags');
    
  } catch (error) {
    console.error('❌ Assignment failed:', error.message);
    await pool.end();
  }
}

assignTagsToAdmin().catch(console.error);

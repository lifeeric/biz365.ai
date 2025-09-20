/**
 * Assign NFC tags to the user cmwork4ai@gmail.com
 */

const { Pool } = require('pg');

async function assignTagsToUser() {
  console.log('🔍 Assigning NFC Tags to User cmwork4ai@gmail.com...\n');
  
  const pool = new Pool({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
    ssl: false
  });
  
  try {
    // Find the user
    console.log('1️⃣ Finding user cmwork4ai@gmail.com...');
    
    const userResult = await pool.query(`
      SELECT id, email, first_name, last_name
      FROM app.users 
      WHERE email = $1 AND deleted_at IS NULL
    `, ['cmwork4ai@gmail.com']);
    
    if (userResult.rows.length === 0) {
      console.log('❌ User cmwork4ai@gmail.com not found');
      console.log('Creating user...');
      
      // Create the user
      const createUserResult = await pool.query(`
        INSERT INTO app.users (
          id, email, first_name, last_name,
          email_verified_at, onboarding_completed, is_active,
          created_at, updated_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3,
          NOW(), true, true,
          NOW(), NOW()
        ) RETURNING id, email, first_name, last_name
      `, ['cmwork4ai@gmail.com', 'Bhavin', 'Mali']);
      
      const newUser = createUserResult.rows[0];
      console.log('✅ User created:');
      console.log(`   ID: ${newUser.id}`);
      console.log(`   Email: ${newUser.email}`);
      console.log(`   Name: ${newUser.first_name} ${newUser.last_name}`);
      
      var user = newUser;
    } else {
      user = userResult.rows[0];
      console.log('✅ User found:');
      console.log(`   ID: ${user.id}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Name: ${user.first_name} ${user.last_name}`);
    }
    
    // Check current tags for this user
    console.log('\n2️⃣ Checking current tags for user...');
    
    const currentTagsResult = await pool.query(`
      SELECT COUNT(*) as count
      FROM app.nfc_tags 
      WHERE user_id = $1 AND deleted_at IS NULL
    `, [user.id]);
    
    const currentCount = parseInt(currentTagsResult.rows[0].count);
    console.log(`📊 Current tags for user: ${currentCount}`);
    
    if (currentCount > 0) {
      console.log('✅ User already has tags assigned');
      await pool.end();
      return;
    }
    
    // Find unassigned NFC tags
    console.log('\n3️⃣ Finding unassigned NFC tags...');
    
    const unassignedTagsResult = await pool.query(`
      SELECT id, uid, bizcode, title
      FROM app.nfc_tags 
      WHERE user_id IS NULL AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 5
    `);
    
    console.log(`✅ Found ${unassignedTagsResult.rows.length} unassigned NFC tags`);
    
    if (unassignedTagsResult.rows.length === 0) {
      console.log('❌ No unassigned NFC tags found');
      await pool.end();
      return;
    }
    
    // Assign the first 3 tags to the user
    console.log('\n4️⃣ Assigning NFC tags to user...');
    
    const tagIds = unassignedTagsResult.rows.slice(0, 3).map(tag => tag.id);
    
    const updateResult = await pool.query(`
      UPDATE app.nfc_tags 
      SET 
        user_id = $1,
        updated_at = NOW()
      WHERE id = ANY($2) AND deleted_at IS NULL
    `, [user.id, tagIds]);
    
    console.log(`✅ Assigned ${updateResult.rowCount} NFC tags to user`);
    
    // Verify the assignment
    console.log('\n5️⃣ Verifying assignment...');
    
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
    
    console.log(`✅ User now has ${verifyResult.rows.length} NFC tags:`);
    
    verifyResult.rows.forEach((tag, index) => {
      console.log(`\n   Tag ${index + 1}:`);
      console.log(`     ID: ${tag.id}`);
      console.log(`     UID: ${tag.uid}`);
      console.log(`     BizCode: ${tag.bizcode}`);
      console.log(`     Name: ${tag.name || 'Untitled'}`);
      console.log(`     User ID: ${tag.user_id}`);
    });
    
    await pool.end();
    
    console.log('\n🎉 NFC tags successfully assigned to user cmwork4ai@gmail.com!');
    console.log('✅ The /nfc/tags/user endpoint should now return these tags');
    
  } catch (error) {
    console.error('❌ Assignment failed:', error.message);
    await pool.end();
  }
}

assignTagsToUser().catch(console.error);

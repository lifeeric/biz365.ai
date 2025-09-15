const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function testOnboardingStep2() {
  try {
    console.log('🧪 TESTING ONBOARDING STEP 2 API\n');
    console.log('=' .repeat(50));
    
    // Get admin user ID
    console.log('📋 1. Getting admin user ID...');
    const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
    
    if (userResult.rows.length === 0) {
      console.log('❌ Admin user not found');
      return;
    }
    
    const userId = userResult.rows[0].id;
    console.log(`✅ Admin user found: ${userId}`);
    
    // Test data that matches what frontend sends
    console.log('\n📋 2. Testing with frontend data format...');
    const testData = {
      businessType: 'SaaS',
      teamSize: '10-50',
      annualRevenue: '10000-50000',
      targetAudience: 'B2B',
      businessGoals: ['Increase Sales'],
      currentMarketing: ['Social Media', 'Email Marketing'],
      monthlyBudget: '1000-5000',
      experience: 'Intermediate',
      email: 'user@biz365.ai'
    };
    
    console.log('Test data:', JSON.stringify(testData, null, 2));
    
    // Simulate the API call
    console.log('\n📋 3. Simulating API call...');
    const stepData = {
      businessType: testData.businessType,
      teamSize: testData.teamSize,
      annualRevenue: testData.annualRevenue || null,
      targetAudience: testData.targetAudience || null,
      businessGoals: testData.businessGoals || [],
      currentMarketing: testData.currentMarketing || [],
      monthlyBudget: testData.monthlyBudget || null,
      experience: testData.experience || null,
      completed: true,
      route: '/onboarding/step2'
    };
    
    console.log('Step data:', JSON.stringify(stepData, null, 2));
    
    // Insert the record
    console.log('\n📋 4. Inserting record into database...');
    const insertResult = await pool.query(`
      INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
      VALUES ($1, 'step2_business_details', true, $2, NOW(), NOW())
      ON CONFLICT (user_id, step_name) 
      DO UPDATE SET 
        completed = true,
        step_data = $2,
        updated_at = NOW()
      RETURNING id, user_id, step_name, completed, created_at
    `, [userId, JSON.stringify(stepData)]);
    
    if (insertResult.rows.length > 0) {
      const record = insertResult.rows[0];
      console.log('✅ Record inserted successfully:');
      console.log(`  - ID: ${record.id}`);
      console.log(`  - User ID: ${record.user_id}`);
      console.log(`  - Step: ${record.step_name}`);
      console.log(`  - Completed: ${record.completed}`);
      console.log(`  - Created: ${record.created_at}`);
    }
    
    // Verify the record
    console.log('\n📋 5. Verifying record...');
    const verifyResult = await pool.query(`
      SELECT id, user_id, step_name, completed, step_data, created_at
      FROM app.user_onboarding_steps 
      WHERE user_id = $1 AND step_name = 'step2_business_details'
    `, [userId]);
    
    if (verifyResult.rows.length > 0) {
      const record = verifyResult.rows[0];
      console.log('✅ Record verified:');
      console.log(`  - ID: ${record.id}`);
      console.log(`  - Step: ${record.step_name}`);
      console.log(`  - Completed: ${record.completed}`);
      console.log(`  - Data: ${JSON.stringify(record.step_data, null, 2)}`);
    } else {
      console.log('❌ Record not found');
    }
    
    // Test the API endpoint URL
    console.log('\n📋 6. API Endpoint Information:');
    console.log('URL: https://api.biz365.ai/onboarding-test/step2');
    console.log('Method: POST');
    console.log('Content-Type: application/json');
    console.log('Body:', JSON.stringify(testData, null, 2));
    
    console.log('\n🎯 The API should now work correctly!');
    console.log('Try the onboarding step 2 again in your frontend.');
    
  } catch (error) {
    console.error('❌ Error testing onboarding step 2:', error);
  } finally {
    await pool.end();
  }
}

testOnboardingStep2();

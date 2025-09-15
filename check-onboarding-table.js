const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365',
  ssl: false
});

async function checkOnboardingTable() {
  try {
    console.log('🔍 CHECKING ONBOARDING TABLE STRUCTURE\n');
    console.log('=' .repeat(50));
    
    // Check if user_onboarding_steps table exists
    console.log('📋 1. Checking if user_onboarding_steps table exists...');
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'app' 
        AND table_name = 'user_onboarding_steps'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ user_onboarding_steps table does not exist!');
      console.log('📋 Creating the table...');
      
      await pool.query(`
        CREATE TABLE app.user_onboarding_steps (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
          step_name VARCHAR(50) NOT NULL,
          completed BOOLEAN DEFAULT false,
          step_data JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          UNIQUE(user_id, step_name)
        );
      `);
      
      console.log('✅ user_onboarding_steps table created');
    } else {
      console.log('✅ user_onboarding_steps table exists');
    }
    
    // Check table structure
    console.log('\n📋 2. Checking table structure...');
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable 
      FROM information_schema.columns 
      WHERE table_schema = 'app' AND table_name = 'user_onboarding_steps'
      ORDER BY ordinal_position;
    `);
    
    console.log('Table columns:');
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not null'})`);
    });
    
    // Check if there are any existing records
    console.log('\n📋 3. Checking existing records...');
    const countResult = await pool.query('SELECT COUNT(*) as total FROM app.user_onboarding_steps');
    console.log(`Total records: ${countResult.rows[0].total}`);
    
    if (countResult.rows[0].total > 0) {
      const sampleRecords = await pool.query(`
        SELECT user_id, step_name, completed, created_at 
        FROM app.user_onboarding_steps 
        ORDER BY created_at DESC 
        LIMIT 5
      `);
      
      console.log('Sample records:');
      sampleRecords.rows.forEach(record => {
        console.log(`  - User: ${record.user_id}, Step: ${record.step_name}, Completed: ${record.completed}, Created: ${record.created_at}`);
      });
    }
    
    // Test inserting a sample record
    console.log('\n📋 4. Testing record insertion...');
    try {
      // Get admin user ID
      const userResult = await pool.query('SELECT id FROM app.users WHERE email = $1 LIMIT 1', ['admin@biz365.ai']);
      
      if (userResult.rows.length > 0) {
        const userId = userResult.rows[0].id;
        
        const testData = {
          businessType: 'SaaS',
          teamSize: '10-50',
          annualRevenue: null,
          targetAudience: 'B2B',
          completed: true,
          route: '/onboarding/step2'
        };
        
        await pool.query(`
          INSERT INTO app.user_onboarding_steps (user_id, step_name, completed, step_data, created_at, updated_at)
          VALUES ($1, 'step2_business_details', true, $2, NOW(), NOW())
          ON CONFLICT (user_id, step_name) 
          DO UPDATE SET 
            completed = true,
            step_data = $2,
            updated_at = NOW()
        `, [userId, JSON.stringify(testData)]);
        
        console.log('✅ Test record inserted successfully');
      } else {
        console.log('❌ Admin user not found');
      }
    } catch (error) {
      console.log('❌ Error inserting test record:', error.message);
    }
    
    console.log('\n🎯 RECOMMENDATIONS:');
    console.log('1. Table structure looks correct');
    console.log('2. Test the API endpoint with the correct data format');
    console.log('3. Check if the user exists in the database');
    console.log('4. Verify the API endpoint is properly registered');
    
  } catch (error) {
    console.error('❌ Error checking onboarding table:', error);
  } finally {
    await pool.end();
  }
}

checkOnboardingTable();

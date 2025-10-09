const fetch = require('node-fetch');
require('dotenv').config();

async function testProductionBackend() {
  console.log('🧪 Testing Production Backend...\n');
  
  try {
    // Test health endpoint
    console.log('1️⃣ Testing health endpoint...');
    const healthResponse = await fetch('https://api.biz365.ai/health');
    const healthData = await healthResponse.json();
    console.log(`   Status: ${healthResponse.status}`);
    console.log(`   Health data:`, healthData);
    
    // Test OAuth initiation and check for errors
    console.log('\n2️⃣ Testing OAuth initiation...');
    const oauthResponse = await fetch('https://api.biz365.ai/oauth/google?context=login', {
      method: 'GET',
      redirect: 'manual'
    });
    
    console.log(`   Status: ${oauthResponse.status}`);
    
    if (oauthResponse.status === 500) {
      console.log('   ❌ Server error!');
      const errorText = await oauthResponse.text();
      console.log(`   Error response:`, errorText);
    } else if (oauthResponse.status === 302) {
      console.log('   ✅ OAuth redirect working');
      const location = oauthResponse.headers.get('location');
      if (location) {
        const url = new URL(location);
        console.log(`   State parameter: ${url.searchParams.get('state')?.substring(0, 10)}...`);
      }
    }
    
    // Now check if the state was stored
    console.log('\n3️⃣ Checking database for stored state...');
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
      ssl: false
    });
    
    const client = await pool.connect();
    const statesResult = await client.query('SELECT COUNT(*) FROM app.oauth_states');
    console.log(`   Total states in database: ${statesResult.rows[0].count}`);
    
    if (parseInt(statesResult.rows[0].count) > 0) {
      console.log('   ✅ States are being stored!');
      const recentStates = await client.query(`
        SELECT state, context, created_at 
        FROM app.oauth_states 
        ORDER BY created_at DESC 
        LIMIT 5
      `);
      console.log(`   Recent states:`);
      recentStates.rows.forEach((state, index) => {
        console.log(`      ${index + 1}. ${state.state.substring(0, 10)}... (${state.context}) - ${state.created_at}`);
      });
    } else {
      console.log('   ❌ No states in database - OAuth initiation is not storing states');
    }
    
    client.release();
    await pool.end();
    
    console.log('\n🎯 Summary:');
    console.log(`   Backend health: ${healthData.status === 'healthy' ? '✅' : '❌'}`);
    console.log(`   OAuth initiation: ${oauthResponse.status === 302 ? '✅' : '❌'}`);
    console.log(`   State storage: ${parseInt(statesResult.rows[0].count) > 0 ? '✅' : '❌'}`);
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
  }
}

testProductionBackend();


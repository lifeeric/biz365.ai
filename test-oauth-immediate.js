const fetch = require('node-fetch');
const { Pool } = require('pg');
require('dotenv').config();

async function testOAuthWithImmediateCheck() {
  console.log('🧪 Testing OAuth with immediate database check...\n');
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: false
  });

  try {
    // Step 1: Initiate OAuth
    console.log('1️⃣ Initiating OAuth...');
    const initResponse = await fetch('https://api.biz365.ai/oauth/google?context=login', {
      method: 'GET',
      redirect: 'manual'
    });
    
    console.log(`   Status: ${initResponse.status}`);
    
    if (initResponse.status !== 302) {
      console.log(`❌ Expected 302 redirect, got ${initResponse.status}`);
      if (initResponse.status === 500) {
        console.log('   This indicates a server error in OAuth initiation');
      }
      return;
    }
    
    const location = initResponse.headers.get('location');
    const stateMatch = location?.match(/state=([^&]+)/);
    
    if (!stateMatch) {
      console.log('❌ Could not extract state from OAuth URL');
      return;
    }
    
    const state = stateMatch[1];
    console.log(`✅ OAuth initiated with state: ${state.substring(0, 10)}...`);
    
    // Step 2: Immediately check database
    console.log('\n2️⃣ Checking database immediately...');
    const client = await pool.connect();
    
    // Check all recent OAuth states
    const allStatesQuery = `
      SELECT id, state, context, created_at, expires_at, used_at
      FROM app.oauth_states 
      ORDER BY created_at DESC 
      LIMIT 10;
    `;
    
    const allStatesResult = await client.query(allStatesQuery);
    
    if (allStatesResult.rows.length > 0) {
      console.log(`✅ Found ${allStatesResult.rows.length} OAuth states in database:`);
      allStatesResult.rows.forEach((stateData, index) => {
        console.log(`   ${index + 1}. State: ${stateData.state.substring(0, 10)}...`);
        console.log(`      Context: ${stateData.context}`);
        console.log(`      Created: ${stateData.created_at}`);
        console.log(`      Expires: ${stateData.expires_at}`);
        console.log(`      Used: ${stateData.used_at || 'Not used'}`);
        console.log('');
      });
      
      // Check if our specific state is there
      const specificStateQuery = `
        SELECT id, state, context, created_at, expires_at, used_at
        FROM app.oauth_states 
        WHERE state = $1;
      `;
      
      const specificStateResult = await client.query(specificStateQuery, [state]);
      
      if (specificStateResult.rows.length > 0) {
        console.log('✅ Our specific OAuth state was stored successfully!');
      } else {
        console.log('❌ Our specific OAuth state was NOT stored');
        console.log('   This means there was an error during OAuth initiation');
      }
      
    } else {
      console.log('❌ No OAuth states found in database');
      console.log('   This means the OAuth initiation is failing to store states');
    }
    
    client.release();
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await pool.end();
  }
}

testOAuthWithImmediateCheck();

const fetch = require('node-fetch');

const API_BASE = 'https://api.biz365.ai';

async function debugGoogleOAuth() {
  try {
    console.log('🔍 Debugging Google OAuth Configuration...');
    
    // 1. Check if Google OAuth is properly configured
    console.log('\n1️⃣ Checking Google OAuth configuration...');
    
    // Test with a real Google OAuth flow
    const googleResponse = await fetch(`${API_BASE}/oauth/google`, {
      method: 'GET',
      redirect: 'manual'
    });
    
    if (googleResponse.status === 302) {
      const location = googleResponse.headers.get('location');
      console.log('✅ Google OAuth URL:', location);
      
      // Parse the URL to check configuration
      const url = new URL(location);
      const clientId = url.searchParams.get('client_id');
      const redirectUri = url.searchParams.get('redirect_uri');
      
      console.log('OAuth Configuration:');
      console.log('  - Client ID:', clientId);
      console.log('  - Redirect URI:', redirectUri);
      console.log('  - Scope:', url.searchParams.get('scope'));
      
      // Check if the redirect URI matches what's expected
      const expectedRedirectUri = `${API_BASE}/oauth/google/callback`;
      console.log('  - Expected Redirect URI:', expectedRedirectUri);
      console.log('  - Redirect URI Match:', redirectUri === expectedRedirectUri);
      
      if (redirectUri !== expectedRedirectUri) {
        console.log('❌ Redirect URI mismatch! This will cause OAuth to fail.');
        console.log('   The Google Console must have the redirect URI configured as:');
        console.log('   ', expectedRedirectUri);
      }
    }
    
    // 2. Test the callback endpoint directly
    console.log('\n2️⃣ Testing OAuth callback endpoint...');
    
    // Simulate a real OAuth callback with invalid code (to see the error)
    const callbackResponse = await fetch(`${API_BASE}/oauth/google/callback?code=invalid_code&state=test_state`, {
      method: 'GET',
      redirect: 'manual'
    });
    
    console.log('Callback Status:', callbackResponse.status);
    
    if (callbackResponse.status === 302) {
      const redirectLocation = callbackResponse.headers.get('location');
      console.log('Callback Redirect:', redirectLocation);
      
      if (redirectLocation && redirectLocation.includes('error')) {
        const errorUrl = new URL(redirectLocation);
        const error = errorUrl.searchParams.get('error');
        const errorDescription = errorUrl.searchParams.get('error_description');
        const message = errorUrl.searchParams.get('message');
        
        console.log('Error Details:');
        console.log('  - Error:', error);
        console.log('  - Error Description:', errorDescription);
        console.log('  - Message:', message);
      }
    }
    
    // 3. Check environment variables
    console.log('\n3️⃣ Checking OAuth environment variables...');
    
    // Test OAuth status endpoint to see what's configured
    const statusResponse = await fetch(`${API_BASE}/oauth/status`);
    const statusData = await statusResponse.json();
    console.log('OAuth Status:', statusData);
    
    // 4. Test if we can access the Google OAuth configuration
    console.log('\n4️⃣ Testing Google OAuth configuration access...');
    
    // Try to access the OAuth configuration endpoint
    try {
      const configResponse = await fetch(`${API_BASE}/oauth/config`, {
        method: 'GET'
      });
      
      if (configResponse.status === 200) {
        const configData = await configResponse.json();
        console.log('OAuth Config:', configData);
      } else {
        console.log('OAuth Config endpoint not available (status:', configResponse.status, ')');
      }
    } catch (error) {
      console.log('OAuth Config endpoint not available:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  }
}

debugGoogleOAuth();

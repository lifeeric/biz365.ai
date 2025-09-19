#!/bin/bash
# Docker Cookie Testing Script

echo "🍪 Testing Docker Cookie Management"
echo "=================================="

# Test 1: Check if OAuth endpoints are accessible
echo "\n1. Testing OAuth endpoints..."
if curl -f http://localhost:3000/oauth/status > /dev/null 2>&1; then
  echo "✅ OAuth status endpoint accessible"
else
  echo "❌ OAuth status endpoint not accessible"
fi

if curl -f http://localhost:3000/oauth/google > /dev/null 2>&1; then
  echo "✅ OAuth Google endpoint accessible"
else
  echo "❌ OAuth Google endpoint not accessible"
fi

# Test 2: Check cookie headers in OAuth response
echo "\n2. Testing cookie headers..."
COOKIE_HEADERS=$(curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" || echo "No Set-Cookie headers found")
if [ "$COOKIE_HEADERS" != "No Set-Cookie headers found" ]; then
  echo "✅ Cookie headers present: $COOKIE_HEADERS"
else
  echo "❌ No cookie headers found"
fi

# Test 3: Check CORS headers for cookie support
echo "\n3. Testing CORS headers..."
CORS_HEADERS=$(curl -I http://localhost:3000/oauth/status 2>/dev/null | grep -i "access-control" || echo "No CORS headers found")
if [ "$CORS_HEADERS" != "No CORS headers found" ]; then
  echo "✅ CORS headers present: $CORS_HEADERS"
else
  echo "❌ No CORS headers found"
fi

# Test 4: Check if cookie domain is set correctly
echo "\n4. Testing cookie domain configuration..."
if curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" | grep -i "domain=.biz365.ai" > /dev/null; then
  echo "✅ Cookie domain set to .biz365.ai"
else
  echo "❌ Cookie domain not set to .biz365.ai"
fi

# Test 5: Check if cookie security flags are set
echo "\n5. Testing cookie security flags..."
if curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" | grep -i "httponly" > /dev/null; then
  echo "✅ HttpOnly flag set"
else
  echo "❌ HttpOnly flag not set"
fi

if curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" | grep -i "secure" > /dev/null; then
  echo "✅ Secure flag set"
else
  echo "❌ Secure flag not set"
fi

if curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" | grep -i "samesite" > /dev/null; then
  echo "✅ SameSite flag set"
else
  echo "❌ SameSite flag not set"
fi

echo "\n🍪 Cookie testing completed!"

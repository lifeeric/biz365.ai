#!/bin/bash

# OTP System Test Script
# Usage: ./test-otp.sh [API_URL]

API_URL=${1:-"https://api.biz365.ai"}
TEST_EMAIL="test@biz365.ai"

echo "🧪 Testing OTP System at $API_URL"
echo "=================================="

# Test 1: Health Check
echo "1. Testing health endpoint..."
curl -s "$API_URL/health" | jq '.' || echo "❌ Health check failed"

echo -e "\n2. Testing OTP request for login..."
# Test 2: Request OTP
RESPONSE=$(curl -s -X POST "$API_URL/auth/request-otp" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"purpose\":\"login\"}")

echo "$RESPONSE" | jq '.'

# Check if request was successful
if echo "$RESPONSE" | jq -e '.ok' > /dev/null; then
  echo "✅ OTP request successful"
  
  # Extract OTP from server logs (development only)
  echo -e "\n3. Check server logs for OTP code (development mode)"
  echo "   Look for: [DEV] OTP for $TEST_EMAIL: XXXXXX"
  echo "   Enter the 6-digit code to test verification:"
  read -p "   OTP Code: " OTP_CODE
  
  if [ -n "$OTP_CODE" ]; then
    echo -e "\n4. Testing OTP verification..."
    VERIFY_RESPONSE=$(curl -s -X POST "$API_URL/auth/verify-otp" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$TEST_EMAIL\",\"code\":\"$OTP_CODE\"}")
    
    echo "$VERIFY_RESPONSE" | jq '.'
    
    if echo "$VERIFY_RESPONSE" | jq -e '.ok' > /dev/null; then
      echo "✅ OTP verification successful"
      echo "✅ JWT cookie should be set"
    else
      echo "❌ OTP verification failed"
    fi
  else
    echo "⏭️  Skipping OTP verification test"
  fi
else
  echo "❌ OTP request failed"
fi

echo -e "\n5. Testing rate limiting..."
# Test 3: Rate limiting (make multiple requests)
echo "   Making multiple requests to test rate limiting..."
for i in {1..5}; do
  echo "   Request $i:"
  curl -s -X POST "$API_URL/auth/request-otp" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"ratelimit@test.com\",\"purpose\":\"login\"}" | \
    jq -r '.error // .code // "success"'
done

echo -e "\n✅ OTP System Test Complete"
echo "=================================="
echo "📝 Notes:"
echo "   - In production, OTP codes are sent via email"
echo "   - In development, OTP codes are logged to console"
echo "   - Rate limiting should prevent abuse"
echo "   - JWT cookies are set for authenticated sessions"

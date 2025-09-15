#!/bin/bash
# Test both Password Login and OTP Login methods using curl
# Run this script to verify both authentication methods work

BASE_URL="https://api.biz365.ai"
TEST_EMAIL="admin@biz365.ai"
TEST_PASSWORD="admin123"  # Replace with actual password
TEST_OTP="123456"  # Replace with actual OTP

echo "🔐 Testing Authentication Methods"
echo "================================="

# Test 1: Password Login
echo ""
echo "1️⃣ Testing Password Login..."
curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
  -w "\nStatus: %{http_code}\n" \
  -o /dev/null

# Test 2: OTP Request
echo ""
echo "2️⃣ Testing OTP Request..."
curl -s -X POST "$BASE_URL/auth/request-otp" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"purpose\":\"login\"}" \
  -w "\nStatus: %{http_code}\n" \
  -o /dev/null

# Test 3: OTP Verification
echo ""
echo "3️⃣ Testing OTP Verification..."
curl -s -X POST "$BASE_URL/auth/verify-otp" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"code\":\"$TEST_OTP\"}" \
  -w "\nStatus: %{http_code}\n" \
  -o /dev/null

# Test 4: Password Registration
echo ""
echo "4️⃣ Testing Password Registration..."
curl -s -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test@biz365.ai\",\"firstName\":\"Test\",\"lastName\":\"User\",\"password\":\"test123\",\"mobile\":\"+1234567890\",\"countryCode\":\"+1\"}" \
  -w "\nStatus: %{http_code}\n" \
  -o /dev/null

echo ""
echo "🎉 Authentication Tests Complete!"
echo "================================="

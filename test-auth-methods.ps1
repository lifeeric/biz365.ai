# Test both Password Login and OTP Login methods
# Run this script to verify both authentication methods work

$baseUrl = "https://api.biz365.ai"
$testEmail = "admin@biz365.ai"
$testPassword = "admin123"  # Replace with actual password
$testOTP = "123456"  # Replace with actual OTP

Write-Host "🔐 Testing Authentication Methods" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan

# Test 1: Password Login
Write-Host "`n1️⃣ Testing Password Login..." -ForegroundColor Yellow
$loginBody = @{
    email = $testEmail
    password = $testPassword
} | ConvertTo-Json

try {
    $loginResponse = Invoke-WebRequest -Uri "$baseUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/json" -SessionVariable session
    Write-Host "✅ Password Login Success!" -ForegroundColor Green
    Write-Host "Response: $($loginResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Password Login Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Test 2: OTP Request
Write-Host "`n2️⃣ Testing OTP Request..." -ForegroundColor Yellow
$otpRequestBody = @{
    email = $testEmail
    purpose = "login"
} | ConvertTo-Json

try {
    $otpResponse = Invoke-WebRequest -Uri "$baseUrl/auth/request-otp" -Method POST -Body $otpRequestBody -ContentType "application/json"
    Write-Host "✅ OTP Request Success!" -ForegroundColor Green
    Write-Host "Response: $($otpResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ OTP Request Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Test 3: OTP Verification
Write-Host "`n3️⃣ Testing OTP Verification..." -ForegroundColor Yellow
$verifyBody = @{
    email = $testEmail
    code = $testOTP
} | ConvertTo-Json

try {
    $verifyResponse = Invoke-WebRequest -Uri "$baseUrl/auth/verify-otp" -Method POST -Body $verifyBody -ContentType "application/json"
    Write-Host "✅ OTP Verification Success!" -ForegroundColor Green
    Write-Host "Response: $($verifyResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ OTP Verification Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Test 4: Password Registration
Write-Host "`n4️⃣ Testing Password Registration..." -ForegroundColor Yellow
$registerBody = @{
    email = "test@biz365.ai"
    firstName = "Test"
    lastName = "User"
    password = "test123"
    mobile = "+1234567890"
    countryCode = "+1"
} | ConvertTo-Json

try {
    $registerResponse = Invoke-WebRequest -Uri "$baseUrl/auth/register" -Method POST -Body $registerBody -ContentType "application/json"
    Write-Host "✅ Password Registration Success!" -ForegroundColor Green
    Write-Host "Response: $($registerResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Password Registration Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

Write-Host "`n🎉 Authentication Tests Complete!" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan

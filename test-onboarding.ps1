# Test Onboarding API Endpoints
# This script tests the new onboarding routes

$baseUrl = "https://api.biz365.ai"
$testEmail = "admin@biz365.ai"
$testPassword = "admin123"  # Replace with actual password

Write-Host "🚀 Testing Onboarding API Endpoints" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

# Step 1: Login to get JWT token
Write-Host "`n1️⃣ Logging in to get JWT token..." -ForegroundColor Yellow
$loginBody = @{
    email = $testEmail
    password = $testPassword
} | ConvertTo-Json

try {
    $loginResponse = Invoke-WebRequest -Uri "$baseUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/json" -SessionVariable session
    Write-Host "✅ Login Success!" -ForegroundColor Green
    $loginData = $loginResponse.Content | ConvertFrom-Json
    Write-Host "Token received: $($loginData.token.Substring(0, 20))..." -ForegroundColor Gray
} catch {
    Write-Host "❌ Login Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    exit 1
}

# Step 2: Test Onboarding Step 1
Write-Host "`n2️⃣ Testing Onboarding Step 1 (Company Info)..." -ForegroundColor Yellow
$step1Body = @{
    companyName = "Test Company"
    industry = "Technology"
    subIndustry = "Software"
    numberOfBranches = 5
} | ConvertTo-Json

try {
    $step1Response = Invoke-WebRequest -Uri "$baseUrl/onboarding/step1" -Method POST -Body $step1Body -ContentType "application/json" -WebSession $session
    Write-Host "✅ Step 1 Success!" -ForegroundColor Green
    Write-Host "Response: $($step1Response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Step 1 Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Step 3: Test Onboarding Step 2
Write-Host "`n3️⃣ Testing Onboarding Step 2 (Business Details)..." -ForegroundColor Yellow
$step2Body = @{
    businessType = "SaaS"
    teamSize = "10-50"
    annualRevenue = "1000000"
    targetAudience = "Small Businesses"
} | ConvertTo-Json

try {
    $step2Response = Invoke-WebRequest -Uri "$baseUrl/onboarding/step2" -Method POST -Body $step2Body -ContentType "application/json" -WebSession $session
    Write-Host "✅ Step 2 Success!" -ForegroundColor Green
    Write-Host "Response: $($step2Response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Step 2 Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Step 4: Test Onboarding Step 3
Write-Host "`n4️⃣ Testing Onboarding Step 3 (Additional Info)..." -ForegroundColor Yellow
$step3Body = @{
    preferences = @{
        notifications = $true
        emailUpdates = $true
        smsUpdates = $false
    }
    goals = @("Increase Sales", "Improve Customer Experience")
    marketingChannels = @("Social Media", "Email Marketing")
} | ConvertTo-Json

try {
    $step3Response = Invoke-WebRequest -Uri "$baseUrl/onboarding/step3" -Method POST -Body $step3Body -ContentType "application/json" -WebSession $session
    Write-Host "✅ Step 3 Success!" -ForegroundColor Green
    Write-Host "Response: $($step3Response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Step 3 Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Step 5: Test Onboarding Status
Write-Host "`n5️⃣ Testing Onboarding Status..." -ForegroundColor Yellow
try {
    $statusResponse = Invoke-WebRequest -Uri "$baseUrl/onboarding/status" -Method GET -WebSession $session
    Write-Host "✅ Status Success!" -ForegroundColor Green
    Write-Host "Response: $($statusResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Status Failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

Write-Host "`n🎉 Onboarding API Tests Complete!" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

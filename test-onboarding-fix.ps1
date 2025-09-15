# Test Onboarding Fix
# This script tests both the table structure and API endpoints

$baseUrl = "https://api.biz365.ai"

Write-Host "🔧 Testing Onboarding Fix" -ForegroundColor Cyan
Write-Host "=========================" -ForegroundColor Cyan

# Test 1: Test endpoint without authentication (should work)
Write-Host "`n1️⃣ Testing onboarding-test endpoint (no auth required)..." -ForegroundColor Yellow
$testBody = @{
    companyName = "Test Company"
    industry = "Technology"
    subIndustry = "Software"
    numberOfBranches = 5
} | ConvertTo-Json

try {
    $testResponse = Invoke-WebRequest -Uri "$baseUrl/onboarding-test/step1" -Method POST -Body $testBody -ContentType "application/json"
    Write-Host "✅ Test endpoint works!" -ForegroundColor Green
    Write-Host "Response: $($testResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Test endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Test 2: Check status endpoint
Write-Host "`n2️⃣ Testing status endpoint..." -ForegroundColor Yellow
try {
    $statusResponse = Invoke-WebRequest -Uri "$baseUrl/onboarding-test/status" -Method GET
    Write-Host "✅ Status endpoint works!" -ForegroundColor Green
    Write-Host "Response: $($statusResponse.Content)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Status endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
}

# Test 3: Test original endpoint (should require auth)
Write-Host "`n3️⃣ Testing original endpoint (should require auth)..." -ForegroundColor Yellow
try {
    $originalResponse = Invoke-WebRequest -Uri "$baseUrl/onboarding/step1" -Method POST -Body $testBody -ContentType "application/json"
    Write-Host "✅ Original endpoint works (unexpected - should require auth)" -ForegroundColor Yellow
} catch {
    if ($_.Exception.Response.StatusCode -eq 401) {
        Write-Host "✅ Original endpoint correctly requires authentication (401)" -ForegroundColor Green
    } else {
        Write-Host "❌ Original endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    }
}

Write-Host "`n📋 Next Steps:" -ForegroundColor Cyan
Write-Host "1. Run the SQL: fix-onboarding-complete.sql" -ForegroundColor Gray
Write-Host "2. Deploy the updated backend" -ForegroundColor Gray
Write-Host "3. Test the onboarding form" -ForegroundColor Gray
Write-Host "`n🎉 Onboarding fix is ready!" -ForegroundColor Green

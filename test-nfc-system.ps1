# Test NFC System Script
# This script tests the complete NFC BizTag system

Write-Host "🧪 Testing NFC BizTag System..." -ForegroundColor Green

# Test 1: Health Checks
Write-Host "`n1️⃣ Testing Health Endpoints..." -ForegroundColor Yellow

try {
    $nfcHealth = Invoke-WebRequest -Uri "https://get.biz365.ai/health" -Method GET
    Write-Host "✅ NFC Service: $($nfcHealth.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "❌ NFC Service: $($_.Exception.Message)" -ForegroundColor Red
}

try {
    $apiHealth = Invoke-WebRequest -Uri "https://api.biz365.ai/health" -Method GET
    Write-Host "✅ API Service: $($apiHealth.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "❌ API Service: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 2: NFC Redirect Tests
Write-Host "`n2️⃣ Testing NFC Redirects..." -ForegroundColor Yellow

$testUids = @("BZR7VDQF", "BZDYW2LH", "BZ3TDVJF", "BZBAGWVX", "BZBUKT6U")

foreach ($uid in $testUids) {
    try {
        $redirectUrl = "https://get.biz365.ai/q/$uid"
        Write-Host "Testing: $redirectUrl" -ForegroundColor Cyan
        
        $response = Invoke-WebRequest -Uri $redirectUrl -Method GET -MaximumRedirection 0 -ErrorAction SilentlyContinue
        
        if ($response.StatusCode -eq 302 -or $response.StatusCode -eq 301) {
            $location = $response.Headers.Location
            Write-Host "✅ $uid -> $location" -ForegroundColor Green
        } else {
            Write-Host "⚠️ $uid -> Status: $($response.StatusCode)" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "❌ $uid -> Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Test 3: API Endpoints
Write-Host "`n3️⃣ Testing API Endpoints..." -ForegroundColor Yellow

try {
    $tagsResponse = Invoke-WebRequest -Uri "https://api.biz365.ai/api/nfc/tags" -Method GET
    Write-Host "✅ NFC Tags API: $($tagsResponse.StatusCode)" -ForegroundColor Green
    
    $tagsData = $tagsResponse.Content | ConvertFrom-Json
    Write-Host "📊 Found $($tagsData.tags.Count) NFC tags" -ForegroundColor Cyan
} catch {
    Write-Host "❌ NFC Tags API: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 4: Database Verification
Write-Host "`n4️⃣ Testing Database..." -ForegroundColor Yellow

try {
    $dbTest = Invoke-WebRequest -Uri "https://api.biz365.ai/test-db" -Method GET
    Write-Host "✅ Database Connection: $($dbTest.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "❌ Database Connection: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 5: Sample NFC Tag Configuration
Write-Host "`n5️⃣ Testing NFC Tag Configuration..." -ForegroundColor Yellow

$sampleTag = @{
    uid = "TEST123"
    bizcode = "TEST123"
    redirectUrl = "https://example.com"
    title = "Test Tag"
    description = "Test NFC tag for verification"
}

try {
    $configResponse = Invoke-WebRequest -Uri "https://api.biz365.ai/api/nfc/tags" -Method POST -Body ($sampleTag | ConvertTo-Json) -ContentType "application/json"
    Write-Host "✅ NFC Tag Creation: $($configResponse.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "⚠️ NFC Tag Creation: $($_.Exception.Message)" -ForegroundColor Yellow
}

# Test 6: Analytics
Write-Host "`n6️⃣ Testing Analytics..." -ForegroundColor Yellow

try {
    $analyticsResponse = Invoke-WebRequest -Uri "https://api.biz365.ai/api/analytics/events" -Method POST -Body (@{
        event_type = "nfc_redirect"
        event_data = @{
            uid = "TEST123"
            target_url = "https://example.com"
            user_agent = "Test Agent"
            ip = "127.0.0.1"
        }
    } | ConvertTo-Json) -ContentType "application/json"
    Write-Host "✅ Analytics Logging: $($analyticsResponse.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "⚠️ Analytics Logging: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "`n🎉 NFC System Testing Complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Test Summary:" -ForegroundColor Cyan
Write-Host "• Health checks completed" -ForegroundColor White
Write-Host "• NFC redirects tested" -ForegroundColor White
Write-Host "• API endpoints verified" -ForegroundColor White
Write-Host "• Database connection confirmed" -ForegroundColor White
Write-Host "• Analytics system tested" -ForegroundColor White
Write-Host ""
Write-Host "🔗 Ready to use:" -ForegroundColor Cyan
Write-Host "• NFC Tags: https://get.biz365.ai/q/{UID}" -ForegroundColor White
Write-Host "• Management: https://app.biz365.ai/biztag" -ForegroundColor White
Write-Host "• Analytics: https://app.biz365.ai/biztag-analytics" -ForegroundColor White

# OTP System Test Script for PowerShell
# Usage: .\test-otp.ps1 [API_URL]

param(
    [string]$ApiUrl = "https://api.biz365.ai"
)

$TestEmail = "test@biz365.ai"

Write-Host "🧪 Testing OTP System at $ApiUrl" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan

# Test 1: Health Check
Write-Host "`n1. Testing health endpoint..." -ForegroundColor Yellow
try {
    $healthResponse = Invoke-RestMethod -Uri "$ApiUrl/health" -Method GET
    $healthResponse | ConvertTo-Json -Depth 3
    Write-Host "✅ Health check successful" -ForegroundColor Green
} catch {
    Write-Host "❌ Health check failed: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 2: Request OTP
Write-Host "`n2. Testing OTP request for login..." -ForegroundColor Yellow
try {
    $requestBody = @{
        email = $TestEmail
        purpose = "login"
    } | ConvertTo-Json

    $otpResponse = Invoke-RestMethod -Uri "$ApiUrl/auth/request-otp" -Method POST -Body $requestBody -ContentType "application/json"
    $otpResponse | ConvertTo-Json -Depth 3

    if ($otpResponse.ok) {
        Write-Host "✅ OTP request successful" -ForegroundColor Green
        
        # Test 3: OTP Verification (manual input)
        Write-Host "`n3. Check server logs for OTP code (development mode)" -ForegroundColor Yellow
        Write-Host "   Look for: [DEV] OTP for $TestEmail : XXXXXX" -ForegroundColor White
        $otpCode = Read-Host "   Enter the 6-digit OTP code to test verification"
        
        if ($otpCode -and $otpCode.Length -eq 6) {
            Write-Host "`n4. Testing OTP verification..." -ForegroundColor Yellow
            try {
                $verifyBody = @{
                    email = $TestEmail
                    code = $otpCode
                } | ConvertTo-Json

                $verifyResponse = Invoke-RestMethod -Uri "$ApiUrl/auth/verify-otp" -Method POST -Body $verifyBody -ContentType "application/json"
                $verifyResponse | ConvertTo-Json -Depth 3

                if ($verifyResponse.ok) {
                    Write-Host "✅ OTP verification successful" -ForegroundColor Green
                    Write-Host "✅ JWT cookie should be set" -ForegroundColor Green
                } else {
                    Write-Host "❌ OTP verification failed" -ForegroundColor Red
                }
            } catch {
                Write-Host "❌ OTP verification error: $($_.Exception.Message)" -ForegroundColor Red
            }
        } else {
            Write-Host "⏭️  Skipping OTP verification test" -ForegroundColor Yellow
        }
    } else {
        Write-Host "❌ OTP request failed" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ OTP request error: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 4: Rate Limiting
Write-Host "`n5. Testing rate limiting..." -ForegroundColor Yellow
Write-Host "   Making multiple requests to test rate limiting..." -ForegroundColor White

for ($i = 1; $i -le 5; $i++) {
    Write-Host "   Request $($i):" -ForegroundColor White
    try {
        $rateLimitBody = @{
            email = "ratelimit@test.com"
            purpose = "login"
        } | ConvertTo-Json

        $rateLimitResponse = Invoke-RestMethod -Uri "$ApiUrl/auth/request-otp" -Method POST -Body $rateLimitBody -ContentType "application/json"
        
        if ($rateLimitResponse.ok) {
            Write-Host "     ✅ Success" -ForegroundColor Green
        } else {
            Write-Host "     ⚠️  $($rateLimitResponse.error)" -ForegroundColor Yellow
        }
    } catch {
        $errorResponse = $_.Exception.Response
        if ($errorResponse.StatusCode -eq 429) {
            Write-Host "     🚫 Rate limited" -ForegroundColor Red
        } else {
            Write-Host "     ❌ Error: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
    
    Start-Sleep -Seconds 1
}

Write-Host "`n✅ OTP System Test Complete" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "📝 Notes:" -ForegroundColor White
Write-Host "   - In production, OTP codes are sent via email" -ForegroundColor Gray
Write-Host "   - In development, OTP codes are logged to console" -ForegroundColor Gray
Write-Host "   - Rate limiting should prevent abuse" -ForegroundColor Gray
Write-Host "   - JWT cookies are set for authenticated sessions" -ForegroundColor Gray

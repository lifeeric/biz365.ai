# PowerShell Script to test Profile API endpoints
# This script tests all profile management functionality

Write-Host "🚀 Starting Profile API Tests..." -ForegroundColor Green

# Set environment variables
$env:API_BASE_URL = "http://localhost:3000"
$env:TEST_EMAIL = "test@example.com"
$env:TEST_PASSWORD = "testpassword123"

# Check if Node.js is available
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js not found. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Check if the server is running
Write-Host "🔍 Checking if server is running..." -ForegroundColor Yellow
try {
    $healthResponse = Invoke-RestMethod -Uri "$env:API_BASE_URL/health" -Method GET -TimeoutSec 5
    Write-Host "✅ Server is running and healthy" -ForegroundColor Green
    Write-Host "Server status: $($healthResponse | ConvertTo-Json -Compress)" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Server is not running or not accessible at $env:API_BASE_URL" -ForegroundColor Red
    Write-Host "Please start the server first with: npm run dev" -ForegroundColor Yellow
    exit 1
}

# Install node-fetch if not already installed
Write-Host "📦 Checking dependencies..." -ForegroundColor Yellow
try {
    $packageJson = Get-Content "package.json" | ConvertFrom-Json
    if (-not $packageJson.dependencies.'node-fetch') {
        Write-Host "Installing node-fetch..." -ForegroundColor Yellow
        npm install node-fetch@2
    }
} catch {
    Write-Host "Installing node-fetch..." -ForegroundColor Yellow
    npm install node-fetch@2
}

# Run the tests
Write-Host "🧪 Running Profile API tests..." -ForegroundColor Yellow
try {
    node test-profile-api.js
    Write-Host "✅ All tests completed successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Tests failed!" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

Write-Host "🎉 Profile API testing completed!" -ForegroundColor Green

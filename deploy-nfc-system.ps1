# Deploy NFC System Script
# This script deploys the complete NFC BizTag system

Write-Host "🚀 Starting NFC System Deployment..." -ForegroundColor Green

# 1. Import NFC tags from CSV
Write-Host "📥 Step 1: Importing 500 NFC tags from CSV..." -ForegroundColor Yellow
try {
    node import-nfc-tags.js
    Write-Host "✅ NFC tags imported successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to import NFC tags: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# 2. Deploy backend changes
Write-Host "🔧 Step 2: Deploying backend changes..." -ForegroundColor Yellow
try {
    git add .
    git commit -m "Deploy complete NFC BizTag system with analytics and Google Business Profile integration"
    git push origin master
    Write-Host "✅ Backend deployed successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to deploy backend: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# 3. Deploy NFC redirect service
Write-Host "🌐 Step 3: Deploying NFC redirect service..." -ForegroundColor Yellow
try {
    Set-Location "../nfc-links"
    git add .
    git commit -m "Update NFC redirect service with database integration and analytics"
    git push origin master
    Set-Location "../backend"
    Write-Host "✅ NFC redirect service deployed successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to deploy NFC redirect service: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# 4. Deploy frontend changes
Write-Host "🎨 Step 4: Deploying frontend changes..." -ForegroundColor Yellow
try {
    Set-Location "../userdashbord"
    git add .
    git commit -m "Add BizTag management interface with Google Business Profile integration and analytics"
    git push origin master
    Set-Location "../backend"
    Write-Host "✅ Frontend deployed successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to deploy frontend: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# 5. Test the system
Write-Host "🧪 Step 5: Testing NFC system..." -ForegroundColor Yellow
try {
    # Test NFC redirect service
    $testResponse = Invoke-WebRequest -Uri "https://get.biz365.ai/health" -Method GET
    if ($testResponse.StatusCode -eq 200) {
        Write-Host "✅ NFC redirect service is healthy!" -ForegroundColor Green
    } else {
        Write-Host "⚠️ NFC redirect service returned status: $($testResponse.StatusCode)" -ForegroundColor Yellow
    }
    
    # Test backend API
    $apiResponse = Invoke-WebRequest -Uri "https://api.biz365.ai/health" -Method GET
    if ($apiResponse.StatusCode -eq 200) {
        Write-Host "✅ Backend API is healthy!" -ForegroundColor Green
    } else {
        Write-Host "⚠️ Backend API returned status: $($apiResponse.StatusCode)" -ForegroundColor Yellow
    }
    
} catch {
    Write-Host "⚠️ Testing failed (this might be normal if services are still deploying): $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "🎉 NFC System Deployment Complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next Steps:" -ForegroundColor Cyan
Write-Host "1. Wait 2-3 minutes for all services to deploy" -ForegroundColor White
Write-Host "2. Test NFC tags by visiting: https://get.biz365.ai/q/BZR7VDQF" -ForegroundColor White
Write-Host "3. Access BizTag management at: https://app.biz365.ai/biztag" -ForegroundColor White
Write-Host "4. View analytics at: https://app.biz365.ai/biztag-analytics" -ForegroundColor White
Write-Host ""
Write-Host "🔗 Important URLs:" -ForegroundColor Cyan
Write-Host "• NFC Redirect Service: https://get.biz365.ai" -ForegroundColor White
Write-Host "• Backend API: https://api.biz365.ai" -ForegroundColor White
Write-Host "• User Dashboard: https://app.biz365.ai" -ForegroundColor White

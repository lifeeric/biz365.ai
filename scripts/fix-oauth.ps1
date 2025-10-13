# OAuth Fix Script - Run this to fix the Google signup issue

Write-Host "🔧 FIXING OAUTH GOOGLE SIGNUP ISSUE..." -ForegroundColor Yellow
Write-Host ""

# Step 1: Stop services
Write-Host "1️⃣  Stopping Docker services..." -ForegroundColor Cyan
docker-compose down
Start-Sleep -Seconds 3

# Step 2: Start services
Write-Host ""
Write-Host "2️⃣  Starting Docker services (this may take 30-60 seconds)..." -ForegroundColor Cyan
docker-compose up -d --build

# Wait for services to be ready
Write-Host ""
Write-Host "⏳ Waiting for services to initialize..." -ForegroundColor Yellow
Start-Sleep -Seconds 20

# Step 3: Check status
Write-Host ""
Write-Host "3️⃣  Checking service status..." -ForegroundColor Cyan
docker-compose ps

# Step 4: Clear expired OAuth states
Write-Host ""
Write-Host "4️⃣  Clearing expired OAuth states..." -ForegroundColor Cyan
node -e "const { Pool } = require('pg'); require('dotenv').config({ path: './docker-compose.env' }); const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false }); pool.query('DELETE FROM app.oauth_states WHERE expires_at < NOW();').then(r => { console.log('✅ Cleared', r.rowCount, 'expired OAuth states'); pool.end(); }).catch(e => { console.error('❌ Error:', e.message); pool.end(); });"

# Step 5: Verify Redis
Write-Host ""
Write-Host "5️⃣  Verifying Redis connection..." -ForegroundColor Cyan
$redisCheck = docker-compose exec -T redis redis-cli PING 2>$null
if ($redisCheck -like "*PONG*") {
    Write-Host "✅ Redis is running" -ForegroundColor Green
} else {
    Write-Host "❌ Redis is not responding" -ForegroundColor Red
}

# Step 6: Done
Write-Host ""
Write-Host "=" * 60 -ForegroundColor Green
Write-Host "✅ OAUTH FIX COMPLETE!" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Green
Write-Host ""
Write-Host "🧪 NOW TEST THE SIGNUP FLOW:" -ForegroundColor Yellow
Write-Host "   1. Open browser in Incognito/Private mode" -ForegroundColor White
Write-Host "   2. Go to: https://app.biz365.ai" -ForegroundColor White
Write-Host "   3. Click 'Sign Up'" -ForegroundColor White
Write-Host "   4. Click 'Continue with Google'" -ForegroundColor White
Write-Host "   5. Should redirect to dashboard automatically ✅" -ForegroundColor White
Write-Host ""
Write-Host "📊 To monitor logs during signup:" -ForegroundColor Cyan
Write-Host "   docker-compose logs -f backend" -ForegroundColor White
Write-Host ""

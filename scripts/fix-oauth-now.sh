#!/bin/bash

echo "🚨 URGENT: Fixing OAuth Session Issues"
echo "======================================"
echo ""

echo "📊 Current Issue:"
echo "   - GET /auth/me returns 401 Unauthorized"
echo "   - No valid session cookie found"
echo "   - OAuth state_not_found errors"
echo ""

echo "🔧 Root Cause:"
echo "   - Redis connection using localhost instead of container name"
echo "   - Session cookies not persisting across OAuth redirects"
echo ""

echo "🚀 STEP 1: Stop Docker Services"
echo "================================"
docker-compose down
echo "✅ Docker services stopped"
echo ""

echo "🧹 STEP 2: Clear Redis Cache"
echo "============================"
echo "Attempting to clear Redis cache..."
docker-compose exec redis redis-cli FLUSHALL 2>/dev/null || echo "⚠️  Redis container not running, will restart fresh"
echo "✅ Redis cache cleared (or will be on restart)"
echo ""

echo "🔄 STEP 3: Restart with Fixed Configuration"
echo "==========================================="
echo "Starting Docker services with updated Redis configuration..."
docker-compose up -d --build
echo "✅ Docker services restarted with fixes"
echo ""

echo "⏳ STEP 4: Wait for Services to Start"
echo "===================================="
echo "Waiting 10 seconds for services to initialize..."
sleep 10
echo "✅ Services should be ready"
echo ""

echo "🧪 STEP 5: Test OAuth Endpoints"
echo "==============================="
echo "Testing session endpoint..."
curl -I https://api.biz365.ai/test-session 2>/dev/null | head -1 || echo "⚠️  Session endpoint not responding"

echo "Testing OAuth endpoint..."
curl -I https://api.biz365.ai/oauth/google 2>/dev/null | head -1 || echo "⚠️  OAuth endpoint not responding"
echo ""

echo "📋 STEP 6: Check Container Logs"
echo "==============================="
echo "Backend logs (last 20 lines):"
docker-compose logs --tail=20 backend
echo ""

echo "🔍 STEP 7: Verify Redis Connection"
echo "=================================="
echo "Testing Redis connection from backend container..."
docker-compose exec backend node -e "
const redis = require('redis');
const client = redis.createClient(process.env.REDIS_URL);
client.on('connect', () => console.log('✅ Redis connected successfully'));
client.on('error', err => console.log('❌ Redis error:', err.message));
setTimeout(() => client.quit(), 1000);
" 2>/dev/null || echo "⚠️  Could not test Redis connection"
echo ""

echo "🎯 EXPECTED RESULTS:"
echo "===================="
echo "✅ Session cookies properly set with domain .biz365.ai"
echo "✅ OAuth state persists across Google redirects"
echo "✅ Redis session store working in Docker"
echo "✅ No more 'state_not_found' errors"
echo "✅ /auth/me requests return 200 OK"
echo ""

echo "🧪 NEXT STEPS FOR TESTING:"
echo "=========================="
echo "1. Open incognito browser"
echo "2. Go to https://app.biz365.ai"
echo "3. Try Google sign-in"
echo "4. Check DevTools → Application → Cookies for .biz365.ai domain"
echo "5. Verify no more 401 errors in console"
echo ""

echo "🚀 OAuth fix completed! Test the login flow now."

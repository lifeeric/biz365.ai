# 🚀 BIZ365 Backend Deployment Checklist

## ❌ **CRITICAL ISSUE: Missing Backend Environment Variables**

Your current environment variables are **frontend-only** (`VITE_*`). The backend server needs its own environment variables to run properly.

## 🔧 **Required Backend Environment Variables**

Add these to your **backend deployment environment** (Docker, Coolify, or wherever you deploy the backend):

```bash
# Node Environment
NODE_ENV=production

# Database Configuration
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres

# JWT Configuration
JWT_SECRET=315d9888830a05e474b5fc657b0c96cb5b7e8130f84dbf5c4ab550a938ac1e8af7be0f301f82a07ac720420875b7b979e8e0d62
JWT_EXPIRES_IN=7d
JWT_COOKIE_NAME=bz_sess

# Cookie Configuration
COOKIE_DOMAIN=.biz365.ai

# OAuth Configuration (Google)
GOOGLE_CLIENT_ID=374961881234567890-abcdefghijklmnopqrstuvwxyz123456.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret_here

# API URLs
API_URL=https://api.biz365.ai
APP_URL=https://app.biz365.ai
ADMIN_URL=https://admin.biz365.ai

# CORS Configuration
CORS_ALLOWED_ORIGINS=https://app.biz365.ai,https://admin.biz365.ai,https://biz365.ai,https://get.biz365.ai

# OAuth Redirect URLs
OAUTH_SUCCESS_REDIRECT=https://app.biz365.ai/auth/oauth/callback
OAUTH_ERROR_REDIRECT=https://app.biz365.ai/auth/error
OAUTH_ONBOARDING_REDIRECT=https://app.biz365.ai/onboarding/step1

# Server Configuration
PORT=3000
TRUST_PROXY=true
```

## 📋 **Deployment Steps**

### 1. **Add Environment Variables to Backend Deployment**
- Copy the environment variables above to your backend deployment platform
- Replace `your_google_client_secret_here` with your actual Google OAuth client secret
- Ensure all variables are set correctly

### 2. **Restart Backend Service**
- Restart your backend container/service
- Check logs for any startup errors

### 3. **Verify Deployment**
```bash
# Test health endpoint
curl https://api.biz365.ai/health

# Test OAuth status
curl https://api.biz365.ai/oauth/status

# Test OAuth debug
curl https://api.biz365.ai/oauth/debug
```

### 4. **Test OAuth Flow**
- Go to `https://app.biz365.ai/login`
- Click "Continue with Google"
- Verify redirect to Google OAuth
- Complete OAuth flow
- Verify redirect back to dashboard

## 🔍 **Troubleshooting**

### If server still shows "no available server":
1. Check backend container logs
2. Verify environment variables are loaded
3. Check database connectivity
4. Verify port 3000 is exposed

### If OAuth redirects fail:
1. Check `OAUTH_SUCCESS_REDIRECT` URL
2. Verify Google OAuth client configuration
3. Check CORS settings

### If authentication still fails:
1. Check JWT_SECRET is set correctly
2. Verify cookie domain settings
3. Check browser dev tools for cookie issues

## ✅ **Success Indicators**

- ✅ `https://api.biz365.ai/health` returns 200 OK
- ✅ `https://api.biz365.ai/oauth/status` returns proper JSON
- ✅ OAuth flow completes without errors
- ✅ User is redirected to dashboard after OAuth
- ✅ Frontend shows `isAuthenticated: true`

## 🚨 **Critical Notes**

- **DO NOT** put these backend environment variables in your frontend deployment
- **DO NOT** expose `JWT_SECRET` or `GOOGLE_CLIENT_SECRET` in frontend code
- **DO** keep backend and frontend environment variables separate
- **DO** restart the backend service after adding environment variables

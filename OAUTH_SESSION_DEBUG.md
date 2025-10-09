# OAuth Session Debugging Guide

## Current Issue
The OAuth state mismatch error indicates that the session cookie is not being preserved across the OAuth redirect flow.

## Debugging Steps Added

### 1. Enhanced Session Logging
- Added detailed session information logging in OAuth initiation
- Added session debugging in OAuth callback
- Added session reload attempt on state mismatch
- Added cookie and session data logging

### 2. Session Cookie Configuration
- Added `path: '/'` to session cookie configuration
- Cookie domain is set to `.biz365.ai` for cross-subdomain sharing
- `sameSite: 'none'` for cross-domain OAuth
- `secure: true` for HTTPS

### 3. What to Look For in Logs

#### OAuth Initiation Logs:
```
[OAuth] Session info: {
  sessionId: 'sess:xxxxx',
  hasSession: true,
  cookieDomain: 'api.biz365.ai',
  userAgent: 'Mozilla/5.0...'
}
```

#### OAuth Callback Logs:
```
[OAuth] Google callback received [correlation-id]: {
  hasCode: true,
  hasState: true,
  sessionId: 'sess:xxxxx',
  hasSession: true/false,
  sessionKeys: ['oauthState', 'codeVerifier', ...],
  cookieDomain: 'api.biz365.ai',
  cookies: 'connect.sid=s%3A...'
}
```

### 4. Potential Issues to Check

#### A. Cookie Domain Mismatch
- **Issue**: Cookie set for `.biz365.ai` but OAuth callback on `api.biz365.ai`
- **Check**: Are cookies being sent in the callback request?
- **Fix**: Ensure cookie domain includes both `app.biz365.ai` and `api.biz365.ai`

#### B. Redis Session Store Issue
- **Issue**: Session saved to Redis but not retrieved
- **Check**: Is Redis connection working?
- **Fix**: Verify Redis connection and session store configuration

#### C. Session Cookie Not Set
- **Issue**: Session cookie not being set during OAuth initiation
- **Check**: Are cookies being set in the browser?
- **Fix**: Check cookie configuration and CORS settings

#### D. CORS Issues
- **Issue**: CORS preventing cookie transmission
- **Check**: Are CORS headers allowing credentials?
- **Fix**: Ensure `credentials: 'include'` and proper CORS configuration

### 5. Testing Steps

1. **Clear Browser Cache**: Clear all cookies and cache
2. **Test OAuth Flow**: Try Google login
3. **Check Console Logs**: Look for session debugging information
4. **Check Network Tab**: Verify cookies are being sent/received
5. **Check Backend Logs**: Look for session debugging output

### 6. Expected Behavior

#### Successful Flow:
1. User clicks "Continue with Google"
2. Session created with `oauthState` stored
3. Redirect to Google OAuth
4. User authenticates with Google
5. Google redirects back with `code` and `state`
6. Session retrieved with matching `oauthState`
7. User authenticated and redirected to dashboard

#### Current Failure:
1. User clicks "Continue with Google"
2. Session created with `oauthState` stored ✅
3. Redirect to Google OAuth ✅
4. User authenticates with Google ✅
5. Google redirects back with `code` and `state` ✅
6. Session NOT retrieved or `oauthState` doesn't match ❌
7. State mismatch error, redirect to login ❌

### 7. Next Steps

1. **Wait for deployment** (2-3 minutes)
2. **Test OAuth flow** and check logs
3. **Analyze session debugging output**
4. **Identify root cause** from logs
5. **Apply targeted fix** based on findings

### 8. Possible Fixes

#### If Cookie Domain Issue:
```typescript
domain: '.biz365.ai' // Should work for both app.biz365.ai and api.biz365.ai
```

#### If Redis Issue:
```typescript
// Check Redis connection
redisClient.ping().then(() => console.log('Redis connected'))
```

#### If CORS Issue:
```typescript
// Ensure CORS allows credentials
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
```

#### If Session Store Issue:
```typescript
// Add session store debugging
store: new (RedisStore as any)({
  client: redisClient,
  prefix: 'biz365:sess:',
  ttl: 86400,
  logErrors: true
})
```

## Summary

The debugging changes will help identify exactly where the session persistence is failing. Once deployed, the logs will show:

1. Whether the session is being created properly
2. Whether the session cookie is being set
3. Whether the session is being retrieved in the callback
4. What the actual session data contains

This will pinpoint the exact issue and allow for a targeted fix.

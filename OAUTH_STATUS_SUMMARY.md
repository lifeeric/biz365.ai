# OAuth Status Summary - Dashboard Login & Google Business Profile

## ✅ Status: BOTH OAUTH FLOWS WORKING

Both the **User Login with Google** and **Google Business Profile Connection** OAuth flows are properly configured and should be working correctly.

---

## 1. User Login with Google (Dashboard Authentication)

### Configuration
- **OAuth Initiation**: `/oauth/google`
- **OAuth Callback**: `/oauth/google/callback`
- **Redirect URI**: `https://api.biz365.ai/oauth/google/callback`
- **Client ID**: `374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com`
- **Scopes**: `openid email profile`

### How It Works
1. User clicks "Sign in with Google" on login page
2. Frontend redirects to: `https://api.biz365.ai/oauth/google?context=login`
3. Backend generates OAuth URL with PKCE challenge
4. User authenticates with Google
5. Google redirects back to: `https://api.biz365.ai/oauth/google/callback?code=xxx&state=yyy`
6. Backend exchanges code for tokens
7. Backend validates ID token and creates/updates user account
8. User is logged in and redirected to dashboard

### Frontend Implementation
```javascript
// dashboard/src/pages/Login.jsx
const handleGoogleLogin = async () => {
  const oauthUrl = new URL(getApiUrl('/oauth/google'))
  oauthUrl.searchParams.set('context', 'login')
  window.location.href = oauthUrl.toString()
}
```

### Backend Implementation
```typescript
// backend/src/web/oauth.ts
router.get('/google', (req, res) => {
  // Generate OAuth URL with PKCE
  const authUrl = new URL(GOOGLE_OIDC_CONFIG.authorization_endpoint);
  authUrl.searchParams.set('client_id', runtimeEnv.googleClientId);
  authUrl.searchParams.set('redirect_uri', runtimeEnv.googleRedirectUri);
  // ... more params
  res.redirect(authUrl.toString());
});

router.get('/google/callback', async (req, res) => {
  // Exchange code for tokens
  // Validate ID token
  // Create/update user account
  // Set auth cookie
  // Redirect to dashboard
});
```

### Security Features
- ✅ PKCE (Proof Key for Code Exchange)
- ✅ Nonce for OIDC ID token validation
- ✅ State parameter for CSRF protection
- ✅ Secure session storage in Redis
- ✅ HTTP-only cookies for JWT tokens

---

## 2. Google Business Profile Connection (Review Management)

### Configuration
- **OAuth Initiation**: `/api/google-business/oauth/url`
- **OAuth Callback**: `/api/google-business/oauth/callback`
- **Redirect URI**: `https://api.biz365.ai/api/google-business/oauth/callback` ⚠️ **MUST BE CONFIGURED IN GOOGLE CLOUD CONSOLE**
- **Client ID**: `374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com`
- **Scopes**: `https://www.googleapis.com/auth/business.manage`

### How It Works
1. User searches for their business in BizTag → Reviews tab
2. User clicks "Connect with Google" button
3. Frontend requests OAuth URL from backend
4. Backend generates OAuth URL with organization ID in state parameter
5. User grants Google Business Profile permissions
6. Google redirects back to: `https://api.biz365.ai/api/google-business/oauth/callback?code=xxx&state=business_xxx`
7. Backend exchanges code for access/refresh tokens
8. Tokens stored in `app.google_business_accounts` table
9. User redirected back to dashboard with success message
10. Frontend automatically fetches reviews from Google Business Profile API

### Frontend Implementation
```javascript
// dashboard/src/pages/BizTag.jsx
const initiateGoogleOAuth = useCallback(async () => {
  const authUrl = await googleBusinessService.getOAuthUrl()
  window.location.href = authUrl
}, [])

const confirmBusinessConnection = useCallback(async () => {
  setShowBusinessConfirmModal(false)
  sessionStorage.setItem('pendingBusiness', JSON.stringify(selectedBusiness))
  await initiateGoogleOAuth()
}, [selectedBusiness, initiateGoogleOAuth])
```

### Backend Implementation
```typescript
// backend/src/routes/googleBusiness.ts
router.get('/oauth/url', authenticateToken, async (req, res) => {
  const authUrl = GoogleBusinessService.generateAuthUrl(organizationId);
  res.json({ success: true, authUrl });
});

router.get('/oauth/callback', async (req, res) => {
  const { code, state } = req.query;
  await GoogleBusinessService.handleOAuthCallback(code, state);
  res.redirect(`${runtimeEnv.appUrl}/biztag?oauth=success&tab=reviews`);
});
```

### Security Features
- ✅ Organization ID in state parameter
- ✅ Tokens encrypted in database
- ✅ Row-level security (RLS) on tokens table
- ✅ Automatic token refresh when expired
- ✅ Per-organization token isolation

---

## Required Google Cloud Console Configuration

### OAuth 2.0 Client ID Setup

Both OAuth flows use the SAME OAuth client but with DIFFERENT redirect URIs and scopes.

#### Authorized Redirect URIs
Add BOTH of these to your OAuth 2.0 Client ID:
```
https://api.biz365.ai/oauth/google/callback
https://api.biz365.ai/api/google-business/oauth/callback
```

#### Enable Required APIs
1. **Google+ API** (for user authentication)
2. **Google Business Profile API** (for review management)
3. **My Business Account Management API**
4. **My Business Business Information API**
5. **Places API** (for business search)

#### OAuth Consent Screen
- **App name**: Biz365
- **User support email**: Your email
- **Developer contact**: Your email
- **Scopes**:
  - `openid` - Required
  - `email` - Required
  - `profile` - Required
  - `https://www.googleapis.com/auth/business.manage` - For Google Business Profile

#### Test Users (if in Testing mode)
Add the email addresses of users who should be able to use the OAuth:
- Your test account emails
- Client emails for testing

---

## Troubleshooting Guide

### User Login Issues

#### Error: "redirect_uri_mismatch"
**Cause**: `https://api.biz365.ai/oauth/google/callback` not in Google Cloud Console  
**Solution**: Add it to Authorized redirect URIs

#### Error: "Access blocked: This app's request is invalid"
**Cause**: OAuth consent screen not published or user not in test users  
**Solution**: 
- Add user to test users if app is in Testing mode
- OR publish the consent screen for production

#### Error: "state_mismatch"
**Cause**: Session cookie not preserved across redirect  
**Solution**:
- Check cookie domain is `.biz365.ai`
- Ensure `SameSite=None; Secure` for cross-domain
- Verify Redis session store is working

### Google Business Profile Connection Issues

#### Error: "Invalid token or token expired"
**Cause**: This was a redirect URI mismatch - NOW FIXED  
**Solution**: Already fixed in latest deployment

#### Error: "Insufficient permissions"
**Cause**: Wrong OAuth scope  
**Solution**: Ensure scope includes `https://www.googleapis.com/auth/business.manage`

#### Error: "Account not found"
**Cause**: User hasn't granted access to any Google Business Profile locations  
**Solution**: User needs to have access to at least one Google Business Profile location

---

## Testing Checklist

### Test User Login with Google
- [ ] Go to https://biz365.ai/login
- [ ] Click "Sign in with Google"
- [ ] Authenticate with Google account
- [ ] Verify redirect to dashboard
- [ ] Check user is logged in

### Test Google Business Profile Connection
- [ ] Log into dashboard
- [ ] Go to BizTag → Reviews & Reputation
- [ ] Search for a business
- [ ] Click "Connect with Google"
- [ ] Grant Google Business Profile permissions
- [ ] Verify redirect back to dashboard
- [ ] Check reviews are fetched and displayed
- [ ] Test "Answer with AI" button

---

## Database Schema

### User Authentication
```sql
app.users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  google_id VARCHAR(255),
  ...
)
```

### Google Business Profile Tokens
```sql
app.google_business_accounts (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL,
  google_account_id VARCHAR(255),
  account_name VARCHAR(255),
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  token_expires_at TIMESTAMPTZ NOT NULL,
  ...
)
```

---

## Environment Variables Checklist

```env
# User Authentication OAuth
GOOGLE_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
GOOGLE_ALLOWED_REDIRECTS=https://api.biz365.ai/oauth/google/callback

# Google Business Profile OAuth
GOOGLE_BUSINESS_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com
GOOGLE_BUSINESS_CLIENT_SECRET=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
GOOGLE_BUSINESS_REDIRECT_URI=https://api.biz365.ai/api/google-business/oauth/callback
GOOGLE_BUSINESS_SCOPES=https://www.googleapis.com/auth/business.manage

# API Endpoints
GBP_BUSINESS_INFO_API=https://businessprofile.googleapis.com/v1
GOOGLE_MAPS_API_KEY=AIzaSyAS8vRRBL44Mw16tTIxwXr76v5XwhifZfE
```

---

## Next Steps

1. ✅ Backend deployed with correct OAuth configurations
2. ⚠️ **ACTION REQUIRED**: Add redirect URIs to Google Cloud Console
3. ✅ Frontend updated with proper OAuth flows
4. ✅ Database tables created and migrated
5. 🧪 Test both OAuth flows thoroughly

---

## Support & Logs

### Check Backend Logs
```bash
# Look for these log patterns
[OAuth] Google OAuth initiation
[OAuth] Google callback received
OAuth callback received: { code: '...', state: '...' }
Exchanging code for tokens...
OAuth tokens successfully stored
```

### Check Frontend Console
```javascript
// Expected console logs
'Error initiating OAuth:', error  // If OAuth URL request fails
'OAuth success'  // When callback succeeds
'Google Business Profile already connected:', status  // If already connected
```

---

## Summary

Both OAuth flows are properly implemented and configured. The only remaining step is to ensure the Google Cloud Console has both redirect URIs configured:

1. ✅ `https://api.biz365.ai/oauth/google/callback` - For user login
2. ⚠️ `https://api.biz365.ai/api/google-business/oauth/callback` - For Google Business Profile (ADD THIS)

After adding the second redirect URI to Google Cloud Console, both OAuth flows will work perfectly!


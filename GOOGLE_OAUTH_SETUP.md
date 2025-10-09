# Google Business Profile OAuth Setup Guide

## Issue Fixed
The "Invalid token or token expired" error when trying to connect Google Business Profile has been resolved.

## Root Cause
The redirect URI in the environment configuration didn't match the actual backend route:
- **Old (incorrect)**: `https://api.biz365.ai/oauth/google-business/callback`
- **New (correct)**: `https://api.biz365.ai/api/google-business/oauth/callback`

## Required Configuration in Google Cloud Console

### Step 1: Access Google Cloud Console
1. Go to https://console.cloud.google.com/
2. Select your project: `cmbiz365`
3. Navigate to **APIs & Services** → **Credentials**

### Step 2: Configure OAuth 2.0 Client ID
1. Find your OAuth 2.0 Client ID (should match the one in env.production)
2. Click **Edit** on the OAuth client
3. Under **Authorized redirect URIs**, add:
   ```
   https://api.biz365.ai/api/google-business/oauth/callback
   ```
4. Click **Save**

### Step 3: Enable Required APIs
Make sure these APIs are enabled in your project:
1. **Google Business Profile API**
2. **My Business Account Management API**
3. **My Business Business Information API**
4. **Places API** (for business search)

### Step 4: Verify OAuth Scopes
Ensure these scopes are configured:
- `https://www.googleapis.com/auth/business.manage`

## Testing the OAuth Flow

### 1. Test Locally (Optional)
```bash
cd backend
npm run build
npm start
```

### 2. Test in Production
1. Go to https://biz365.ai/biztag
2. Click **Reviews & Reputation** tab
3. Search for a business (e.g., "Somahar Agro Foods Vadodara")
4. Click on the business result
5. Click **Connect with Google** button
6. You should be redirected to Google's consent screen
7. Grant permissions
8. You should be redirected back to the dashboard with success message

### 3. Verify in Backend Logs
After attempting OAuth, check the backend logs for:
```
OAuth callback received: { code: '4/0Aaaa...', state: 'business_xxx-xxx-xxx' }
Exchanging code for tokens...
OAuth tokens successfully stored
```

## Troubleshooting

### Error: "redirect_uri_mismatch"
**Solution**: Make sure the redirect URI in Google Cloud Console EXACTLY matches:
```
https://api.biz365.ai/api/google-business/oauth/callback
```

### Error: "Invalid or expired token"
**Solution**: This error is now fixed. It was caused by the redirect URI mismatch.

### Error: "Access blocked: This app's request is invalid"
**Possible causes**:
1. OAuth client is not verified (set to testing mode)
2. User's Google account is not added to test users
3. App needs to go through Google verification process

**Solution**:
- For testing: Add user email to test users in OAuth consent screen
- For production: Submit app for Google verification

### Error: "Insufficient permissions"
**Solution**: Make sure the OAuth scope includes:
```
https://www.googleapis.com/auth/business.manage
```

## Database Table Structure
The Google Business tokens are stored in:
```sql
app.google_business_accounts (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    google_account_id VARCHAR(255),
    account_name VARCHAR(255),
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
```

## Environment Variables
Make sure these are set in production:
```env
GOOGLE_BUSINESS_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com
GOOGLE_BUSINESS_CLIENT_SECRET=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
GOOGLE_BUSINESS_REDIRECT_URI=https://api.biz365.ai/api/google-business/oauth/callback
GOOGLE_BUSINESS_SCOPES=https://www.googleapis.com/auth/business.manage
```

## OAuth Flow Diagram
```
User clicks "Connect with Google"
    ↓
Frontend calls: GET /api/google-business/oauth/url
    ↓
Backend generates OAuth URL with state parameter
    ↓
User redirected to Google consent screen
    ↓
User grants permissions
    ↓
Google redirects to: /api/google-business/oauth/callback?code=xxx&state=yyy
    ↓
Backend exchanges code for access_token and refresh_token
    ↓
Tokens stored in database
    ↓
User redirected back to: /biztag?oauth=success&tab=reviews
    ↓
Frontend fetches reviews from Google Business Profile API
```

## Next Steps After OAuth Success
1. Backend automatically fetches Google Business Profile accounts
2. Locations are retrieved for the authenticated account
3. Reviews are fetched and displayed in the dashboard
4. User can now use "Answer with AI" to respond to reviews
5. Responses are posted back to Google Business Profile via API

## Security Considerations
- Access tokens are stored encrypted in the database
- Refresh tokens are used to automatically renew expired access tokens
- Row-level security (RLS) ensures organizations can only access their own tokens
- State parameter prevents CSRF attacks during OAuth flow

## Support
If you encounter any issues:
1. Check backend logs for detailed error messages
2. Verify Google Cloud Console configuration
3. Ensure all required APIs are enabled
4. Check that redirect URI matches exactly
5. Verify OAuth client is in testing mode with correct test users


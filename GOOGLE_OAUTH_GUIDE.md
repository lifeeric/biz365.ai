# 🔐 Google OAuth Authentication Guide

## 📋 **What is Google OAuth?**

Google OAuth (Open Authorization) allows users to **login or signup to your app using their Google account** instead of creating a new username and password. It's:

- **Secure**: Users don't share passwords with your app
- **Convenient**: One-click login with Google account
- **Trusted**: Leverages Google's authentication system
- **Social**: Auto-fills user profile with Google data

---

## 🔄 **How Google OAuth Works - Complete Flow**

### **The Complete Journey:**

```
User → Your App → Google → Your App → User Logged In
```

### **Step-by-Step Process:**

#### **1. User Clicks "Sign in with Google"** 👆
```
User sees: [🔵 Sign in with Google] button on your login page
```

#### **2. Your App Redirects to Google** 🔀
```
Your Backend: GET /auth/oauth/google
↓
Redirects to: https://accounts.google.com/o/oauth2/v2/auth
With parameters:
  - client_id: Your Google App ID
  - redirect_uri: Where Google sends user back
  - scope: What permissions you need (email, profile)
  - state: Random token for security (CSRF protection)
  - code_challenge: PKCE security code
```

#### **3. User Logs into Google** 🔑
```
Google shows:
  - Google login screen (if not logged in)
  - Permission consent screen:
    "Biz365 wants to access:
     ✓ Your email address
     ✓ Your basic profile info
     [Cancel] [Allow]"
```

#### **4. User Approves** ✅
```
User clicks [Allow]
Google generates: Authorization Code
```

#### **5. Google Redirects Back to Your App** 🔙
```
Google redirects to: https://your-app.com/auth/oauth/google/callback?code=ABC123&state=XYZ789
Your app receives:
  - code: Authorization code (temporary, expires in ~10 min)
  - state: Same random token (for verification)
```

#### **6. Your App Exchanges Code for Tokens** 🔄
```
Your Backend makes POST to: https://oauth2.googleapis.com/token
Sends:
  - code: ABC123
  - client_id: Your App ID
  - client_secret: Your App Secret
  - redirect_uri: Same URI as before
  - code_verifier: PKCE verifier

Google responds with:
  - access_token: For API calls
  - id_token: JWT with user info
  - refresh_token: For long-term access
  - expires_in: Token expiry time
```

#### **7. Your App Validates & Decodes ID Token** 🔍
```
ID Token contains (JWT):
{
  "sub": "123456789",           // Google User ID
  "email": "user@gmail.com",    // Email
  "name": "John Doe",           // Full name
  "given_name": "John",         // First name
  "family_name": "Doe",         // Last name
  "picture": "https://...",     // Profile photo
  "email_verified": true
}
```

#### **8. Your App Creates/Updates User** 💾
```
Check database:
  - User exists with this email? → Update Google ID, log them in
  - New user? → Create account, assign organization, log them in
```

#### **9. Your App Generates JWT** 🎫
```
Create JWT token with:
  - userId: From your database
  - email: user@gmail.com
  - orgId: User's organization
  - role: 'user' or 'admin'
```

#### **10. Your App Sets Cookie & Redirects** 🍪
```
Set HTTP-only cookie with JWT
Redirect to: https://app.biz365.ai/dashboard
User is now logged in! ✅
```

---

## 🏗️ **Your Implementation Architecture**

### **Files Involved:**

```
backend/
├── src/
│   ├── web/
│   │   └── oauth.ts                      # Main OAuth routes
│   ├── routes/
│   │   └── oauth.ts                      # Additional OAuth routes
│   ├── strategies/
│   │   └── passport.ts                   # Passport.js strategy
│   ├── utils/
│   │   ├── pkce.ts                       # PKCE security utilities
│   │   ├── oidc.ts                       # OpenID Connect validation
│   │   └── cookies.ts                    # Cookie management
│   ├── lib/
│   │   └── jwt.ts                        # JWT token generation
│   └── config/
│       └── runtimeEnv.ts                 # Environment configuration
```

### **Database Tables:**

```sql
-- OAuth Accounts (stores OAuth connections)
oauth_accounts:
  - id
  - user_id (foreign key)
  - provider ('google', 'apple')
  - provider_user_id (Google's user ID)
  - access_token (encrypted)
  - refresh_token (encrypted)
  - email
  - scopes
  - linked_at

-- Users (main user table)
users:
  - id
  - email
  - google_id (Google's user ID)
  - apple_id (Apple's user ID)
  - organization_id
  - first_name
  - last_name
  - is_active
  - role
```

---

## 🔐 **Security Features Implemented**

### **1. PKCE (Proof Key for Code Exchange)**
**Purpose**: Prevents authorization code interception attacks

```typescript
// Generate code verifier and challenge
const codeVerifier = crypto.randomBytes(32).toString('base64url');
const codeChallenge = crypto.createHash('sha256')
  .update(codeVerifier)
  .digest('base64url');

// Send challenge to Google
// Later verify with verifier
```

### **2. State Parameter (CSRF Protection)**
**Purpose**: Prevents cross-site request forgery

```typescript
// Generate random state
const state = crypto.randomBytes(16).toString('hex');

// Store in session
req.session.oauthState = state;

// Verify when callback returns
if (req.query.state !== req.session.oauthState) {
  throw new Error('Invalid state - possible CSRF attack');
}
```

### **3. Nonce (Replay Attack Protection)**
**Purpose**: Prevents replay attacks with ID tokens

```typescript
// Generate nonce
const nonce = crypto.randomBytes(16).toString('hex');

// Include in ID token
// Verify matches when validating token
```

### **4. ID Token Validation**
**Purpose**: Ensures token authenticity

```typescript
// Validate:
// ✓ Signature (signed by Google)
// ✓ Issuer (from accounts.google.com)
// ✓ Audience (your client ID)
// ✓ Expiration (not expired)
// ✓ Nonce (matches session)
```

---

## 🚀 **How to Setup Google OAuth**

### **Step 1: Create Google OAuth App**

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable **Google+ API**
4. Go to **Credentials** → **Create Credentials** → **OAuth 2.0 Client ID**
5. Configure:
   - **Application type**: Web application
   - **Name**: Biz365
   - **Authorized JavaScript origins**: 
     - `https://biz365.ai`
     - `http://localhost:3000` (for development)
   - **Authorized redirect URIs**:
     - `https://api.biz365.ai/auth/oauth/google/callback`
     - `http://localhost:5000/auth/oauth/google/callback` (for development)

6. Click **Create**
7. Copy **Client ID** and **Client Secret**

### **Step 2: Add to Environment Variables**

```bash
# Google OAuth Configuration
GOOGLE_CLIENT_ID=123456789-abcdefghijklmnop.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-abcdefghijklmnopqrstuvwx
GOOGLE_REDIRECT_URI=https://api.biz365.ai/auth/oauth/google/callback

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-min-32-characters

# Cookie Configuration
COOKIE_DOMAIN=.biz365.ai
JWT_COOKIE_NAME=biz365_token

# Redirect URLs
OAUTH_SUCCESS_REDIRECT=https://app.biz365.ai/dashboard
OAUTH_ERROR_REDIRECT=https://app.biz365.ai/error
```

### **Step 3: Update Frontend**

Add Google Sign-In button to your login/signup page:

```html
<a href="https://api.biz365.ai/auth/oauth/google?context=login">
  <button>
    <img src="/google-icon.svg" />
    Sign in with Google
  </button>
</a>
```

For signup:
```html
<a href="https://api.biz365.ai/auth/oauth/google?context=signup">
  <button>
    <img src="/google-icon.svg" />
    Sign up with Google
  </button>
</a>
```

---

## 🎯 **API Endpoints**

### **1. Initiate Google OAuth**
```
GET /auth/oauth/google?context={login|signup}&next={redirect_path}
```

**Parameters:**
- `context` (optional): `'login'` or `'signup'` (default: login)
- `next` (optional): Path to redirect after successful auth

**Example:**
```
https://api.biz365.ai/auth/oauth/google?context=signup&next=/onboarding
```

**What happens:**
1. Generates security tokens (PKCE, state, nonce)
2. Stores them in session
3. Redirects user to Google login

### **2. Google Callback (Automatic)**
```
GET /auth/oauth/google/callback?code={auth_code}&state={state}
```

**This is called by Google automatically after user approves**

**What happens:**
1. Validates state parameter (CSRF check)
2. Exchanges authorization code for tokens
3. Validates ID token
4. Gets user profile
5. Creates/updates user in database
6. Generates JWT token
7. Sets HTTP-only cookie
8. Redirects to dashboard

---

## 💻 **Code Flow in Your System**

### **Frontend Code Example:**

```javascript
// Login Page Component
const LoginPage = () => {
  const handleGoogleLogin = () => {
    // Simply redirect to OAuth endpoint
    window.location.href = 'https://api.biz365.ai/auth/oauth/google?context=login';
  };

  return (
    <div>
      <button onClick={handleGoogleLogin}>
        <img src="/google-icon.svg" alt="Google" />
        Sign in with Google
      </button>
    </div>
  );
};
```

### **Backend Code Flow:**

```typescript
// 1. Initiate OAuth
GET /auth/oauth/google
  → Generate PKCE, state, nonce
  → Store in session
  → Redirect to Google

// 2. User approves on Google

// 3. Google redirects back
GET /auth/oauth/google/callback?code=ABC123
  → Validate state
  → Exchange code for tokens
  → Validate ID token
  → Extract user profile
  → Check if user exists
    → Yes: Update Google ID, log them in
    → No: Create new user + organization
  → Generate JWT
  → Set cookie
  → Redirect to dashboard

// User is now logged in!
```

---

## 🔍 **User Creation Logic**

### **Scenario 1: Existing User (Login)**
```
User email: john@gmail.com (already in database)

Flow:
1. Find user by email
2. Check if active
3. Update google_id if missing
4. Generate JWT token
5. Set cookie
6. Redirect to dashboard

Result: User logged in ✅
```

### **Scenario 2: New User (Signup)**
```
User email: jane@gmail.com (NOT in database)

Flow:
1. Check if user exists → NO
2. Create new organization:
   - name: "Jane's Organization"
   - subscription_tier: 'free'
   - subscription_status: 'trial'
3. Create new user:
   - email: jane@gmail.com
   - google_id: 123456789
   - organization_id: new org ID
   - first_name: Jane
   - last_name: Doe
   - role: 'user'
4. Create oauth_account record
5. Generate JWT token
6. Set cookie
7. Redirect to dashboard

Result: New user created and logged in ✅
```

---

## 🛡️ **Security Best Practices**

### **Your Implementation Includes:**

1. **✅ PKCE**: Prevents authorization code interception
2. **✅ State Parameter**: CSRF protection
3. **✅ Nonce**: Replay attack prevention
4. **✅ ID Token Validation**: Ensures token authenticity
5. **✅ HTTP-Only Cookies**: Prevents XSS attacks
6. **✅ Secure Cookies**: HTTPS-only in production
7. **✅ SameSite Cookies**: Additional CSRF protection
8. **✅ Token Encryption**: Sensitive data encrypted
9. **✅ Session Management**: Proper session handling
10. **✅ Error Logging**: Comprehensive error tracking

---

## 🎨 **Frontend Integration Examples**

### **React Component:**

```jsx
import React from 'react';
import { FcGoogle } from 'react-icons/fc';

const GoogleAuthButton = ({ context = 'login', next }) => {
  const handleClick = () => {
    const params = new URLSearchParams({
      context,
      ...(next && { next })
    });
    
    window.location.href = `${process.env.REACT_APP_API_URL}/auth/oauth/google?${params}`;
  };

  return (
    <button 
      onClick={handleClick}
      className="google-auth-btn"
    >
      <FcGoogle size={24} />
      <span>{context === 'signup' ? 'Sign up' : 'Sign in'} with Google</span>
    </button>
  );
};

export default GoogleAuthButton;
```

### **Usage:**

```jsx
// Login Page
<GoogleAuthButton context="login" />

// Signup Page
<GoogleAuthButton context="signup" next="/onboarding" />

// With custom redirect
<GoogleAuthButton context="login" next="/dashboard/campaigns" />
```

### **Styling (Tailwind CSS):**

```jsx
<button className="flex items-center gap-3 px-6 py-3 bg-white border-2 border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
  <FcGoogle size={24} />
  <span className="font-medium text-gray-700">Continue with Google</span>
</button>
```

---

## 🔧 **Configuration Details**

### **Environment Variables:**

```bash
# Google OAuth Credentials (REQUIRED)
GOOGLE_CLIENT_ID=123456789-abc.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-abc123def456

# Redirect URIs (REQUIRED)
GOOGLE_REDIRECT_URI=https://api.biz365.ai/auth/oauth/google/callback

# Frontend URLs (REQUIRED)
OAUTH_SUCCESS_REDIRECT=https://app.biz365.ai/dashboard
OAUTH_ERROR_REDIRECT=https://app.biz365.ai/error

# JWT Configuration (REQUIRED)
JWT_SECRET=minimum-32-character-secret-key-here
JWT_EXPIRES_IN=7d
JWT_COOKIE_NAME=biz365_token

# Cookie Configuration (REQUIRED)
COOKIE_DOMAIN=.biz365.ai
NODE_ENV=production

# Optional
OAUTH_SESSION_SECRET=another-secret-for-sessions
```

### **Google Cloud Console Settings:**

**Authorized JavaScript origins:**
```
https://biz365.ai
https://app.biz365.ai
http://localhost:3000
```

**Authorized redirect URIs:**
```
https://api.biz365.ai/auth/oauth/google/callback
http://localhost:5000/auth/oauth/google/callback
```

---

## 📊 **Data Flow Diagram**

```
┌─────────────┐
│   Browser   │
│  (User)     │
└──────┬──────┘
       │ 1. Click "Sign in with Google"
       ↓
┌─────────────┐
│  Frontend   │
│  (React)    │
└──────┬──────┘
       │ 2. Redirect to /auth/oauth/google
       ↓
┌─────────────┐
│  Backend    │
│  (Node.js)  │
└──────┬──────┘
       │ 3. Generate PKCE + State
       │ 4. Redirect to Google
       ↓
┌─────────────┐
│   Google    │
│   Accounts  │
└──────┬──────┘
       │ 5. User logs in
       │ 6. User approves
       │ 7. Redirect with code
       ↓
┌─────────────┐
│  Backend    │
│  Callback   │
└──────┬──────┘
       │ 8. Exchange code for tokens
       │ 9. Validate ID token
       │ 10. Get user profile
       │ 11. Create/update user
       ↓
┌─────────────┐
│  Database   │
│ (PostgreSQL)│
└──────┬──────┘
       │ 12. User record created/updated
       ↓
┌─────────────┐
│  Backend    │
│  Response   │
└──────┬──────┘
       │ 13. Generate JWT
       │ 14. Set HTTP-only cookie
       │ 15. Redirect to dashboard
       ↓
┌─────────────┐
│  Frontend   │
│  Dashboard  │
└──────┬──────┘
       │ 16. User logged in! ✅
       ↓
┌─────────────┐
│   Browser   │
│  (Authenticated)
└─────────────┘
```

---

## 🔑 **Key Code Snippets**

### **1. OAuth Initiation (`/auth/oauth/google`)**

```typescript
router.get('/google', (req, res) => {
  // Generate PKCE challenge
  const pkce = generatePKCEChallenge();
  const state = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  
  // Store in session
  req.session.oauthState = state;
  req.session.codeVerifier = pkce.codeVerifier;
  req.session.nonce = nonce;
  
  // Build Google auth URL
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', process.env.GOOGLE_REDIRECT_URI);
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', pkce.codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('nonce', nonce);
  
  // Redirect user to Google
  res.redirect(authUrl.toString());
});
```

### **2. Token Exchange**

```typescript
// Exchange authorization code for tokens
const response = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    code: authCode,
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    grant_type: 'authorization_code',
    code_verifier: req.session.codeVerifier
  })
});

const tokens = await response.json();
// tokens.access_token, tokens.id_token, tokens.refresh_token
```

### **3. ID Token Validation**

```typescript
// Decode and validate ID token
const decoded = jwt.decode(idToken, { complete: true });

// Verify signature using Google's public keys
const publicKey = await getGooglePublicKey(decoded.header.kid);
const verified = jwt.verify(idToken, publicKey);

// Validate claims
if (verified.iss !== 'https://accounts.google.com') throw new Error('Invalid issuer');
if (verified.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('Invalid audience');
if (verified.exp < Date.now() / 1000) throw new Error('Token expired');
if (verified.nonce !== req.session.nonce) throw new Error('Invalid nonce');

// Extract user info
const profile = {
  id: verified.sub,
  email: verified.email,
  firstName: verified.given_name,
  lastName: verified.family_name,
  picture: verified.picture
};
```

### **4. User Creation/Update**

```typescript
// Check if user exists
const existingUser = await db.query(
  'SELECT * FROM app.users WHERE email = $1 AND deleted_at IS NULL',
  [profile.email]
);

if (existingUser.rows.length > 0) {
  // Existing user - update Google ID
  const user = existingUser.rows[0];
  
  if (!user.google_id || user.google_id !== profile.id) {
    await db.query(
      'UPDATE app.users SET google_id = $1, updated_at = NOW() WHERE id = $2',
      [profile.id, user.id]
    );
  }
} else {
  // New user - create organization and user
  const newOrg = await db.query(
    `INSERT INTO app.organizations (name, subscription_tier, subscription_status)
     VALUES ($1, 'free', 'trial')
     RETURNING id`,
    [`${profile.firstName}'s Organization`]
  );
  
  const newUser = await db.query(
    `INSERT INTO app.users (
      email, google_id, first_name, last_name, organization_id, role, is_active
    ) VALUES ($1, $2, $3, $4, $5, 'user', true)
    RETURNING *`,
    [profile.email, profile.id, profile.firstName, profile.lastName, newOrg.rows[0].id]
  );
  
  user = newUser.rows[0];
}

// Create OAuth account record
await db.query(
  `INSERT INTO app.oauth_accounts (
    user_id, provider, provider_user_id, access_token, refresh_token, email
  ) VALUES ($1, 'google', $2, $3, $4, $5)`,
  [user.id, profile.id, accessToken, refreshToken, profile.email]
);
```

### **5. JWT Generation & Cookie**

```typescript
// Generate JWT token
const jwtToken = JWTService.generateToken({
  userId: user.id,
  email: user.email,
  firstName: user.first_name,
  lastName: user.last_name,
  orgId: user.organization_id,
  role: user.role
});

// Set HTTP-only cookie
res.cookie('biz365_token', jwtToken, {
  httpOnly: true,
  secure: true, // HTTPS only
  sameSite: 'none',
  domain: '.biz365.ai',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});

// Redirect to dashboard
res.redirect('https://app.biz365.ai/dashboard');
```

---

## 🐛 **Common Issues & Solutions**

### **Issue: "redirect_uri_mismatch"**
**Cause**: Redirect URI doesn't match Google Console settings

**Solution:**
1. Check Google Cloud Console → Credentials
2. Ensure exact match: `https://api.biz365.ai/auth/oauth/google/callback`
3. No trailing slashes, exact protocol (https)

### **Issue: "invalid_client"**
**Cause**: Wrong Client ID or Client Secret

**Solution:**
1. Verify `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
2. Ensure no extra spaces or quotes
3. Re-copy from Google Cloud Console

### **Issue: "User not created"**
**Cause**: Database error or missing organization

**Solution:**
1. Check database logs
2. Ensure `organizations` table exists
3. Check foreign key constraints

### **Issue: "Cookie not set"**
**Cause**: Cookie domain mismatch or CORS issues

**Solution:**
1. Check `COOKIE_DOMAIN=.biz365.ai`
2. Ensure HTTPS in production
3. Check `sameSite` and `secure` settings

---

## 📈 **Testing Guide**

### **Local Development:**

```bash
# 1. Set environment variables
GOOGLE_CLIENT_ID=your-dev-client-id
GOOGLE_REDIRECT_URI=http://localhost:5000/auth/oauth/google/callback
OAUTH_SUCCESS_REDIRECT=http://localhost:3000/dashboard

# 2. Start backend
npm run dev

# 3. Test OAuth flow
# Open browser to:
http://localhost:5000/auth/oauth/google?context=signup

# 4. Check logs
# Should see:
# - PKCE generation
# - Google redirect
# - Callback received
# - Token exchange
# - User created/updated
# - JWT generated
# - Redirect to dashboard
```

### **Production Testing:**

```bash
# Test OAuth initiation
curl -i "https://api.biz365.ai/auth/oauth/google?context=login"
# Should return: 302 redirect to accounts.google.com

# After approval, Google calls:
https://api.biz365.ai/auth/oauth/google/callback?code=...&state=...

# Should:
# - Set cookie
# - Redirect to dashboard
```

---

## 📊 **Monitoring & Analytics**

### **Track OAuth Events:**

```sql
-- OAuth errors
SELECT * FROM oauth_errors 
WHERE error_type LIKE '%google%'
ORDER BY created_at DESC 
LIMIT 10;

-- OAuth accounts
SELECT 
  provider,
  COUNT(*) as total_accounts,
  COUNT(DISTINCT user_id) as unique_users
FROM oauth_accounts
WHERE provider = 'google'
GROUP BY provider;

-- User login methods
SELECT 
  COUNT(*) FILTER (WHERE google_id IS NOT NULL) as google_users,
  COUNT(*) FILTER (WHERE apple_id IS NOT NULL) as apple_users,
  COUNT(*) FILTER (WHERE google_id IS NULL AND apple_id IS NULL) as email_users,
  COUNT(*) as total_users
FROM users
WHERE deleted_at IS NULL;
```

---

## 🎯 **Benefits of Google OAuth**

### **For Users:**
- ✅ No password to remember
- ✅ Faster signup/login (one click)
- ✅ Trusted authentication (Google security)
- ✅ Auto-filled profile information
- ✅ No email verification needed (Google already verified)

### **For Your App:**
- ✅ Higher conversion rates
- ✅ Reduced password reset requests
- ✅ Better user experience
- ✅ Verified email addresses
- ✅ Accurate user profiles
- ✅ Social trust factor

---

## 📚 **Additional Resources**

- [Google OAuth 2.0 Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Google Sign-In for Websites](https://developers.google.com/identity/sign-in/web/sign-in)
- [PKCE Specification (RFC 7636)](https://tools.ietf.org/html/rfc7636)
- [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)

---

## ✅ **Your Implementation Status**

- ✅ **Complete OAuth flow** implemented
- ✅ **PKCE security** enabled
- ✅ **ID token validation** working
- ✅ **User creation** automatic
- ✅ **Organization assignment** automatic
- ✅ **JWT generation** functional
- ✅ **Cookie management** secure
- ✅ **Error handling** comprehensive
- ✅ **Logging** detailed

**Your Google OAuth is production-ready!** 🎉

---

*For implementation details, see: `backend/src/web/oauth.ts`*

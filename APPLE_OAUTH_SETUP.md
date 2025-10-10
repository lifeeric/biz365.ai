# 🍎 **APPLE SIGN IN - REDIRECT URI CONFIGURATION**

## 📋 **QUICK ANSWER**

**Add this Redirect URI to your Apple Developer account:**

```
https://api.biz365.ai/oauth/apple/callback
```

---

## 🔧 **CURRENT CONFIGURATION**

### **Environment Variables:**

From `env.production`:
```env
APPLE_CLIENT_ID=ai.biz365.app
APPLE_TEAM_ID=S6P4LLGR6R
APPLE_KEY_ID=9UX9US6T2J
APPLE_ALLOWED_REDIRECTS=https://api.biz365.ai/oauth/apple/callback
```

From `production.env`:
```env
APPLE_CLIENT_ID=com.biz365.app
APPLE_TEAM_ID=S6P4LLGR6R
APPLE_KEY_ID=9UX9US6T2J
```

### **Backend Code:**

From `src/config/runtimeEnv.ts`:
```typescript
const appleRedirectUri = `${apiUrl}/oauth/apple/callback`;
// Results in: https://api.biz365.ai/oauth/apple/callback
```

From `src/web/oauth.ts`:
```typescript
router.get('/apple/callback', async (req, res) => {
  // Apple OAuth callback handler
  // Route: https://api.biz365.ai/oauth/apple/callback
});
```

---

## 🎯 **APPLE DEVELOPER ACCOUNT SETUP**

### **Step 1: Go to Apple Developer Portal**

URL: https://developer.apple.com/account/

### **Step 2: Navigate to Certificates, Identifiers & Profiles**

1. Click **"Certificates, Identifiers & Profiles"** in the left sidebar
2. Click **"Identifiers"**
3. Find your App ID: **`ai.biz365.app`** (or `com.biz365.app`)

### **Step 3: Configure Sign in with Apple**

1. Click on your App ID
2. Scroll to **"Sign in with Apple"**
3. Click **"Configure"**

### **Step 4: Add Return URLs**

In the **"Return URLs"** section, add:

```
https://api.biz365.ai/oauth/apple/callback
```

**Also add these for redundancy:**
```
https://app.biz365.ai/auth/oauth/callback
https://api.biz365.ai/oauth/apple/callback
https://api.biz365.ai/auth/apple/callback
```

### **Step 5: Add Domains**

In the **"Domains and Subdomains"** section, add:

```
biz365.ai
api.biz365.ai
app.biz365.ai
```

### **Step 6: Save Configuration**

1. Click **"Continue"**
2. Click **"Save"**
3. Wait for changes to propagate (can take a few minutes)

---

## 📱 **COMPLETE APPLE OAUTH CONFIGURATION**

### **Services ID Configuration:**

**Services ID:** `ai.biz365.app`

**Return URLs (Web Callback):**
```
Primary:
https://api.biz365.ai/oauth/apple/callback

Alternative (if needed):
https://app.biz365.ai/auth/oauth/callback
```

**Domains and Subdomains:**
```
biz365.ai
api.biz365.ai
app.biz365.ai
admin.biz365.ai
```

---

## 🔐 **KEYS CONFIGURATION**

### **What You Have:**

From your environment files:

```
Service ID: ai.biz365.app (or com.biz365.app)
Team ID: S6P4LLGR6R
Key ID: 9UX9US6T2J
Private Key: [Configured in env]
```

### **What Apple Needs:**

1. ✅ **Service ID** - `ai.biz365.app`
2. ✅ **Return URLs** - `https://api.biz365.ai/oauth/apple/callback`
3. ✅ **Team ID** - S6P4LLGR6R
4. ✅ **Key ID** - 9UX9US6T2J
5. ✅ **Private Key** - Already configured

---

## 🔄 **OAUTH FLOW**

### **User Journey:**

```
1. User clicks "Sign in with Apple" in your app
   ↓
2. Redirected to: https://appleid.apple.com/auth/authorize
   Parameters:
   - client_id: ai.biz365.app
   - redirect_uri: https://api.biz365.ai/oauth/apple/callback
   - response_type: code
   - scope: name email
   - state: [random string]
   ↓
3. User authenticates with Apple
   ↓
4. Apple redirects to: https://api.biz365.ai/oauth/apple/callback
   Parameters:
   - code: [authorization code]
   - state: [same random string]
   ↓
5. Backend exchanges code for token
   ↓
6. User created/logged in
   ↓
7. Redirected to: https://app.biz365.ai/auth/oauth/callback
```

---

## ⚠️ **IMPORTANT NOTES**

### **1. Service ID vs App ID**

You have **two different client IDs** in your config:
- `ai.biz365.app` (in env.production)
- `com.biz365.app` (in production.env)

**Recommendation:** Use **ONE** consistently. I recommend: `ai.biz365.app`

### **2. Return URL Must Match Exactly**

Apple is **very strict** about return URLs. The redirect URI in your code **MUST EXACTLY MATCH** what's configured in Apple Developer portal.

**Your redirect URI:**
```
https://api.biz365.ai/oauth/apple/callback
```

**This MUST be in Apple Developer portal!**

### **3. Domain Verification**

Apple requires domain verification. Add these to your domain list:
- `biz365.ai`
- `api.biz365.ai`
- `app.biz365.ai`

### **4. HTTPS Required**

Apple OAuth **ONLY works with HTTPS**. Your setup is correct:
- ✅ `https://api.biz365.ai` (HTTPS)
- ❌ `http://` would be rejected

---

## ✅ **CHECKLIST FOR APPLE DEVELOPER PORTAL**

Go to: https://developer.apple.com/account/resources/identifiers/list/serviceId

Then verify:

- [ ] **Service ID exists:** `ai.biz365.app`
- [ ] **Sign in with Apple is enabled**
- [ ] **Return URLs include:** `https://api.biz365.ai/oauth/apple/callback`
- [ ] **Domains include:** `biz365.ai`, `api.biz365.ai`, `app.biz365.ai`
- [ ] **Key ID matches:** `9UX9US6T2J`
- [ ] **Team ID matches:** `S6P4LLGR6R`
- [ ] **Configuration saved and active**

---

## 🧪 **TESTING**

### **Test URL:**

```
https://api.biz365.ai/oauth/apple
```

This will initiate the Apple Sign In flow and redirect to Apple's authorization page.

### **Expected Flow:**

1. Visit: `https://api.biz365.ai/oauth/apple`
2. Redirected to: `https://appleid.apple.com/auth/authorize?client_id=ai.biz365.app&redirect_uri=https://api.biz365.ai/oauth/apple/callback&...`
3. User signs in with Apple
4. Apple redirects back to: `https://api.biz365.ai/oauth/apple/callback?code=...&state=...`
5. Backend processes and redirects to: `https://app.biz365.ai/auth/oauth/callback`

---

## 📚 **SUMMARY**

### **The Exact Link for Apple Developer:**

```
Return URL / Redirect URI:
https://api.biz365.ai/oauth/apple/callback
```

### **Where to Add It:**

```
Apple Developer Portal
→ Certificates, Identifiers & Profiles
→ Identifiers
→ ai.biz365.app (or com.biz365.app)
→ Sign in with Apple
→ Configure
→ Return URLs (Web)
→ Add: https://api.biz365.ai/oauth/apple/callback
→ Save
```

---

## ✅ **THAT'S IT!**

**The redirect URI you need to set in Apple Developer account is:**

# `https://api.biz365.ai/oauth/apple/callback`

Copy this exact URL and add it to your Apple Developer portal under Return URLs for Sign in with Apple configuration! 🍎✨

# 🔧 Google OAuth Login Loop - Problem & Solution

## 🐛 **Problem Identified**

Users are stuck in a **login loop** when using Google OAuth:
1. User clicks "Sign in with Google" ✅
2. User approves on Google ✅
3. Backend creates user/sets cookie ✅
4. Backend redirects to frontend ✅
5. **Frontend redirects back to login page** ❌ (PROBLEM!)

---

## 🔍 **Root Causes**

### **Issue 1: Frontend OAuth Callback Handler Missing**

**Current Flow:**
```typescript
// Backend redirects to:
https://app.biz365.ai/auth/oauth/callback?redirect=/dashboard

// But frontend doesn't have this route!
// So it shows 404 or redirects to login
```

**What Should Happen:**
```typescript
// Frontend should have a route at /auth/oauth/callback
// That reads the cookie and redirects to dashboard
```

### **Issue 2: Cookie Not Being Read**

**Possible causes:**
- Cookie domain mismatch (`.biz365.ai` vs `app.biz365.ai`)
- SameSite=none requires HTTPS
- Cookie not being sent with subsequent requests
- Frontend not checking for authentication cookie

### **Issue 3: CORS Configuration**

**Problem:**
- Backend sets cookie with `domain: .biz365.ai`
- Frontend at `app.biz365.ai` can't read it due to CORS
- Need `credentials: 'include'` in frontend requests

---

## ✅ **Solution 1: Simple Redirect (Recommended)**

Change the OAuth callback to redirect directly to dashboard instead of intermediate page.

**Backend Change:**

```typescript
// File: backend/src/web/oauth.ts
// Line 486-490

// OLD:
const redirectUrl = `${runtimeEnv.successRedirectApp}?redirect=${encodeURIComponent(redirectPath)}`;
return res.redirect(redirectUrl);

// NEW:
const redirectUrl = `${runtimeEnv.appUrl}${redirectPath}`;
console.log(`[OAuth] Redirecting directly to: ${redirectUrl}`);
return res.redirect(redirectUrl);
```

**Result:**
- After OAuth, user goes directly to `https://app.biz365.ai/dashboard`
- No intermediate callback page needed
- Cookie is set and ready to use

---

## ✅ **Solution 2: Add Frontend Callback Handler**

Create a callback page in your frontend to handle the OAuth redirect.

**Frontend Code (React):**

```jsx
// File: frontend/src/pages/OAuthCallback.jsx

import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const OAuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Check if user is authenticated
        const response = await fetch('/api/auth/me', {
          credentials: 'include' // IMPORTANT: Send cookies
        });
        
        const data = await response.json();
        
        if (data.authenticated) {
          // Get redirect parameter or default to dashboard
          const redirect = searchParams.get('redirect') || '/dashboard';
          navigate(redirect, { replace: true });
        } else {
          // Not authenticated, go to login
          navigate('/login?error=oauth_failed', { replace: true });
        }
      } catch (error) {
        console.error('OAuth callback error:', error);
        navigate('/login?error=oauth_error', { replace: true });
      }
    };
    
    handleCallback();
  }, [navigate, searchParams]);
  
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="spinner"></div>
        <p className="mt-4">Completing sign in...</p>
      </div>
    </div>
  );
};

export default OAuthCallback;
```

**Add Route:**

```jsx
// File: frontend/src/App.jsx or Routes.jsx

import OAuthCallback from './pages/OAuthCallback';

// Add to your routes:
<Route path="/auth/oauth/callback" element={<OAuthCallback />} />
```

---

## ✅ **Solution 3: Fix Cookie Configuration**

Ensure cookies work across subdomains.

**Environment Variables:**

```bash
# Backend .env
NODE_ENV=production
COOKIE_DOMAIN=.biz365.ai  # Note the leading dot!
JWT_COOKIE_NAME=biz365_token

# Frontend .env
REACT_APP_API_URL=https://api.biz365.ai
```

**Frontend API Client:**

```javascript
// Always include credentials in API calls
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  withCredentials: true  // CRITICAL: Send cookies with requests
});

// OR with fetch:
fetch('/api/auth/me', {
  credentials: 'include'  // CRITICAL: Send cookies
});
```

---

## ✅ **Solution 4: Add Auth Check Endpoint**

The backend already has this at `/api/auth/me`. Make sure frontend uses it.

**Frontend Hook:**

```jsx
// File: frontend/src/hooks/useAuth.js

import { useState, useEffect } from 'react';

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'include'  // IMPORTANT!
      });
      
      const data = await response.json();
      
      if (data.authenticated) {
        setUser(data.user);
        setAuthenticated(true);
      } else {
        setUser(null);
        setAuthenticated(false);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      setUser(null);
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  return { user, authenticated, loading, checkAuth };
};
```

**Protected Route:**

```jsx
import { Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';

const ProtectedRoute = ({ children }) => {
  const { authenticated, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};
```

---

## 🔧 **Quick Fix Implementation**

### **Option A: Direct Redirect (Simplest)**

Change one line in `backend/src/web/oauth.ts`:

```typescript
// Line 486-490
// REPLACE:
const redirectUrl = `${runtimeEnv.successRedirectApp}?redirect=${encodeURIComponent(redirectPath)}`;
return res.redirect(redirectUrl);

// WITH:
const redirectUrl = `${runtimeEnv.appUrl}${redirectPath}`;
return res.redirect(redirectUrl);
```

### **Option B: Add Callback Page (Better)**

1. Create `frontend/src/pages/OAuthCallback.jsx` (code above)
2. Add route: `<Route path="/auth/oauth/callback" element={<OAuthCallback />} />`
3. Ensure all API calls use `credentials: 'include'`

---

## 🐛 **Debugging Checklist**

### **1. Check if Cookie is Set**

```javascript
// In browser console after OAuth login:
console.log(document.cookie);
// Should show: biz365_token=eyJhbGc...
```

**If no cookie:**
- Check backend logs for "Set secure session cookie"
- Check `COOKIE_DOMAIN` environment variable
- Check browser's cookie settings (Application → Cookies)

### **2. Check Cookie Domain**

```javascript
// Backend environment
console.log(process.env.COOKIE_DOMAIN); // Should be .biz365.ai

// In browser:
// Application → Cookies → check domain column
// Should show: .biz365.ai (with leading dot)
```

### **3. Check CORS Headers**

```javascript
// In browser Network tab, check response headers:
Access-Control-Allow-Origin: https://app.biz365.ai
Access-Control-Allow-Credentials: true  // CRITICAL!
Set-Cookie: biz365_token=...; Domain=.biz365.ai; HttpOnly; Secure; SameSite=None
```

### **4. Check Frontend API Calls**

```javascript
// ALL API calls must include:
fetch('/api/endpoint', {
  credentials: 'include'  // This sends cookies!
});

// OR with axios:
axios.defaults.withCredentials = true;
```

### **5. Check Redirect URL**

```javascript
// Backend logs should show:
[OAuth] Redirect URL: https://app.biz365.ai/auth/oauth/callback?redirect=/dashboard

// Check if this route exists in frontend
```

---

## 🎯 **Most Likely Issue**

Based on your description, the **most likely problem** is:

### **❌ Problem:**
```
Backend redirects to: https://app.biz365.ai/auth/oauth/callback
Frontend doesn't have this route →
Frontend shows 404 or redirects to /login →
User ends up back at login page!
```

### **✅ Solution:**
Either:
1. **Change backend redirect** to go directly to `/dashboard`
2. **Add frontend callback route** at `/auth/oauth/callback`

---

## 📝 **Implementation Steps**

### **Step 1: Check Current Behavior**

Add logging to see where redirect goes:

```javascript
// Backend logs already show:
console.log(`[OAuth] Redirect URL: ${redirectUrl}`);
// Check this in your deployment logs
```

### **Step 2: Implement Fix**

Choose either **Solution 1** (simple) or **Solution 2** (better).

### **Step 3: Verify Cookie**

After OAuth login, check:
```javascript
// In browser console:
fetch('/api/auth/me', { credentials: 'include' })
  .then(r => r.json())
  .then(console.log);

// Should return:
// { authenticated: true, user: {...} }
```

### **Step 4: Test Flow**

1. Clear browser cookies
2. Click "Sign in with Google"
3. Approve on Google
4. Check if redirected to dashboard (not login)

---

## 🚀 **Recommended Fix (Quick)**

Update `backend/src/web/oauth.ts`:

```typescript
// Around line 474-490

// Determine redirect based on context
let redirectPath = '/dashboard'; // default

if (context === 'signup') {
  redirectPath = '/welcome';
} else if (nextPath) {
  redirectPath = nextPath;
}

// DIRECT REDIRECT - No intermediate callback
console.log(`[OAuth] Redirecting directly to: ${runtimeEnv.appUrl}${redirectPath}`);
return res.redirect(`${runtimeEnv.appUrl}${redirectPath}`);
```

This bypasses the intermediate `/auth/oauth/callback` page and goes straight to the dashboard!

---

## 📊 **Summary**

### **Problem:**
- Google OAuth completes successfully ✅
- Cookie is set ✅
- But user redirected back to login ❌

### **Cause:**
- Backend redirects to `/auth/oauth/callback`
- Frontend doesn't have this route
- Falls back to login page

### **Solution:**
1. **Quick**: Change redirect to `/dashboard` directly
2. **Better**: Add `/auth/oauth/callback` route in frontend
3. **Best**: Both! Direct redirect + callback page for edge cases

---

Would you like me to implement the fix for you?

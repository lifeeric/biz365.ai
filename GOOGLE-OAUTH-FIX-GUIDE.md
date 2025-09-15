# 🔐 Google OAuth "org_internal" Error Fix Guide

## ❌ **Current Error:**
```
Access blocked: Biz365 can only be used within its organization
Error 403: org_internal
```

## ✅ **Root Cause:**
Your Google OAuth app is configured with "Internal" user type, which restricts access to users within your Google Workspace organization only.

## 🔧 **Solution 1: Change to External User Type (Recommended)**

### **Step 1: Go to Google Cloud Console**
1. Visit: https://console.cloud.google.com/
2. Select your project (the one with OAuth credentials)

### **Step 2: Update OAuth Consent Screen**
1. Go to **"APIs & Services"** → **"OAuth consent screen"**
2. Click **"EDIT APP"**
3. Under **"User Type"**, select **"External"**
4. Click **"SAVE"**

### **Step 3: Update OAuth Client**
1. Go to **"APIs & Services"** → **"Credentials"**
2. Find your OAuth 2.0 Client ID: `837428872880-5kslhpqp6uqb8hml51aatvrfapqr21a2.apps.googleusercontent.com`
3. Click on it to edit
4. Under **"Authorized redirect URIs"**, ensure you have:
   - `https://api.biz365.ai/oauth/google/callback`
5. Click **"SAVE"**

### **Step 4: Publish the App**
1. Go back to **"OAuth consent screen"**
2. Click **"PUBLISH APP"**
3. Confirm the action

## 🔧 **Solution 2: Add Specific Users (If keeping Internal)**

If you want to keep it internal but allow specific users:

### **Step 1: Add Users to Organization**
1. Go to **"IAM & Admin"** → **"IAM"**
2. Click **"GRANT ACCESS"**
3. Add email: `corementors00@gmail.com`
4. Assign role: **"Viewer"** or **"Editor"**
5. Click **"SAVE"**

### **Step 2: Add to OAuth Consent Screen**
1. Go to **"APIs & Services"** → **"OAuth consent screen"**
2. Scroll down to **"Test users"**
3. Click **"ADD USERS"**
4. Add: `corementors00@gmail.com`
5. Click **"SAVE"**

## 🧪 **Test the Fix**

### **Step 1: Test OAuth URL**
Visit this URL to test:
```
https://accounts.google.com/o/oauth2/v2/auth?client_id=837428872880-5kslhpqp6uqb8hml51aatvrfapqr21a2.apps.googleusercontent.com&redirect_uri=https://api.biz365.ai/oauth/google/callback&scope=profile email&response_type=code&access_type=offline&prompt=consent
```

### **Step 2: Test Signup Flow**
1. Go to your signup page
2. Click "Sign up with Google"
3. Should now work without "org_internal" error

## 📋 **Current OAuth Configuration**

Your current setup:
- **Client ID**: `837428872880-5kslhpqp6uqb8hml51aatvrfapqr21a2.apps.googleusercontent.com`
- **Callback URL**: `https://api.biz365.ai/oauth/google/callback`
- **Scopes**: `profile`, `email`
- **Status**: ❌ Internal (restricted)

## 🎯 **Expected Result After Fix**

After changing to "External":
- ✅ Any Google user can sign up
- ✅ No "org_internal" error
- ✅ Users can authenticate with their Google accounts
- ✅ User data is stored in your database

## 🚨 **Important Notes**

1. **Verification Process**: Google may require app verification for external users
2. **Rate Limits**: External apps have different rate limits
3. **Security**: Make sure your OAuth app is properly configured
4. **Testing**: Test with different Google accounts to ensure it works

## 🔍 **Troubleshooting**

If you still get errors after the fix:

1. **Clear Browser Cache**: Clear cookies and cache
2. **Check OAuth App Status**: Ensure it's published
3. **Verify Redirect URI**: Must match exactly
4. **Check Scopes**: Ensure required scopes are enabled
5. **Wait for Propagation**: Changes may take a few minutes

## 📞 **Need Help?**

If you need assistance:
1. Check Google Cloud Console logs
2. Verify OAuth app configuration
3. Test with different Google accounts
4. Check backend logs for OAuth errors

---

**The fix is simple: Change your Google OAuth app from "Internal" to "External" user type!** 🚀

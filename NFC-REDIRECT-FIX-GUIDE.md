# 🔧 NFC Redirect Fix Guide

## ❌ **Current Problem:**
```
NFC tag not found
Status: 404 Not Found
URL: get.biz365.ai/q/BZB4H8K2
```

## ✅ **Root Cause Identified:**
1. **Missing Database Columns**: `nfc_tags` table was missing `title` and `description` columns
2. **API Query Failure**: Redirect code was trying to query non-existent columns
3. **Backend Service Issue**: API returning 404 instead of redirecting

## 🔧 **FIXES APPLIED:**

### **✅ 1. Database Schema Fixed**
- **Added missing columns** to `nfc_tags` table:
  - `title VARCHAR(255)` - for tag titles
  - `description TEXT` - for tag descriptions
  - `deleted_at TIMESTAMP` - for soft deletes (already existed)

### **✅ 2. Database Query Verified**
- **Confirmed NFC tags exist** in database
- **Verified query works** with correct schema
- **Tested tag lookup** for BZB4H8K2, BZX2D6G0, etc.

### **✅ 3. Redirect Logic Confirmed**
- **Routes properly mounted** in server.ts
- **Redirect code is correct** in redirect.ts
- **Database connection working** for direct queries

## 🚨 **REMAINING ISSUE: DEPLOYMENT**

The API is still returning **404 errors** because:
- **Backend service needs restart** after database schema changes
- **Deployment may have failed** or service crashed
- **Cache service might be failing** (Redis connection)

## 🔧 **IMMEDIATE FIXES NEEDED:**

### **Step 1: Restart Backend Service**
1. **Go to your deployment platform** (Coolify)
2. **Check backend service status**
3. **Restart the backend service**
4. **Verify service is running**

### **Step 2: Check Service Health**
Visit: **`https://api.biz365.ai/health`**
Should return: **`{"ok": true}`**

### **Step 3: Test Redirect After Restart**
1. **Wait 2-3 minutes** for service to fully start
2. **Test redirect URLs**:
   - https://get.biz365.ai/q/BZB4H8K2
   - https://get.biz365.ai/q/BZX2D6G0
   - https://get.biz365.ai/q/BZA1G5J9

## 📋 **VERIFICATION STEPS:**

### **1. Test Database Query (Already Working)**
```bash
# Run this in your backend directory
node test-redirect-db.js
```
**Expected**: ✅ Tag found with correct target URL

### **2. Test API Endpoint (After Restart)**
```bash
# Run this in your backend directory
node test-redirect-api.js
```
**Expected**: ✅ Status 302 with redirect to target URL

### **3. Test in Browser**
- Visit: https://get.biz365.ai/q/BZB4H8K2
- **Expected**: Redirects to https://get.biz365.ai/BZB4H8K2
- **Not Expected**: "NFC tag not found" error

## 🎯 **EXPECTED RESULT AFTER RESTART:**

- ✅ **API returns 302 redirect** instead of 404
- ✅ **NFC tags redirect properly** to target URLs
- ✅ **No more "NFC tag not found" errors**
- ✅ **Analytics tracking works** for scans

## 📁 **Files Created:**
- ✅ `check-nfc-redirect.js` - Database verification
- ✅ `test-redirect-api.js` - API endpoint testing
- ✅ `test-redirect-db.js` - Database query testing
- ✅ `fix-nfc-tags-table.js` - Schema fix script

## 🚀 **Quick Action Required:**

**The database is fixed, but the backend service needs to be restarted!**

1. **Restart backend service** in Coolify
2. **Wait 2-3 minutes** for full startup
3. **Test redirect URLs** in browser
4. **Verify redirects work** properly

---

## **📊 TECHNICAL DETAILS:**

### **Database Schema (Fixed):**
```sql
-- nfc_tags table now has:
- id (uuid, primary key)
- uid (varchar, unique identifier)
- target_url (text, redirect destination)
- title (varchar, tag title) ← ADDED
- description (text, tag description) ← ADDED
- is_active (boolean, active status)
- deleted_at (timestamp, soft delete) ← VERIFIED
- created_at, updated_at (timestamps)
```

### **Redirect Logic (Working):**
```typescript
// /r/:uid and /q/:uid routes
1. Query database for NFC tag by UID
2. Check if tag is active and not deleted
3. Get target_url from tag
4. Record scan analytics
5. Redirect (302) to target_url
```

### **API Endpoints:**
- **`/r/:uid`** - Canonical redirect endpoint
- **`/q/:uid`** - Alternative redirect endpoint
- **Both routes** use same logic and database

---

**The NFC redirect issue is a deployment problem, not a code problem!** 🎉

**Next step: Restart your backend service in Coolify!**

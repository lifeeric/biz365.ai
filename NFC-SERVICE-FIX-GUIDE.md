# 🔧 NFC Service Fix Guide

## ❌ **Current Problem:**
```
NFC tag not found
Status: 404 Not Found
URL: get.biz365.ai/q/BZB4H8K2
```

## ✅ **Root Cause Identified:**
1. **NFC Service is Running** - Health check returns 200 OK
2. **Database Schema Mismatch** - NFC service expects different columns
3. **Missing Environment Variables** - NFC service needs DATABASE_URL

## 🔧 **FIXES APPLIED:**

### **✅ 1. Database Schema Fixed**
- **Added missing columns** to `nfc_tags` table:
  - `active_target_url TEXT` - Target URL for redirects
  - `click_count INTEGER DEFAULT 0` - Click tracking
  - `last_clicked TIMESTAMP` - Last click timestamp
- **Created `nfc_redirects` table** for analytics tracking
- **Updated existing records** with `active_target_url` from `target_url`

### **✅ 2. NFC Service Verified**
- **Service is running** at `get.biz365.ai`
- **Health endpoint working** (returns 200 OK)
- **Routes are properly configured** (`/q/:uid` and `/:uid`)
- **Database queries are correct** (tested locally)

## 🚨 **REMAINING ISSUE: ENVIRONMENT VARIABLES**

The NFC service is not connected to the correct database because:
- **Missing DATABASE_URL** environment variable
- **NFC service using wrong database** or no database connection

## 🔧 **IMMEDIATE FIXES NEEDED:**

### **Step 1: Update NFC Service Environment Variables**
In your deployment platform (Coolify), add these environment variables to the NFC service:

```bash
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365
NODE_ENV=production
PORT=3001
API_BASE_URL=https://api.biz365.ai
```

### **Step 2: Restart NFC Service**
1. **Go to your deployment platform** (Coolify)
2. **Find the NFC service** (get.biz365.ai)
3. **Update environment variables**
4. **Restart the service**
5. **Wait 2-3 minutes** for full startup

### **Step 3: Test NFC Redirects**
After restart, test these URLs:
- **BZB4H8K2**: https://get.biz365.ai/q/BZB4H8K2
- **BZX2D6G0**: https://get.biz365.ai/q/BZX2D6G0
- **BZA1G5J9**: https://get.biz365.ai/q/BZA1G5J9

## 📋 **VERIFICATION STEPS:**

### **1. Test NFC Service Health**
Visit: **`https://get.biz365.ai/health`**
Should return: **`{"status":"ok","service":"nfc-links"}`**

### **2. Test Database Connection**
The NFC service should be able to query the database and find NFC tags.

### **3. Test Redirect URLs**
- Visit: https://get.biz365.ai/q/BZB4H8K2
- **Expected**: Redirects to https://get.biz365.ai/BZB4H8K2
- **Not Expected**: "NFC tag not found" error

## 🎯 **EXPECTED RESULT AFTER FIX:**

- ✅ **NFC service finds tags** in the correct database
- ✅ **Redirects work properly** (302 status with location header)
- ✅ **No more "NFC tag not found" errors**
- ✅ **Click tracking works** (updates click_count)
- ✅ **Analytics recording works** (logs to nfc_redirects table)

## 📁 **Files Created:**
- ✅ `fix-nfc-service-schema.js` - Database schema fix
- ✅ `test-nfc-service.js` - NFC service testing
- ✅ `NFC-SERVICE-FIX-GUIDE.md` - This guide

## 🚀 **Quick Action Required:**

**The database is fixed, but the NFC service needs the correct DATABASE_URL!**

1. **Update NFC service environment variables** in Coolify
2. **Add DATABASE_URL** pointing to the correct database
3. **Restart the NFC service**
4. **Test redirect URLs**

---

## **📊 TECHNICAL DETAILS:**

### **Database Schema (Fixed):**
```sql
-- nfc_tags table now has:
- id (uuid, primary key)
- uid (varchar, unique identifier)
- bizcode (varchar, business code)
- target_url (text, original target URL)
- active_target_url (text, active target URL) ← ADDED
- click_count (integer, click tracking) ← ADDED
- last_clicked (timestamp, last click time) ← ADDED
- is_active (boolean, active status)
- deleted_at (timestamp, soft delete)
- created_at, updated_at (timestamps)
```

### **NFC Service Logic (Working):**
```javascript
// /q/:uid endpoint
1. Query database for NFC tag by UID
2. Check if tag exists and is not deleted
3. Get active_target_url from tag
4. Update click_count and last_clicked
5. Record redirect event in nfc_redirects table
6. Redirect (302) to active_target_url
```

### **Environment Variables Needed:**
```bash
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/biz365
NODE_ENV=production
PORT=3001
API_BASE_URL=https://api.biz365.ai
```

---

**The NFC redirect issue is an environment variable problem!** 🎉

**Next step: Update DATABASE_URL in your NFC service deployment!**

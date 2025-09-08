# BizCodes Import Guide

This guide explains how to import your 500 BizCodes UIDs into the Biz365 backend API.

## 📋 Overview

Your CSV file contains 500 BizCodes with the format:
- **BIZCODE**: The business code (e.g., BZR7VDQF)
- **UID**: The NFC UID (same as BIZCODE)
- **TARGET_URL**: The redirect URL (e.g., https://get.biz365.ai/BZR7VDQF)

## 🚀 Import Methods

### Method 1: Script Import (Recommended)

Run the import script to automatically import all 500 BizCodes:

```bash
# Make sure you have set up your database first
npm run setup-db

# Import all BizCodes
npm run import-bizcodes
```

This will:
- Create a test organization
- Import all 500 NFC tags
- Set up redirect URLs
- Enable all tags by default

### Method 2: API Import

Use the REST API to import BizCodes programmatically:

```bash
# First, register/login to get authentication
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@biz365.ai",
    "password": "SecurePassword123!",
    "firstName": "Admin",
    "lastName": "User",
    "organizationName": "Biz365 Organization"
  }'

# Then import BizCodes via API
curl -X POST http://localhost:3000/api/import/bizcodes-csv \
  -H "Content-Type: application/json" \
  -H "Cookie: biz365_token=YOUR_JWT_TOKEN" \
  -d '{
    "csvData": "BIZCODE,UID,TARGET_URL\nBZR7VDQF,BZR7VDQF,https://get.biz365.ai/BZR7VDQF\n..."
  }'
```

## 📊 Import Endpoints

### POST /api/import/bizcodes-csv
Import BizCodes from CSV data.

**Request Body:**
```json
{
  "csvData": "BIZCODE,UID,TARGET_URL\nBZR7VDQF,BZR7VDQF,https://get.biz365.ai/BZR7VDQF\n..."
}
```

**Response:**
```json
{
  "message": "BizCodes import completed",
  "summary": {
    "total": 500,
    "created": 500,
    "updated": 0,
    "errors": 0
  },
  "details": {
    "created": [...],
    "updated": [...],
    "errors": [...]
  }
}
```

### GET /api/import/status
Get import statistics.

**Response:**
```json
{
  "stats": {
    "totalTags": 500,
    "activeTags": 500,
    "clickedTags": 0,
    "totalClicks": 0,
    "recentImports": 500
  }
}
```

### POST /api/import/bulk-toggle
Activate/deactivate multiple tags.

**Request Body:**
```json
{
  "uids": ["BZR7VDQF", "BZDYW2LH", "BZ3TDVJF"],
  "isActive": true
}
```

## 🔗 NFC Redirect URLs

After import, your NFC tags will be accessible at:

```
https://backend.biz365.ai/nfc/r/BZR7VDQF
https://backend.biz365.ai/nfc/r/BZDYW2LH
https://backend.biz365.ai/nfc/r/BZ3TDVJF
... (and so on for all 500 UIDs)
```

Each URL will:
1. Look up the UID in the database
2. Redirect to the configured TARGET_URL
3. Record analytics data (click count, timestamp, etc.)
4. Support query parameters (ref, utm_source, etc.)

## 📈 Analytics

The system automatically tracks:
- Click counts per NFC tag
- Last clicked timestamp
- IP addresses and user agents
- Query parameters passed through

View analytics at: `GET /api/analytics/nfc`

## 🛠️ Management

### View All Tags
```bash
curl -X GET http://localhost:3000/api/nfc/tags \
  -H "Cookie: biz365_token=YOUR_JWT_TOKEN"
```

### Update a Tag
```bash
curl -X PUT http://localhost:3000/api/nfc/tags/TAG_ID \
  -H "Content-Type: application/json" \
  -H "Cookie: biz365_token=YOUR_JWT_TOKEN" \
  -d '{
    "title": "Updated Title",
    "redirectUrl": "https://new-url.com"
  }'
```

### Bulk Operations
```bash
# Activate multiple tags
curl -X POST http://localhost:3000/api/import/bulk-toggle \
  -H "Content-Type: application/json" \
  -H "Cookie: biz365_token=YOUR_JWT_TOKEN" \
  -d '{
    "uids": ["BZR7VDQF", "BZDYW2LH"],
    "isActive": true
  }'
```

## 🔧 Troubleshooting

### Common Issues

1. **Database not set up**: Run `npm run setup-db` first
2. **Authentication required**: Register/login before using API endpoints
3. **CSV format issues**: Ensure CSV has BIZCODE, UID, TARGET_URL columns
4. **Duplicate UIDs**: The system will update existing UIDs instead of creating duplicates

### Verification

Check if import was successful:
```bash
# Check import status
curl -X GET http://localhost:3000/api/import/status \
  -H "Cookie: biz365_token=YOUR_JWT_TOKEN"

# Test a specific NFC redirect
curl -I http://localhost:3000/nfc/r/BZR7VDQF
```

## 📝 Next Steps

After importing your BizCodes:

1. **Test NFC redirects** to ensure they work correctly
2. **Set up analytics monitoring** to track usage
3. **Configure production URLs** for your frontend domains
4. **Deploy to production** using Coolify
5. **Monitor performance** and adjust as needed

Your 500 BizCodes are now ready to be used as NFC tags with full analytics and management capabilities!

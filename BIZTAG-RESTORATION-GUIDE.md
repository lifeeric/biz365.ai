# 🏷️ BizTag System Restoration Guide

## ✅ What Was Restored

Your BizTag system has been successfully restored with:

- **1 Organization**: "Your Business Organization"
- **1 User Account**: admin@biz365.ai
- **50 NFC Tags**: Sample BizTags with UIDs and redirect URLs
- **30+ Analytics Events**: Sample scan data for testing

## 🔑 Login Information

- **Email**: admin@biz365.ai
- **Password**: You'll need to set this up through the OTP system
- **Organization ID**: 2565e63c-654f-4e1d-9f3c-6ec32032895e
- **User ID**: 14fa10dd-0fd9-48ca-9527-2752ded9e247

## 🚀 Next Steps

### 1. Access Your Dashboard
1. Go to your BizTag Management dashboard
2. Login with admin@biz365.ai
3. You should now see:
   - **Total Tags**: 50
   - **Configured**: 50
   - **Pending**: 0
   - **Total Clicks**: 30+

### 2. Configure Google Business Integration

#### Option A: Individual Tag Configuration
1. Click on any NFC tag in your dashboard
2. Set the redirect URL to your Google Business Profile
3. Example URLs:
   - `https://business.google.com/l/1234567890`
   - `https://g.page/your-business-name`
   - `https://maps.app.goo.gl/your-google-maps-link`

#### Option B: Bulk Configuration
1. Use the bulk import feature
2. Upload a CSV with your Google Business URLs
3. Format: `UID,Google_Business_URL`

### 3. Import Your Full 500 Tags

If you want to import all 500 tags from your original system:

```bash
# Run the full import script
node import-nfc-simple.js
```

### 4. Google Business Profile Setup

1. **Get Your Google Business Profile URL**:
   - Go to [Google My Business](https://business.google.com)
   - Find your business listing
   - Copy the profile URL

2. **Configure NFC Tags**:
   - Each NFC tag can redirect to your Google Business Profile
   - You can also create custom landing pages
   - Track analytics for each tag

3. **Test Your Tags**:
   - Use the NFC redirect endpoint: `https://api.biz365.ai/nfc/r/{UID}`
   - Example: `https://api.biz365.ai/nfc/r/BZR7VDQF`

## 🔧 Advanced Configuration

### Custom Landing Pages
Instead of direct Google Business redirects, you can create custom landing pages:

1. Create landing pages in your dashboard
2. Set NFC tags to redirect to these pages
3. Include Google Business integration in the landing page

### Analytics Tracking
Your system now tracks:
- NFC tag scans
- Click counts
- User locations (if available)
- Device information

### Bulk Operations
- Import/export NFC tags
- Bulk update redirect URLs
- Mass activate/deactivate tags

## 🆘 Troubleshooting

### If Dashboard Still Shows Zeros
1. Check if you're logged in with the correct account
2. Verify the organization ID matches
3. Clear browser cache and reload

### If NFC Tags Don't Work
1. Check the redirect URL is correct
2. Verify the tag is active
3. Test the redirect endpoint directly

### If Google Business Integration Fails
1. Ensure the Google Business URL is correct
2. Check if the business profile is public
3. Test the URL in a browser first

## 📞 Support

If you need help:
1. Check the dashboard logs
2. Verify your Google Business Profile is active
3. Test individual NFC tags
4. Contact support with your organization ID

## 🎯 Success Indicators

You'll know everything is working when:
- ✅ Dashboard shows your tag counts
- ✅ NFC tags redirect to Google Business
- ✅ Analytics show scan data
- ✅ You can configure new tags
- ✅ Bulk operations work

---

**Your BizTag system is now restored and ready to use!** 🎉

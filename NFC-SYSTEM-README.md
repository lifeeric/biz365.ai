# 🏷️ BizTag NFC System - Complete Implementation

## Overview
A complete NFC tag management system that allows shop vendors to configure NFC tags that redirect customers to their Google Business Profile or custom URLs.

## 🎯 Workflow
1. **Shop Vendor Login** → Access BizTag management
2. **Enter BizCode** → 8-digit code from printed NFC tag
3. **Setup Google Business Profile** → Link to business profile
4. **Configure Redirect URL** → Set where customers go
5. **Customer Scans NFC** → Redirects to configured URL

## 📁 System Components

### 1. **Backend API** (`backend/`)
- **NFC Tags Management**: CRUD operations for NFC tags
- **Analytics Tracking**: Click counts and redirect logging
- **Database Integration**: PostgreSQL with NFC tags table
- **Authentication**: JWT-based auth for shop vendors

### 2. **NFC Redirect Service** (`nfc-links/`)
- **Fast Redirects**: Direct database queries for performance
- **Error Handling**: User-friendly error pages
- **Analytics Logging**: Tracks every scan and redirect
- **URL Parameters**: Supports UTM tracking

### 3. **Frontend Dashboard** (`userdashbord/`)
- **BizTag Management**: Configure and manage NFC tags
- **Google Business Profile**: Easy setup and validation
- **Analytics Dashboard**: View performance metrics
- **Real-time Updates**: Live click counts and stats

## 🗄️ Database Schema

```sql
-- NFC Tags Table
CREATE TABLE app.nfc_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  uid TEXT NOT NULL UNIQUE,                    -- NFC tag UID
  bizcode TEXT UNIQUE,                         -- 8-digit business code
  source_target_url TEXT,                      -- Original redirect URL
  active_target_url TEXT,                      -- Current redirect URL
  title TEXT,                                  -- Tag title
  description TEXT,                            -- Tag description
  is_active BOOLEAN DEFAULT true,              -- Whether tag is active
  click_count INTEGER DEFAULT 0,               -- Number of clicks
  last_clicked TIMESTAMP,                      -- Last click time
  printed BOOLEAN DEFAULT true,                -- Whether tag is printed
  batch TEXT DEFAULT 'B-Stack-500',           -- Batch identifier
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

-- NFC Redirects Log
CREATE TABLE app.nfc_redirects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nfc_tag_id UUID REFERENCES app.nfc_tags(id),
  resolved_url TEXT NOT NULL,                  -- Final redirect URL
  client_ip INET,                              -- Client IP address
  user_agent TEXT,                             -- User agent string
  created_at TIMESTAMP DEFAULT NOW()
);
```

## 🚀 Deployment

### Prerequisites
- PostgreSQL database
- Node.js 18+
- Git repositories for each component

### Quick Deploy
```powershell
# Run the deployment script
.\deploy-nfc-system.ps1
```

### Manual Deploy

1. **Import NFC Tags**
```bash
# Import 500 NFC tags from CSV
node import-nfc-tags.js
```

2. **Deploy Backend**
```bash
git add .
git commit -m "Deploy NFC system"
git push origin master
```

3. **Deploy NFC Service**
```bash
cd ../nfc-links
git add .
git commit -m "Update NFC redirect service"
git push origin master
```

4. **Deploy Frontend**
```bash
cd ../userdashbord
git add .
git commit -m "Add BizTag management"
git push origin master
```

## 🧪 Testing

### Run Tests
```powershell
# Test the complete system
.\test-nfc-system.ps1
```

### Manual Testing
1. **Health Checks**
   - NFC Service: `https://get.biz365.ai/health`
   - Backend API: `https://api.biz365.ai/health`

2. **NFC Redirects**
   - Test URL: `https://get.biz365.ai/q/BZR7VDQF`
   - Should redirect to configured URL

3. **Management Interface**
   - Login: `https://app.biz365.ai/login`
   - BizTag: `https://app.biz365.ai/biztag`
   - Analytics: `https://app.biz365.ai/biztag-analytics`

## 📊 Analytics Features

### Key Metrics
- **Total Clicks**: All-time click count
- **Active Tags**: Configured and active tags
- **Top Performers**: Most clicked tags
- **Recent Activity**: Latest scans and clicks

### Real-time Tracking
- Click counts updated instantly
- Last clicked timestamps
- User agent and IP logging
- UTM parameter tracking

## 🔧 Configuration

### Environment Variables

**Backend API** (`backend/.env`):
```env
DATABASE_URL=postgresql://user:pass@host:port/db
JWT_SECRET=your-jwt-secret
API_BASE_URL=https://api.biz365.ai
```

**NFC Service** (`nfc-links/.env`):
```env
DATABASE_URL=postgresql://user:pass@host:port/db
API_BASE_URL=https://api.biz365.ai
PORT=3001
```

**Frontend** (`userdashbord/.env`):
```env
VITE_API_URL=https://api.biz365.ai
VITE_NFC_URL=https://get.biz365.ai
```

## 🏪 Shop Vendor Workflow

### 1. Login & Access
- Shop vendor logs into dashboard
- Navigates to "BizTag" section
- Views all assigned NFC tags

### 2. Configure Tag
- Enters 8-digit BizCode from printed tag
- Sets up Google Business Profile URL
- Configures redirect destination
- Adds title and description

### 3. Deploy & Monitor
- Places NFC tag in physical location
- Monitors analytics dashboard
- Tracks customer engagement

## 📱 Customer Experience

### 1. Scan NFC Tag
- Customer taps phone on NFC tag
- Phone opens browser automatically
- Redirects to `https://get.biz365.ai/q/{UID}`

### 2. Fast Redirect
- Service looks up UID in database
- Redirects to configured URL
- Tracks click for analytics

### 3. Business Profile
- Customer lands on Google Business Profile
- Can view business info, reviews, contact
- Can navigate to website or call

## 🔍 Troubleshooting

### Common Issues

1. **NFC Tag Not Found**
   - Check if UID exists in database
   - Verify tag is not deleted
   - Check database connection

2. **Redirect Not Working**
   - Verify `active_target_url` is set
   - Check if tag is active (`is_active = true`)
   - Test redirect URL manually

3. **Analytics Not Updating**
   - Check database triggers
   - Verify analytics API is working
   - Check click count updates

### Debug Commands
```sql
-- Check NFC tag status
SELECT uid, bizcode, active_target_url, is_active, click_count 
FROM app.nfc_tags 
WHERE uid = 'BZR7VDQF';

-- Check recent redirects
SELECT * FROM app.nfc_redirects 
ORDER BY created_at DESC 
LIMIT 10;

-- Check analytics events
SELECT * FROM app.analytics_events 
WHERE event_type = 'nfc_redirect' 
ORDER BY occurred_at DESC 
LIMIT 10;
```

## 📈 Performance

### Optimizations
- **Direct Database Queries**: NFC service queries database directly
- **Indexed Lookups**: UID and bizcode are indexed
- **Minimal Response Time**: < 100ms redirects
- **Caching**: Redis caching for frequent lookups

### Monitoring
- Health check endpoints
- Click count tracking
- Error rate monitoring
- Response time metrics

## 🔐 Security

### Authentication
- JWT tokens for API access
- Role-based permissions
- Secure cookie handling

### Data Protection
- IP address logging
- User agent tracking
- Secure redirects only
- Input validation

## 📞 Support

### Contact
- **Technical Issues**: Check logs and database
- **Feature Requests**: Create GitHub issue
- **Bug Reports**: Include error details and steps

### Documentation
- API Documentation: `/api/docs`
- Database Schema: `backend/db/migrations/`
- Frontend Components: `userdashbord/src/pages/`

---

## 🎉 Ready to Use!

Your NFC BizTag system is now fully deployed and ready for shop vendors to configure their NFC tags and start engaging customers!

**Next Steps:**
1. Test the system with sample tags
2. Train shop vendors on the interface
3. Monitor analytics and performance
4. Scale as needed

**Important URLs:**
- NFC Service: `https://get.biz365.ai`
- Management: `https://app.biz365.ai/biztag`
- Analytics: `https://app.biz365.ai/biztag-analytics`

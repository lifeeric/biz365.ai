# Database Configuration for Biz365 Backend

## 🗄️ Production Database Details

### **Primary Database (Active)**
- **Host**: `89.117.75.191`
- **Port**: `5432`
- **Database**: `postgres`
- **Username**: `postgres`
- **Password**: `asdfghjkl`
- **Connection String**: `postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres`

### **Internal Docker Database (Production Deployment)**
- **Host**: `bizsupabase-db` (internal Docker service)
- **Port**: `5432`
- **Database**: `postgres`
- **Username**: `postgres`
- **Password**: `asdfghjkl`
- **Connection String**: `postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres`

## 📊 Database Schema

### **Schema**: `app`

### **Table**: `nfc_tags`

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `gen_random_uuid()` | Primary key |
| `uid` | VARCHAR | NO | - | Unique identifier for NFC tag |
| `bizcode` | VARCHAR | NO | - | Business code (e.g., BZ6DHL7C) |
| `title` | VARCHAR | YES | - | Display title |
| `description` | TEXT | YES | - | Description text |
| `target_url` | TEXT | YES | - | Default redirect URL |
| `active_target_url` | TEXT | YES | - | **Active redirect URL (priority)** |
| `click_count` | INTEGER | YES | `0` | Number of clicks/scans |
| `last_clicked` | TIMESTAMP WITH TIME ZONE | YES | - | Last scan timestamp |
| `is_active` | BOOLEAN | YES | `true` | Whether tag is active |
| `organization_id` | UUID | YES | - | Associated organization |
| `created_at` | TIMESTAMP WITH TIME ZONE | YES | `NOW()` | Creation timestamp |
| `updated_at` | TIMESTAMP WITH TIME ZONE | YES | `NOW()` | Last update timestamp |
| `deleted_at` | TIMESTAMP WITH TIME ZONE | YES | - | Soft delete timestamp |
| `last_provisioned_at` | TIMESTAMP WITH TIME ZONE | YES | - | Last provisioning timestamp |

## 🔧 Environment Variables

### **For Local Development**
```bash
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres
DB_HOST=89.117.75.191
DB_PORT=5432
DB_NAME=postgres
DB_USER=biz365_user
DB_PASSWORD=asdfghjkl
```

### **For Production Deployment**
```bash
DATABASE_URL=postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres
```

## 🚀 API Endpoints

### **BizTag Configuration (No Auth Required)**
- `POST /api/biztag/validate` - Validate BizCode
- `POST /api/biztag/configure` - Configure business data
- `GET /api/biztag/analytics` - Get analytics
- `POST /api/biztag/scan` - Record scan event

### **NFC Management (Auth Required)**
- `GET /nfc/tags` - List all NFC tags
- `GET /nfc/search/:code` - Search by BizCode
- `GET /nfc/search-uid/:uid` - Search by UID
- `PUT /nfc/tags/:bizcode/redirect` - Update redirect URL
- `DELETE /nfc/tags/:bizcode/redirect` - Reset to default

## 📝 Sample Data

### **BZ6DHL7C Record**
```sql
INSERT INTO app.nfc_tags (
  uid, bizcode, title, description, 
  active_target_url, is_active, organization_id
) VALUES (
  'BZ6DHL7C', 'BZ6DHL7C', 'CoreMentors - BizTag', 
  'Contact CoreMentors for more information',
  'https://corementors.in', true, 
  '2565e63c-654f-4e1d-9f3c-6ec32032895e'
);
```

## 🔍 Testing Commands

### **Test Database Connection**
```bash
node -e "
const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres',
  ssl: false
});
pool.query('SELECT 1').then(() => console.log('✅ Connected')).catch(console.error).finally(() => pool.end());
"
```

### **Test API Endpoint**
```bash
curl -X POST https://api.biz365.ai/api/biztag/validate \
  -H "Content-Type: application/json" \
  -d '{"bizcode":"BZ6DHL7C"}'
```

### **Test Redirect**
```bash
curl -I https://get.biz365.ai/q/BZ6DHL7C
```

## ⚠️ Important Notes

1. **Always use the production database** for development to avoid schema mismatches
2. **The `active_target_url` column takes priority** over `target_url` for redirects
3. **All BizTag API endpoints work without authentication** for easy frontend integration
4. **The database is shared between local development and production** - be careful with changes
5. **Use soft deletes** (`deleted_at` column) instead of hard deletes

## 🛠️ Troubleshooting

### **Common Issues**
- **Column not found**: Make sure you're connected to the correct database
- **Connection refused**: Check if the database server is running
- **Authentication failed**: Verify username/password
- **Schema not found**: Ensure you're using the `app` schema

### **Quick Fixes**
```sql
-- Add missing columns
ALTER TABLE app.nfc_tags ADD COLUMN IF NOT EXISTS active_target_url TEXT;
ALTER TABLE app.nfc_tags ADD COLUMN IF NOT EXISTS click_count INTEGER DEFAULT 0;
ALTER TABLE app.nfc_tags ADD COLUMN IF NOT EXISTS last_clicked TIMESTAMP WITH TIME ZONE;

-- Check table structure
SELECT column_name, data_type FROM information_schema.columns 
WHERE table_schema = 'app' AND table_name = 'nfc_tags' 
ORDER BY ordinal_position;
```
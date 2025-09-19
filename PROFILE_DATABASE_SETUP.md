# Profile Database Setup Guide

This guide explains how to set up the database tables and fields required for the Profile page functionality.

## 📋 Overview

The Profile page requires several database fields that were missing from the original schema. This setup adds:

1. **Extended user fields** in the `app.users` table
2. **Dedicated user profiles table** for comprehensive profile management
3. **Proper indexes** for performance
4. **Helper functions** for profile management

## 🗄️ Database Changes

### Migration 014: Add Profile Fields to Users Table

**File:** `db/migrations/014_add_profile_fields.sql`

Adds the following columns to `app.users`:
- `phone` - User phone number
- `bio` - User biography/description  
- `banner_url` - URL to user banner/cover image
- `location` - User location/address
- `timezone` - User timezone (default: 'America/New_York')
- `availability` - User availability status (available, busy, away, offline)
- `interests` - Array of user interests as JSON
- `social_media` - Social media links as JSON object
- `role` - User role within the system
- `organization_id` - Organization the user belongs to

### Migration 015: Create User Profiles Table

**File:** `db/migrations/015_create_user_profiles_table.sql`

Creates a dedicated `app.user_profiles` table with:
- **Personal Information:** phone, bio, banner_url, location, timezone, availability
- **Professional Information:** job_title, company, industry, experience_years, skills
- **Social & Interests:** interests, social_media
- **Profile Settings:** profile_visibility, notification preferences
- **Metadata:** Additional profile data as JSON

## 🚀 Running the Migrations

### Option 1: Using PowerShell (Windows)
```powershell
cd backend
.\scripts\run-profile-migrations.ps1
```

### Option 2: Using Bash (Linux/Mac)
```bash
cd backend
chmod +x scripts/run-profile-migrations.sh
./scripts/run-profile-migrations.sh
```

### Option 3: Manual Execution
```bash
# Set your database URL
export DATABASE_URL="postgresql://username:password@localhost:5432/database_name"

# Run migrations
psql $DATABASE_URL -f db/migrations/014_add_profile_fields.sql
psql $DATABASE_URL -f db/migrations/015_create_user_profiles_table.sql
```

## 📊 Database Schema

### Users Table (Extended)
```sql
app.users
├── id (UUID, Primary Key)
├── email (CITEXT, Unique)
├── name (TEXT)
├── avatar_url (TEXT)
├── first_name (TEXT)
├── last_name (TEXT)
├── phone (TEXT) ⭐ NEW
├── bio (TEXT) ⭐ NEW
├── banner_url (TEXT) ⭐ NEW
├── location (TEXT) ⭐ NEW
├── timezone (TEXT) ⭐ NEW
├── availability (TEXT) ⭐ NEW
├── interests (JSONB) ⭐ NEW
├── social_media (JSONB) ⭐ NEW
├── role (TEXT) ⭐ NEW
├── organization_id (UUID) ⭐ NEW
├── created_at (TIMESTAMPTZ)
├── updated_at (TIMESTAMPTZ)
└── deleted_at (TIMESTAMPTZ)
```

### User Profiles Table (New)
```sql
app.user_profiles
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → app.users.id)
├── organization_id (UUID, Foreign Key → app.organizations.id)
├── phone (TEXT)
├── bio (TEXT)
├── banner_url (TEXT)
├── location (TEXT)
├── timezone (TEXT)
├── availability (TEXT)
├── job_title (TEXT)
├── company (TEXT)
├── industry (TEXT)
├── experience_years (INTEGER)
├── skills (JSONB)
├── interests (JSONB)
├── social_media (JSONB)
├── profile_visibility (TEXT)
├── email_notifications (BOOLEAN)
├── sms_notifications (BOOLEAN)
├── marketing_emails (BOOLEAN)
├── metadata (JSONB)
├── created_at (TIMESTAMPTZ)
├── updated_at (TIMESTAMPTZ)
└── deleted_at (TIMESTAMPTZ)
```

## 🔧 Helper Functions

### `app.get_or_create_user_profile(user_id, organization_id)`
Gets existing user profile or creates a new one.

### `app.update_user_profile(user_id, organization_id, profile_data)`
Updates user profile with provided JSON data.

## 📝 JSON Field Structures

### Social Media (social_media JSONB)
```json
{
  "twitter": "https://twitter.com/username",
  "instagram": "https://instagram.com/username",
  "linkedin": "https://linkedin.com/in/username", 
  "github": "https://github.com/username",
  "website": "https://example.com"
}
```

### Interests (interests JSONB)
```json
[
  "Technology",
  "Business", 
  "Marketing",
  "NFC",
  "Analytics"
]
```

### Skills (skills JSONB)
```json
[
  "JavaScript",
  "React",
  "Node.js",
  "PostgreSQL",
  "AWS"
]
```

## 🔍 Verification

After running migrations, verify the setup:

```sql
-- Check users table structure
\d app.users

-- Check user_profiles table structure  
\d app.user_profiles

-- Check indexes
SELECT indexname, tablename 
FROM pg_indexes 
WHERE schemaname = 'app' 
AND tablename IN ('users', 'user_profiles');

-- Test helper functions
SELECT * FROM app.get_or_create_user_profile('user-uuid-here');
```

## 🚨 Important Notes

1. **Backup your database** before running migrations
2. **Test in development** environment first
3. **Check for conflicts** with existing data
4. **Update your application code** to use the new fields
5. **Consider data migration** for existing users

## 🔗 Integration with Profile Page

The Profile page expects these fields to be available:

- **Personal Info:** firstName, lastName, email, phone, role
- **Media:** profilePicture (avatar_url), bannerImage (banner_url)  
- **Bio:** bio
- **Location:** location, timezone, availability
- **Social:** socialMedia (JSON object)
- **Interests:** interests (JSON array)

Make sure your backend API endpoints return these fields when fetching user profile data.

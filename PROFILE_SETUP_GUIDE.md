# Profile Management System Setup Guide

This guide walks you through setting up the complete Profile Management system for the Biz365 backend.

## 🎯 Overview

The Profile Management system provides comprehensive user profile functionality including:
- Personal information management (private to each user)
- Professional details (private to each user)
- Social media integration (private to each user)
- Skills and interests tracking (private to each user)
- Profile visibility controls (for future use)
- Notification preferences (private to each user)

**Note**: Users can only access and modify their own profile data. There is no public profile access or user search functionality.

## 📋 Prerequisites

1. **Database Setup**: PostgreSQL with the profile migrations applied
2. **Node.js**: Version 18+ with npm
3. **Backend Dependencies**: All required packages installed

## 🚀 Quick Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Run Database Migrations

```powershell
# Windows
.\scripts\run-profile-migrations.ps1

# Linux/Mac
chmod +x scripts/run-profile-migrations.sh
./scripts/run-profile-migrations.sh
```

### 3. Start the Server

```bash
npm run dev
```

### 4. Test the API

```powershell
# Windows
.\scripts\test-profile-api.ps1

# Linux/Mac
node test-profile-api.js
```

## 🗄️ Database Setup

### Required Migrations

1. **014_add_profile_fields.sql** - Adds profile fields to users table
2. **015_create_user_profiles_table.sql** - Creates dedicated profiles table

### Manual Migration (if needed)

```sql
-- Connect to your PostgreSQL database
psql -h localhost -U username -d database_name

-- Run migrations
\i db/migrations/014_add_profile_fields.sql
\i db/migrations/015_create_user_profiles_table.sql
```

## 🔧 Configuration

### Environment Variables

Add these to your `.env` file:

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/database_name

# JWT
JWT_SECRET=your-jwt-secret-key

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# Email (for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

## 📡 API Endpoints

### Base URL
```
/api/profile
```

### Available Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/profile` | Get user's own profile |
| PUT | `/api/profile` | Update user's own profile |
| PATCH | `/api/profile/social` | Update social media |
| PATCH | `/api/profile/interests` | Update interests |
| PATCH | `/api/profile/skills` | Update skills |
| PATCH | `/api/profile/settings` | Update settings |
| DELETE | `/api/profile` | Delete user's own profile |

**Note**: All endpoints are private - users can only access their own profile data.

## 🔐 Authentication

All endpoints require JWT authentication:

```javascript
const response = await fetch('/api/profile', {
  headers: {
    'Authorization': `Bearer ${jwtToken}`,
    'Content-Type': 'application/json'
  }
});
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
└── ... (other existing fields)
```

### User Profiles Table (New)
```sql
app.user_profiles
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key)
├── organization_id (UUID, Foreign Key)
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
└── ... (timestamps)
```

## 🧪 Testing

### Automated Tests

Run the comprehensive test suite:

```powershell
# Windows
.\scripts\test-profile-api.ps1

# Linux/Mac
node test-profile-api.js
```

### Manual Testing

1. **Start the server**:
   ```bash
   npm run dev
   ```

2. **Test with cURL**:
   ```bash
   # Get profile
   curl -H "Authorization: Bearer <token>" \
        -H "Content-Type: application/json" \
        http://localhost:3000/api/profile

   # Update profile
   curl -X PUT \
        -H "Authorization: Bearer <token>" \
        -H "Content-Type: application/json" \
        -d '{"firstName":"John","lastName":"Doe"}' \
        http://localhost:3000/api/profile
   ```

3. **Test with Postman**:
   - Import the API collection
   - Set up authentication
   - Test all endpoints

## 🔍 Troubleshooting

### Common Issues

1. **Database Connection Error**
   ```
   Error: Failed to connect to database
   ```
   **Solution**: Check DATABASE_URL in .env file

2. **Migration Errors**
   ```
   Error: relation "app.user_profiles" does not exist
   ```
   **Solution**: Run the database migrations

3. **Authentication Errors**
   ```
   Error: User not authenticated
   ```
   **Solution**: Check JWT token and authentication setup

4. **Validation Errors**
   ```
   Error: Validation failed
   ```
   **Solution**: Check request data format and validation rules

### Debug Mode

Enable debug logging:

```env
NODE_ENV=development
LOG_LEVEL=debug
```

### Health Check

Check if the system is running:

```bash
curl http://localhost:3000/health
```

## 📚 API Documentation

Complete API documentation is available in:
- `PROFILE_API_DOCUMENTATION.md` - Detailed endpoint documentation
- `PROFILE_DATABASE_SETUP.md` - Database setup guide

## 🔄 Integration with Frontend

### React Integration Example

```javascript
// Profile service for React
class ProfileService {
  static async getProfile() {
    const response = await fetch('/api/profile', {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json'
      }
    });
    return response.json();
  }

  static async updateProfile(profileData) {
    const response = await fetch('/api/profile', {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(profileData)
    });
    return response.json();
  }
}
```

## 🚀 Deployment

### Production Setup

1. **Environment Variables**:
   ```env
   NODE_ENV=production
   DATABASE_URL=postgresql://...
   JWT_SECRET=strong-secret-key
   ```

2. **Build and Start**:
   ```bash
   npm run build
   npm start
   ```

3. **Health Check**:
   ```bash
   curl https://your-domain.com/health
   ```

## 📈 Monitoring

### Logs
- Application logs: Check console output
- Database logs: Check PostgreSQL logs
- Error tracking: Monitor for 500 errors

### Metrics
- API response times
- Database query performance
- User profile update frequency

## 🔒 Security Considerations

1. **Input Validation**: All inputs are validated using Zod schemas
2. **SQL Injection**: All queries use parameterized statements
3. **Authentication**: JWT tokens with proper expiration
4. **Authorization**: Users can only access their own data
5. **Rate Limiting**: API endpoints are rate limited
6. **Data Privacy**: Soft deletes preserve data for compliance

## 📞 Support

If you encounter issues:

1. Check the logs for error messages
2. Verify database migrations are applied
3. Test with the provided test scripts
4. Check environment variables
5. Review the API documentation

## 🎉 Success!

Once everything is set up, you should have:

✅ Complete profile management API  
✅ Database with all required tables  
✅ Input validation and error handling  
✅ Authentication and authorization  
✅ Comprehensive test coverage  
✅ API documentation  
✅ Production-ready deployment  

The Profile Management system is now ready for use!

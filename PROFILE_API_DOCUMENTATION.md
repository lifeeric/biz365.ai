# Profile Management API Documentation

This document describes the Profile Management API endpoints that allow users to manage their own profile data.

## 🔗 Base URL
```
/api/profile
```

## 🔐 Authentication
All endpoints require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <jwt_token>
```

## 📋 Endpoints

### 1. Get User Profile
**GET** `/api/profile`

Get the current user's complete profile information.

#### Response
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "firstName": "John",
  "lastName": "Doe",
  "fullName": "John Doe",
  "profilePicture": "https://example.com/avatar.jpg",
  "bannerImage": "https://example.com/banner.jpg",
  "bio": "Software developer passionate about technology",
  "phone": "+1234567890",
  "location": "New York, NY",
  "timezone": "America/New_York",
  "availability": "available",
  "jobTitle": "Senior Developer",
  "company": "Tech Corp",
  "industry": "Technology",
  "experienceYears": 5,
  "interests": ["Technology", "Business", "Marketing"],
  "skills": ["JavaScript", "React", "Node.js"],
  "socialMedia": {
    "twitter": "https://twitter.com/johndoe",
    "linkedin": "https://linkedin.com/in/johndoe",
    "github": "https://github.com/johndoe"
  },
  "profileVisibility": "public",
  "emailNotifications": true,
  "smsNotifications": false,
  "marketingEmails": true,
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-15T10:30:00Z",
  "lastLogin": "2024-01-15T09:00:00Z"
}
```

### 2. Update User Profile
**PUT** `/api/profile`

Update the current user's profile information.

#### Request Body
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "bio": "Updated bio",
  "location": "San Francisco, CA",
  "timezone": "America/Los_Angeles",
  "availability": "available",
  "profilePicture": "https://example.com/new-avatar.jpg",
  "bannerImage": "https://example.com/new-banner.jpg",
  "jobTitle": "Lead Developer",
  "company": "New Tech Corp",
  "industry": "Software",
  "experienceYears": 6,
  "interests": ["Technology", "AI", "Machine Learning"],
  "skills": ["JavaScript", "React", "Node.js", "Python"],
  "socialMedia": {
    "twitter": "https://twitter.com/johndoe",
    "linkedin": "https://linkedin.com/in/johndoe",
    "github": "https://github.com/johndoe",
    "website": "https://johndoe.com"
  },
  "profileVisibility": "public",
  "emailNotifications": true,
  "smsNotifications": false,
  "marketingEmails": false
}
```

#### Response
```json
{
  "message": "Profile updated successfully",
  "profile": {
    "id": "uuid",
    "firstName": "John",
    "lastName": "Doe",
    "fullName": "John Doe",
    "profilePicture": "https://example.com/new-avatar.jpg",
    "bannerImage": "https://example.com/new-banner.jpg",
    "bio": "Updated bio",
    "phone": "+1234567890",
    "location": "San Francisco, CA",
    "timezone": "America/Los_Angeles",
    "availability": "available",
    "jobTitle": "Lead Developer",
    "company": "New Tech Corp",
    "industry": "Software",
    "experienceYears": 6,
    "interests": ["Technology", "AI", "Machine Learning"],
    "skills": ["JavaScript", "React", "Node.js", "Python"],
    "socialMedia": {
      "twitter": "https://twitter.com/johndoe",
      "linkedin": "https://linkedin.com/in/johndoe",
      "github": "https://github.com/johndoe",
      "website": "https://johndoe.com"
    },
    "profileVisibility": "public",
    "emailNotifications": true,
    "smsNotifications": false,
    "marketingEmails": false,
    "updatedAt": "2024-01-15T10:30:00Z"
  }
}
```

### 3. Update Social Media Links
**PATCH** `/api/profile/social`

Update only the social media links.

#### Request Body
```json
{
  "twitter": "https://twitter.com/newhandle",
  "instagram": "https://instagram.com/newhandle",
  "linkedin": "https://linkedin.com/in/newhandle",
  "github": "https://github.com/newhandle",
  "website": "https://newwebsite.com"
}
```

#### Response
```json
{
  "message": "Social media updated successfully",
  "socialMedia": {
    "twitter": "https://twitter.com/newhandle",
    "instagram": "https://instagram.com/newhandle",
    "linkedin": "https://linkedin.com/in/newhandle",
    "github": "https://github.com/newhandle",
    "website": "https://newwebsite.com"
  }
}
```

### 4. Update Interests
**PATCH** `/api/profile/interests`

Update only the user's interests.

#### Request Body
```json
{
  "interests": ["Technology", "Business", "Marketing", "NFC", "Analytics"]
}
```

#### Response
```json
{
  "message": "Interests updated successfully",
  "interests": ["Technology", "Business", "Marketing", "NFC", "Analytics"]
}
```

### 5. Update Skills
**PATCH** `/api/profile/skills`

Update only the user's skills.

#### Request Body
```json
{
  "skills": ["JavaScript", "React", "Node.js", "PostgreSQL", "AWS", "Docker"]
}
```

#### Response
```json
{
  "message": "Skills updated successfully",
  "skills": ["JavaScript", "React", "Node.js", "PostgreSQL", "AWS", "Docker"]
}
```

### 6. Update Profile Settings
**PATCH** `/api/profile/settings`

Update only the profile settings.

#### Request Body
```json
{
  "profileVisibility": "public",
  "emailNotifications": true,
  "smsNotifications": false,
  "marketingEmails": false
}
```

#### Response
```json
{
  "message": "Settings updated successfully",
  "settings": {
    "profileVisibility": "public",
    "emailNotifications": true,
    "smsNotifications": false,
    "marketingEmails": false
  }
}
```

### 7. Delete Profile
**DELETE** `/api/profile`

Soft delete the user's profile.

#### Response
```json
{
  "message": "Profile deleted successfully"
}
```

### 8. Profile Access Control
**Note**: Users can only access and modify their own profile data. There are no public profile endpoints or user search functionality. Each user is isolated to their own profile information only.

## 🔍 Validation Rules

### Personal Information
- `firstName`: String, 1-50 characters
- `lastName`: String, 1-50 characters
- `phone`: String, valid phone number format
- `bio`: String, max 500 characters
- `location`: String, max 100 characters
- `timezone`: String, max 50 characters
- `availability`: Enum: 'available', 'busy', 'away', 'offline'

### Professional Information
- `jobTitle`: String, max 100 characters
- `company`: String, max 100 characters
- `industry`: String, max 50 characters
- `experienceYears`: Integer, 0-50

### Arrays
- `interests`: Array of strings, max 20 items, each max 50 characters
- `skills`: Array of strings, max 30 items, each max 50 characters

### Social Media
- All social media URLs must be valid URLs
- Supported platforms: twitter, instagram, linkedin, github, website

### Settings
- `profileVisibility`: Enum: 'public', 'private', 'organization'
- `emailNotifications`: Boolean
- `smsNotifications`: Boolean
- `marketingEmails`: Boolean

## 🚨 Error Responses

### 400 Bad Request
```json
{
  "error": "Validation failed",
  "details": [
    {
      "code": "too_small",
      "minimum": 1,
      "type": "string",
      "inclusive": true,
      "exact": false,
      "message": "First name is required",
      "path": ["firstName"]
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "error": "User not authenticated"
}
```

### 404 Not Found
```json
{
  "error": "Profile not found"
}
```

### 500 Internal Server Error
```json
{
  "error": "Failed to update profile"
}
```

## 🔧 Usage Examples

### JavaScript/TypeScript
```typescript
// Get profile
const response = await fetch('/api/profile', {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});
const profile = await response.json();

// Update profile
const updateResponse = await fetch('/api/profile', {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    firstName: 'John',
    lastName: 'Doe',
    bio: 'Updated bio',
    interests: ['Technology', 'Business']
  })
});
```

### cURL
```bash
# Get profile
curl -H "Authorization: Bearer <token>" \
     -H "Content-Type: application/json" \
     https://api.example.com/api/profile

# Update profile
curl -X PUT \
     -H "Authorization: Bearer <token>" \
     -H "Content-Type: application/json" \
     -d '{"firstName":"John","lastName":"Doe"}' \
     https://api.example.com/api/profile
```

## 📊 Rate Limiting

All profile endpoints are subject to rate limiting:
- **Rate Limit**: 100 requests per 15 minutes per user
- **Headers**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

## 🔒 Security Notes

1. **Authentication Required**: All endpoints require valid JWT token
2. **User Isolation**: Users can ONLY access their own profile data - no access to other users' profiles
3. **Input Validation**: All inputs are validated using Zod schemas
4. **SQL Injection Protection**: All queries use parameterized statements
5. **Soft Deletes**: Profile deletion is soft delete, data is preserved
6. **No Public Access**: No public profile endpoints - all profile data is private to the user
7. **No User Search**: No functionality to search or browse other users' profiles

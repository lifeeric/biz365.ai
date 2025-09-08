# Biz365 Backend API

A production-ready Node.js API for Biz365 built with TypeScript, Express, PostgreSQL, and JWT authentication.

## 🚀 Features

- **Authentication**: JWT with HttpOnly cookies
- **Multi-tenancy**: Organization-based data isolation
- **NFC Management**: Tag creation, bulk import, and redirect handling
- **Customer Management**: CRUD operations with bulk import
- **Analytics**: Comprehensive tracking and reporting
- **Security**: Helmet, CORS, input validation
- **Database**: PostgreSQL with migrations and indexes

## 📋 Prerequisites

- Node.js 20+
- PostgreSQL 12+
- npm or yarn

## 🛠️ Installation

1. **Clone and navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   cp env.example .env
   # Edit .env with your database credentials
   ```

4. **Set up the database:**
   ```bash
   npm run setup-db
   ```

5. **Build the project:**
   ```bash
   npm run build
   ```

## 🚀 Running the Application

### Development
```bash
npm run dev
```

### Production
```bash
npm run build
npm start
```

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user and organization
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user
- `POST /api/auth/change-password` - Change password

### Organizations
- `GET /api/organizations` - Get organization details
- `PUT /api/organizations` - Update organization
- `GET /api/organizations/users` - Get organization users
- `POST /api/organizations/users` - Create user
- `PUT /api/organizations/users/:id` - Update user
- `DELETE /api/organizations/users/:id` - Delete user

### Customers
- `GET /api/customers` - Get customers (paginated)
- `GET /api/customers/:id` - Get customer by ID
- `POST /api/customers` - Create customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer
- `POST /api/customers/bulk-import` - Bulk import customers

### NFC Tags
- `GET /nfc/r/:uid` - **Public NFC redirect endpoint**
- `GET /api/nfc/tags` - Get NFC tags (paginated)
- `GET /api/nfc/tags/:id` - Get NFC tag by ID
- `POST /api/nfc/tags` - Create NFC tag
- `PUT /api/nfc/tags/:id` - Update NFC tag
- `DELETE /api/nfc/tags/:id` - Delete NFC tag
- `POST /api/nfc/tags/bulk-import` - Bulk import NFC tags (max 500)

### Analytics
- `GET /api/analytics/overview` - Get analytics overview
- `GET /api/analytics/nfc` - Get NFC analytics
- `GET /api/analytics/customers` - Get customer analytics
- `GET /api/analytics/events` - Get detailed events
- `POST /api/analytics/events` - Record custom event

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | - |
| `DB_HOST` | Database host | localhost |
| `DB_PORT` | Database port | 5432 |
| `DB_NAME` | Database name | biz365 |
| `DB_USER` | Database user | - |
| `DB_PASSWORD` | Database password | - |
| `JWT_SECRET` | JWT signing secret | - |
| `JWT_EXPIRES_IN` | JWT expiration time | 7d |
| `JWT_COOKIE_NAME` | JWT cookie name | biz365_token |
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment | development |
| `FRONTEND_URLS` | Allowed CORS origins | - |
| `API_BASE_URL` | API base URL | - |

### CORS Configuration

The API is configured to allow requests from:
- `https://lp.biz365.ai` (Landing Page)
- `https://db.biz365.ai` (Dashboard)
- `https://ap.biz365.ai` (Admin Panel)
- `https://mp.biz365.ai` (Mobile Portal)

## 🗄️ Database Schema

### Tables
- **organizations** - Organization data
- **users** - User accounts with role-based access
- **customers** - Customer data with organization isolation
- **nfc_tags** - NFC tag management with redirect URLs
- **analytics** - Event tracking and analytics data

### Key Features
- UUID primary keys
- Organization-based tenancy (org_id on all business tables)
- Automatic timestamps (created_at, updated_at)
- Optimized indexes for performance
- Foreign key constraints for data integrity

## 🔒 Security Features

- **JWT Authentication** with HttpOnly cookies
- **Password Hashing** using bcrypt (12 rounds)
- **CORS Protection** with whitelisted origins
- **Helmet Security Headers**
- **Input Validation** and sanitization
- **SQL Injection Protection** with parameterized queries
- **Rate Limiting** (can be added)

## 📈 Performance

- **Database Indexes** on frequently queried columns
- **Connection Pooling** for PostgreSQL
- **Pagination** on all list endpoints
- **Efficient Queries** with proper JOINs
- **Transaction Support** for data consistency

## 🚀 Deployment

### Coolify Deployment

1. **Set environment variables** in Coolify dashboard
2. **Configure database** connection
3. **Deploy** using the provided configuration

### Manual Deployment

1. **Build the application:**
   ```bash
   npm run build
   ```

2. **Set production environment:**
   ```bash
   export NODE_ENV=production
   ```

3. **Run database migrations:**
   ```bash
   npm run migrate
   ```

4. **Start the application:**
   ```bash
   npm start
   ```

## 🧪 Testing

The API includes comprehensive error handling and validation. Test endpoints using:

- **Postman** collection (can be created)
- **curl** commands
- **Frontend applications**

## 📝 API Documentation

### Authentication Flow

1. **Register** a new organization and admin user
2. **Login** to receive JWT token in HttpOnly cookie
3. **Access protected endpoints** using the cookie
4. **Logout** to clear the cookie

### NFC Redirect Flow

1. **Create NFC tags** via API
2. **Physical NFC tag** contains UID
3. **User taps NFC** → redirects to `/nfc/r/:uid`
4. **API redirects** to configured URL
5. **Analytics recorded** automatically

### Bulk Import

- **Customers**: Up to 1000 per import
- **NFC Tags**: Up to 500 per import
- **Error handling** for duplicates and validation
- **Transaction support** for data consistency

## 🔧 Development

### Project Structure
```
backend/
├── src/
│   ├── lib/           # Utilities (database, JWT, password)
│   ├── routes/        # API route handlers
│   └── index.ts       # Main application
├── db/
│   └── migrations/    # Database migrations
├── scripts/           # Setup and utility scripts
└── dist/             # Compiled JavaScript
```

### Adding New Features

1. **Create route file** in `src/routes/`
2. **Add database migration** if needed
3. **Update types** and interfaces
4. **Add tests** and documentation
5. **Update README** with new endpoints

## 📞 Support

For issues and questions:
- Check the logs for error details
- Verify database connection
- Ensure environment variables are set
- Check CORS configuration for frontend requests

## 🎯 Next Steps

- [ ] Add rate limiting
- [ ] Implement email notifications
- [ ] Add WhatsApp integration
- [ ] Add Google Business Profile integration
- [ ] Add SMS capabilities
- [ ] Implement advanced analytics
- [ ] Add API documentation (Swagger)
- [ ] Add comprehensive testing suite

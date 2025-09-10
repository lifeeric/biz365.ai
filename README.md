# 🚀 Biz365 Backend API

A production-ready Node.js backend API for the Biz365 ecosystem, built with TypeScript, Express, PostgreSQL, and JWT authentication.

## ✨ Features-ssh

- **🔐 Authentication & Authorization**
  - JWT-based authentication with HttpOnly cookies
  - Multi-tenant architecture with organization support
  - Password hashing with bcrypt
  - OTP verification system

- **🏢 Multi-Tenant Architecture**
  - Organization-based data isolation
  - User management per organization
  - Role-based access control

- **📱 NFC Management**
  - NFC tag CRUD operations
  - Bulk import of 500 BizCodes
  - NFC redirect functionality (`/nfc/r/:uid`)
  - Analytics and tracking

- **👥 Customer Management**
  - Customer CRUD operations
  - Customer analytics
  - Multi-organization support

- **📊 Analytics & Reporting**
  - Real-time analytics
  - Event tracking
  - Performance metrics

- **🔒 Security**
  - CORS protection
  - Helmet security headers
  - Input validation
  - SQL injection protection

## 🛠️ Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Authentication**: JWT + bcrypt
- **Security**: Helmet, CORS
- **Validation**: Built-in validation

## 📋 Prerequisites

- Node.js 20+
- PostgreSQL 12+
- npm or yarn

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/BhavinMali18/backend.git
cd backend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Setup
```bash
cp env.example .env
# Edit .env with your database credentials
```

### 4. Database Setup
```bash
# Create database
createdb biz365

# Run migrations
npm run migrate

# Import 500 BizCodes
npm run import-bizcodes
```

### 5. Start Development Server
```bash
npm run dev
```

The API will be available at `http://localhost:3000`

## 📚 API Documentation

### Authentication Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | User registration |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/logout` | User logout |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/verify-otp` | Verify OTP |
| POST | `/api/auth/resend-otp` | Resend OTP |
| POST | `/api/auth/change-password` | Change password |

### Organization Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/organizations` | List organizations |
| POST | `/api/organizations` | Create organization |
| GET | `/api/organizations/:id` | Get organization |
| PUT | `/api/organizations/:id` | Update organization |
| DELETE | `/api/organizations/:id` | Delete organization |

### NFC Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/nfc/tags` | List NFC tags |
| POST | `/api/nfc/tags` | Create NFC tag |
| GET | `/api/nfc/tags/:id` | Get NFC tag |
| PUT | `/api/nfc/tags/:id` | Update NFC tag |
| DELETE | `/api/nfc/tags/:id` | Delete NFC tag |
| GET | `/api/nfc/r/:uid` | NFC redirect |
| POST | `/api/nfc/tags/bulk-import` | Bulk import tags |
| POST | `/api/nfc/generate-uids` | Generate UIDs |

### Customer Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/customers` | List customers |
| POST | `/api/customers` | Create customer |
| GET | `/api/customers/:id` | Get customer |
| PUT | `/api/customers/:id` | Update customer |
| DELETE | `/api/customers/:id` | Delete customer |

### Analytics Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/overview` | Analytics overview |
| GET | `/api/analytics/nfc` | NFC analytics |
| GET | `/api/analytics/customers` | Customer analytics |
| POST | `/api/analytics/events` | Track event |

## 🔧 Configuration

### Environment Variables

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=biz365
DB_USER=your_username
DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d
JWT_COOKIE_NAME=biz365_token

# Server Configuration
PORT=3000
NODE_ENV=development

# CORS Configuration
FRONTEND_URLS=http://localhost:5173,http://localhost:5174,http://localhost:5175
```

## 📦 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run migrate` - Run database migrations
- `npm run import-bizcodes` - Import 500 BizCodes
- `npm run lint` - Run ESLint

## 🗄️ Database Schema

### Organizations
- `id` (Primary Key)
- `name` (Organization name)
- `created_at`, `updated_at`

### Users
- `id` (Primary Key)
- `email` (Unique)
- `password_hash`
- `first_name`, `last_name`
- `org_id` (Foreign Key)
- `role` (admin, user)
- `is_active`
- `last_login`
- `created_at`, `updated_at`

### NFC Tags
- `id` (Primary Key)
- `uid` (Unique identifier)
- `target_url`
- `org_id` (Foreign Key)
- `is_active`
- `last_provisioned_at`
- `created_at`, `updated_at`

### Customers
- `id` (Primary Key)
- `name`, `email`, `phone`
- `org_id` (Foreign Key)
- `created_at`, `updated_at`

### Analytics Events
- `id` (Primary Key)
- `event_type`
- `event_data` (JSON)
- `org_id` (Foreign Key)
- `created_at`

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **HttpOnly Cookies**: Prevents XSS attacks
- **Password Hashing**: bcrypt with salt rounds
- **CORS Protection**: Configurable origin allowlist
- **Helmet Security**: Security headers
- **Input Validation**: Request validation
- **SQL Injection Protection**: Parameterized queries

## 🌐 CORS Configuration

The API supports multiple frontend domains:
- `http://localhost:5173` (Landing Page)
- `http://localhost:5174` (User Dashboard)
- `http://localhost:5175` (Admin Dashboard)
- Production domains (configurable)

## 📊 500 BizCodes Integration

The backend comes with 500 pre-configured BizCodes ready for NFC tag management:

```bash
# Import BizCodes
npm run import-bizcodes
```

This creates a "Test Organization" with 500 NFC tags ready for use.

## 🚀 Deployment

### Production Build
```bash
npm run build
npm start
```

### Docker Deployment
```bash
# Build image
docker build -t biz365-backend .

# Run container
docker run -p 3000:3000 biz365-backend
```

### Environment Variables for Production
```env
NODE_ENV=production
DB_HOST=your-production-db-host
DB_USER=your-production-db-user
DB_PASSWORD=your-production-db-password
JWT_SECRET=your-production-jwt-secret
FRONTEND_URLS=https://lp.biz365.ai,https://db.biz365.ai,https://ap.biz365.ai
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Contact: support@biz365.ai

## 🔗 Related Repositories

- [Landing Page](https://github.com/BhavinMali18/landingpage.git)
- [User Dashboard](https://github.com/BhavinMali18/userdashbord.git)
- [Admin Dashboard](https://github.com/BhavinMali18/admin-core.git)

---

**Built with ❤️ for Biz365**
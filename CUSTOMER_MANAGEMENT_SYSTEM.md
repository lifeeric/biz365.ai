# Customer Management System - Complete Implementation Guide

## 📋 Overview

This document provides a comprehensive guide to the Customer Management System, including database schema, API endpoints, and usage examples.

## 🗄️ Database Schema

### Customers Table (`app.customers`)

The customers table already exists with all required fields:

**Core Fields:**
- `id` (UUID) - Primary key
- `organization_id` (UUID) - Organization reference
- `user_id` (UUID) - User who created the customer
- `firstname` (VARCHAR) - First name
- `lastname` (VARCHAR) - Last name

**Contact Information:**
- `email` (VARCHAR) - Email address (optional)
- `mobile_number` (VARCHAR) - Mobile number in US format (+1XXXXXXXXXX)
- `whatsapp_number` (VARCHAR) - WhatsApp number
- `preferred_contact_method` (VARCHAR) - 'WhatsApp' or 'Email'

**Address Information:**
- `address_line1` (VARCHAR) - Address line 1
- `address_line2` (VARCHAR) - Address line 2
- `city` (VARCHAR) - City
- `state` (VARCHAR) - State
- `zip` (VARCHAR) - ZIP code
- `country` (VARCHAR) - Country (default: 'US')

**Important Dates:**
- `date_of_birth` (DATE) - Birth date
- `anniversary_date` (DATE) - Anniversary date

**Source & Segmentation:**
- `source` (VARCHAR) - 'Manual', 'CSV Import', 'POS', 'Referral', 'Website'
- `segment` (VARCHAR) - Customer segment

**Purchase History:**
- `last_order_at` (TIMESTAMP) - Last order date
- `order_count` (INTEGER) - Total number of orders
- `lifetime_value` (DECIMAL) - Total lifetime value
- `aov` (DECIMAL) - Average order value

**Status:**
- `is_blocked` (BOOLEAN) - Whether customer is blocked
- `created_at` (TIMESTAMP) - Creation timestamp
- `updated_at` (TIMESTAMP) - Last update timestamp

### POS Transactions Table (`app.pos_transactions`)

**Core Fields:**
- `id` (UUID) - Primary key
- `organization_id` (UUID) - Organization reference
- `customer_id` (UUID) - Customer reference
- `transaction_id` (VARCHAR) - External POS transaction ID
- `transaction_date` (TIMESTAMP) - Transaction date/time
- `transaction_type` (VARCHAR) - 'purchase', 'return', 'refund', 'exchange'

**Financial Details:**
- `subtotal` (DECIMAL) - Subtotal amount
- `tax_amount` (DECIMAL) - Tax amount
- `discount_amount` (DECIMAL) - Discount amount
- `total_amount` (DECIMAL) - Total amount
- `currency` (VARCHAR) - Currency code (default: 'USD')

**Payment Information:**
- `payment_method` (VARCHAR) - Payment method
- `payment_status` (VARCHAR) - 'pending', 'completed', 'failed', 'refunded'

**Location & Staff:**
- `store_location` (VARCHAR) - Store location
- `register_number` (VARCHAR) - Register number
- `cashier_id` (VARCHAR) - Cashier ID
- `cashier_name` (VARCHAR) - Cashier name

**Items & Rewards:**
- `items` (JSONB) - Array of purchased items
- `loyalty_points_earned` (INTEGER) - Points earned
- `loyalty_points_redeemed` (INTEGER) - Points redeemed
- `rewards_applied` (JSONB) - Applied rewards

**POS System:**
- `pos_system` (VARCHAR) - POS system name (Square, Shopify POS, Toast, etc.)
- `pos_system_version` (VARCHAR) - POS system version
- `import_source` (VARCHAR) - 'POS', 'Manual', 'API'
- `imported_at` (TIMESTAMP) - Import timestamp

## 🚀 API Endpoints

### 1. Get All Customers

**Endpoint:** `GET /api/customers`

**Query Parameters:**
- `page` (number) - Page number (default: 1)
- `limit` (number) - Items per page (default: 50)
- `sortBy` (string) - Sort column (default: 'created_at')
- `sortOrder` (string) - 'ASC' or 'DESC' (default: 'DESC')
- `search` (string) - Search by name, email, or phone
- `source` (string) - Filter by source ('Manual', 'CSV Import', 'POS')
- `hasEmail` (boolean) - Filter by email presence ('true', 'false')
- `hasMobile` (boolean) - Filter by mobile presence ('true', 'false')
- `segment` (string) - Filter by segment

**Response:**
```json
{
  "customers": [
    {
      "id": "uuid",
      "firstname": "John",
      "lastname": "Doe",
      "email": "john@example.com",
      "mobile_number": "+12025551234",
      "source": "Manual",
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "totalPages": 2
  }
}
```

### 2. Create Single Customer

**Endpoint:** `POST /api/customers`

**Request Body:**
```json
{
  "firstname": "John",
  "lastname": "Doe",
  "email": "john@example.com",
  "mobile_number": "2025551234",
  "whatsapp_number": "+12025551234",
  "date_of_birth": "1990-01-15",
  "anniversary_date": "2015-06-20",
  "address_line1": "123 Main St",
  "address_line2": "Apt 4B",
  "city": "New York",
  "state": "NY",
  "zip": "10001",
  "country": "US"
}
```

**Validation Rules:**
- At least one contact method (email OR mobile_number) is required
- Email must be valid format if provided
- Mobile number must be 10 or 11 digits (US format)
- All fields are optional except contact method

**Response:**
```json
{
  "message": "Customer created successfully",
  "customer": { ... }
}
```

### 3. Upload Customers from CSV

**Endpoint:** `POST /api/customers/upload-csv`

**Request:** Multipart form data with file field named `file`

**CSV Format:**
```csv
firstname,lastname,email,mobile_number,address_line1,city,state,zip,date_of_birth,anniversary_date
John,Doe,john@example.com,2025551234,123 Main St,New York,NY,10001,1990-01-15,2015-06-20
Jane,Smith,jane@example.com,2025555678,456 Oak Ave,Los Angeles,CA,90001,1985-03-22,2010-08-15
```

**Supported Column Names:**
- `firstname`, `first_name`, `FirstName`
- `lastname`, `last_name`, `LastName`
- `email`, `Email`
- `mobile_number`, `phone`, `Phone`, `mobile`
- `whatsapp_number`, `whatsapp`
- `date_of_birth`, `dob`, `birthday`
- `anniversary_date`, `anniversary`
- `address_line1`, `address1`, `address`
- `address_line2`, `address2`
- `city`, `City`
- `state`, `State`
- `zip`, `zipcode`, `postal_code`
- `country`

**Response:**
```json
{
  "message": "CSV upload completed",
  "summary": {
    "total": 100,
    "success": 95,
    "errors": 5
  },
  "errors": [
    {
      "row": 10,
      "data": { ... },
      "errors": ["Invalid email format"]
    }
  ]
}
```

### 4. Import Customers from POS

**Endpoint:** `POST /api/pos-import/customers`

**Request Body:**
```json
{
  "pos_system": "Square",
  "customers": [
    {
      "firstname": "John",
      "lastname": "Doe",
      "email": "john@example.com",
      "mobile_number": "2025551234",
      "address": "123 Main St",
      "city": "New York",
      "state": "NY",
      "zip": "10001",
      "transactions": [
        {
          "transaction_id": "TXN-12345",
          "transaction_date": "2025-01-15T14:30:00Z",
          "transaction_type": "purchase",
          "subtotal": 45.00,
          "tax_amount": 3.60,
          "discount_amount": 5.00,
          "total_amount": 43.60,
          "payment_method": "credit_card",
          "payment_status": "completed",
          "store_location": "Main Street Store",
          "items": [
            {
              "sku": "PROD-001",
              "name": "Product Name",
              "quantity": 2,
              "unit_price": 22.50,
              "total_price": 45.00,
              "category": "Electronics"
            }
          ],
          "loyalty_points_earned": 43,
          "loyalty_points_redeemed": 0
        }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "message": "POS import completed successfully",
  "results": {
    "total": 100,
    "customersCreated": 75,
    "customersUpdated": 25,
    "transactionsImported": 450,
    "errors": []
  }
}
```

### 5. Get Single Customer

**Endpoint:** `GET /api/customers/:id`

**Response:**
```json
{
  "customer": {
    "id": "uuid",
    "firstname": "John",
    "lastname": "Doe",
    "email": "john@example.com",
    "mobile_number": "+12025551234",
    "recent_transactions": [
      {
        "id": "uuid",
        "transaction_id": "TXN-12345",
        "transaction_date": "2025-01-15T14:30:00Z",
        "total_amount": 43.60,
        "items": [...],
        "pos_system": "Square"
      }
    ]
  }
}
```

### 6. Update Customer

**Endpoint:** `PUT /api/customers/:id`

**Request Body:** (All fields optional)
```json
{
  "firstname": "John",
  "lastname": "Doe",
  "email": "newemail@example.com",
  "mobile_number": "+12025559999",
  "segment": "VIP",
  "is_blocked": false
}
```

### 7. Delete Customer

**Endpoint:** `DELETE /api/customers/:id`

**Response:**
```json
{
  "message": "Customer deleted successfully"
}
```

### 8. Get Customer Transactions

**Endpoint:** `GET /api/pos-import/transactions/:customerId`

**Query Parameters:**
- `page` (number) - Page number
- `limit` (number) - Items per page (default: 20)

**Response:**
```json
{
  "transactions": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "totalPages": 3
  }
}
```

### 9. Get POS Import Statistics

**Endpoint:** `GET /api/pos-import/stats`

**Response:**
```json
{
  "stats": {
    "total_customers_with_transactions": 500,
    "total_transactions": 2500,
    "total_revenue": 125000.00,
    "average_transaction_value": 50.00,
    "last_transaction_date": "2025-01-15T14:30:00Z",
    "first_transaction_date": "2024-01-01T10:00:00Z",
    "pos_systems_count": 2,
    "pos_systems": ["Square", "Shopify POS"]
  }
}
```

## 📊 Features Summary

### ✅ Customer Management
- **Add Single Customer** - Manual entry with validation
- **Bulk CSV Upload** - Upload hundreds of customers at once
- **POS Integration** - Import customers with full transaction history
- **Advanced Filtering** - Filter by source, email, mobile, segment
- **Search** - Search by name, email, or phone
- **Sorting** - Sort by any column (A-Z, Z-A, date, etc.)

### ✅ Data Validation
- **Contact Method Required** - At least email OR mobile number
- **US Phone Format** - Automatic +1 prefix for US numbers
- **Email Validation** - Valid email format check
- **Date Validation** - Birth date and anniversary date validation
- **Duplicate Prevention** - Unique email and mobile per organization

### ✅ Source Tracking
- **Manual** - Added manually through UI
- **CSV Import** - Uploaded via CSV file
- **POS** - Imported from POS system

### ✅ Transaction History
- **Full Purchase History** - All transactions from POS
- **Transaction Details** - Items, amounts, dates, payment methods
- **Customer Statistics** - Order count, lifetime value, AOV
- **Loyalty Points** - Points earned and redeemed

### ✅ Filtering Options
- **By Source** - Manual, CSV, POS
- **By Email** - Has email / No email
- **By Mobile** - Has mobile / No mobile
- **By Segment** - VIP, Loyal, etc.
- **By Search** - Name, email, phone

## 🔧 Setup Instructions

### 1. Run Database Migration

```bash
node backend/scripts/run-pos-transactions-migration.js
```

This creates the `pos_transactions` table and customer transaction summary view.

### 2. Verify Installation

The customers table already exists with all required fields. The new POS transactions table will be created by the migration.

### 3. Test APIs

Use the provided API endpoints to:
1. Create a test customer
2. Upload a CSV file
3. Import POS data
4. View customer list with filters

## 📝 Usage Examples

### Example 1: Add Customer Manually

```javascript
const response = await fetch('/api/customers', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    firstname: 'John',
    lastname: 'Doe',
    email: 'john@example.com',
    mobile_number: '2025551234',
    city: 'New York',
    state: 'NY',
    zip: '10001'
  })
});
```

### Example 2: Upload CSV

```javascript
const formData = new FormData();
formData.append('file', csvFile);

const response = await fetch('/api/customers/upload-csv', {
  method: 'POST',
  body: formData
});
```

### Example 3: Import from POS

```javascript
const response = await fetch('/api/pos-import/customers', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    pos_system: 'Square',
    customers: [
      {
        firstname: 'John',
        lastname: 'Doe',
        email: 'john@example.com',
        transactions: [...]
      }
    ]
  })
});
```

### Example 4: Filter Customers

```javascript
// Get customers from POS with email
const response = await fetch('/api/customers?source=POS&hasEmail=true&page=1&limit=50');

// Search customers
const response = await fetch('/api/customers?search=john&sortBy=firstname&sortOrder=ASC');

// Get VIP customers
const response = await fetch('/api/customers?segment=VIP');
```

## 🎯 Best Practices

1. **Always validate data** before importing
2. **Use CSV import** for bulk operations
3. **Track source** for all customers
4. **Keep phone numbers** in US format (+1XXXXXXXXXX)
5. **Update customer statistics** after POS imports
6. **Use filtering** to segment customers effectively
7. **Monitor import errors** and fix data quality issues

## 🔐 Security

- All endpoints require JWT authentication
- Organization-level data isolation
- Unique email and mobile per organization
- Soft delete support (is_blocked flag)

## 📈 Performance

- Indexed columns for fast queries
- Pagination for large datasets
- Efficient bulk imports with transactions
- Optimized queries for filtering and sorting

---

**Status:** ✅ Fully Implemented and Ready for Use

# Biz365 Email System

A comprehensive email system for Biz365 with automatic welcome emails, template management, and delivery tracking.

## Features

### 🎯 Core Functionality
- **Welcome Email Automation** - Automatically sends welcome emails when users are created
- **Template System** - HTML email templates with variable substitution
- **SMTP Integration** - Full SMTP support with nodemailer
- **Delivery Tracking** - Email open tracking with pixel tracking
- **Bulk Email Support** - Send emails to multiple recipients
- **Email Validation** - Built-in email address validation

### 📧 Email Types
- **Welcome Emails** - Sent automatically when users sign up
- **Password Reset** - Secure password reset with tokens
- **Email Verification** - Account verification emails
- **Notifications** - Custom notification emails
- **Custom Emails** - Send any HTML email content

### 🔧 Technical Features
- **HTML Templates** - Rich HTML email templates
- **Variable Substitution** - Dynamic content with template variables
- **Unsubscribe Support** - Built-in unsubscribe functionality
- **Error Handling** - Comprehensive error handling and logging
- **Configuration Testing** - Test SMTP configuration
- **Analytics** - Email delivery and open statistics

## Setup

### 1. Environment Variables

Add these environment variables to your `.env` file:

```bash
# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Email Settings
EMAIL_FROM_ADDRESS=noreply@biz365.ai
FRONTEND_URL=https://app.biz365.ai
BACKEND_URL=https://api.biz365.ai

# Test Email (for testing)
TEST_EMAIL=test@example.com
```

### 2. Gmail Setup (Recommended)

For Gmail SMTP:

1. **Enable 2-Factor Authentication** on your Google account
2. **Generate an App Password**:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a password for "Mail"
3. **Use the App Password** in `SMTP_PASSWORD`

### 3. Other SMTP Providers

#### Outlook/Hotmail
```bash
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
```

#### Yahoo
```bash
SMTP_HOST=smtp.mail.yahoo.com
SMTP_PORT=587
SMTP_SECURE=false
```

#### Custom SMTP Server
```bash
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
SMTP_SECURE=false
```

## Usage

### 1. Test Email Configuration

Run the test script to verify your SMTP setup:

```bash
node test-email.js
```

Or use the API endpoint:

```bash
GET /api/email/test-config
```

### 2. Send Welcome Email

When creating a user, the welcome email is sent automatically:

```javascript
// User creation automatically sends welcome email
const user = await UserService.createUser({
  email: 'user@example.com',
  password: 'securepassword',
  firstName: 'John',
  lastName: 'Doe',
  sendWelcomeEmail: true // Default: true
});
```

Or send manually:

```javascript
await EmailService.sendWelcomeEmail({
  email: 'user@example.com',
  name: 'John Doe',
  dashboardUrl: 'https://app.biz365.ai/dashboard'
});
```

### 3. API Endpoints

#### Email Management
- `POST /api/email/welcome` - Send welcome email
- `POST /api/email/password-reset` - Send password reset email
- `POST /api/email/verification` - Send verification email
- `POST /api/email/notification` - Send notification email
- `POST /api/email/send` - Send custom email
- `POST /api/email/bulk` - Send bulk emails

#### User Management
- `POST /api/users` - Create user (auto-sends welcome email)
- `POST /api/users/:id/welcome-email` - Send welcome email to existing user
- `POST /api/users/password-reset` - Send password reset
- `POST /api/users/verify-email` - Verify email address

#### Testing & Configuration
- `GET /api/email/test-config` - Test SMTP configuration
- `POST /api/email/test/send-email` - Send test email
- `GET /api/email/templates` - Get email templates
- `GET /api/email/stats` - Get email statistics

### 4. Email Templates

#### Welcome Email Template
The welcome email uses the `Welcome Email.html` template with these variables:
- `{{name}}` - User's name
- `{{PRIMARY_CTA_URL}}` - Dashboard URL
- `{{POLICY_URL}}` - Privacy policy URL
- `{{TERMS_URL}}` - Terms of service URL
- `{{CONTACT_URL}}` - Contact page URL

#### Custom Templates
Create custom templates by modifying the HTML files or using the template API:

```javascript
const template = {
  subject: 'Custom Email',
  html: '<h1>Hello {{name}}!</h1>',
  variables: ['name']
};
```

### 5. Email Tracking

#### Open Tracking
Emails automatically include tracking pixels:

```javascript
await EmailService.sendEmail({
  to: 'user@example.com',
  subject: 'Test Email',
  html: '<h1>Hello!</h1>',
  trackingPixel: true // Default: true
});
```

#### Unsubscribe Links
Automatic unsubscribe footer:

```javascript
await EmailService.sendEmail({
  to: 'user@example.com',
  subject: 'Newsletter',
  html: '<h1>Newsletter Content</h1>',
  unsubscribeUrl: 'https://app.biz365.ai/unsubscribe?email=user@example.com'
});
```

## API Examples

### Create User with Welcome Email

```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "email": "newuser@example.com",
    "password": "securepassword",
    "firstName": "John",
    "lastName": "Doe",
    "sendWelcomeEmail": true
  }'
```

### Send Welcome Email Manually

```bash
curl -X POST http://localhost:3000/api/email/welcome \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "email": "user@example.com",
    "name": "John Doe",
    "dashboardUrl": "https://app.biz365.ai/dashboard"
  }'
```

### Send Password Reset Email

```bash
curl -X POST http://localhost:3000/api/email/password-reset \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "name": "John Doe",
    "resetToken": "reset-token-here"
  }'
```

### Test Email Configuration

```bash
curl -X GET http://localhost:3000/api/email/test-config \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Send Test Email

```bash
curl -X POST http://localhost:3000/api/email/test/send-email \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "email": "test@example.com",
    "name": "Test User"
  }'
```

## Error Handling

The email system includes comprehensive error handling:

### Common Errors

1. **SMTP Authentication Failed**
   ```
   Error: Invalid login
   Solution: Check SMTP_USER and SMTP_PASSWORD
   ```

2. **Connection Timeout**
   ```
   Error: Connection timeout
   Solution: Check SMTP_HOST and SMTP_PORT
   ```

3. **Invalid Email Address**
   ```
   Error: Invalid email format
   Solution: Validate email address format
   ```

### Error Response Format

```json
{
  "success": false,
  "message": "Failed to send email",
  "error": {
    "code": "SMTP_ERROR",
    "details": "Authentication failed"
  }
}
```

## Monitoring & Analytics

### Email Statistics

Get email delivery statistics:

```bash
curl -X GET http://localhost:3000/api/email/stats \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Response:
```json
{
  "success": true,
  "data": {
    "totalSent": 1500,
    "totalDelivered": 1480,
    "totalFailed": 20,
    "openRate": 0.75,
    "clickRate": 0.25
  }
}
```

### Delivery Status

Track individual email delivery:

```json
{
  "success": true,
  "data": {
    "messageId": "message-id-here",
    "accepted": ["user@example.com"],
    "rejected": [],
    "pending": []
  }
}
```

## Security Considerations

### 1. SMTP Credentials
- Store SMTP credentials in environment variables
- Use App Passwords for Gmail/Outlook
- Rotate passwords regularly

### 2. Email Content
- Sanitize HTML content
- Validate email addresses
- Implement rate limiting

### 3. Tracking
- Respect user privacy
- Provide unsubscribe options
- Comply with GDPR/CAN-SPAM

## Troubleshooting

### 1. Emails Not Sending

Check these in order:
1. Verify SMTP configuration
2. Check network connectivity
3. Validate email addresses
4. Check spam folders
5. Review server logs

### 2. Gmail Issues

Common Gmail problems:
1. **2FA Required** - Enable 2-Factor Authentication
2. **App Password** - Use App Password, not regular password
3. **Less Secure Apps** - Enable if using regular password
4. **Quota Exceeded** - Check Gmail sending limits

### 3. Template Issues

If templates aren't working:
1. Check file permissions
2. Verify template path
3. Validate HTML syntax
4. Test variable substitution

## Development

### Running Tests

```bash
# Test email configuration
node test-email.js

# Test API endpoints
npm test

# Test specific functionality
npm run test:email
```

### Adding New Templates

1. Create HTML template file
2. Add template to `EmailService`
3. Update template variables
4. Test template rendering

### Customizing Welcome Email

1. Edit `Welcome Email.html`
2. Update template variables
3. Test with different data
4. Deploy changes

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review error logs
3. Test SMTP configuration
4. Contact support team

## Changelog

### v1.0.0
- Initial email system implementation
- Welcome email automation
- SMTP integration
- Template system
- Delivery tracking
- Bulk email support

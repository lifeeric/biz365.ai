# 📧 **BIZ365 CAMPAIGN EMAIL SYSTEM**

## 📋 **OVERVIEW**

This guide covers the automated email delivery system for campaigns using SMTP. When a campaign is created, you can now send beautiful, branded emails to your customers with campaign links automatically included.

---

## ✨ **FEATURES**

### **✅ Core Capabilities:**
- 📧 **Automated Email Delivery** via SMTP
- 🔗 **Campaign Links** automatically included in emails
- 🎨 **Beautiful HTML Templates** with gold branding
- 👥 **Customer Segmentation** for targeted campaigns
- 📊 **Email Performance Tracking** (sent, failed, opened, clicked)
- 📅 **Schedule Emails** for future delivery
- 🧪 **Test Email** functionality
- 📈 **Real-time Analytics** integration

---

## 🔧 **SETUP**

### **1. Configure SMTP Settings**

Add these environment variables to your `.env` file:

```env
# Email Configuration
EMAIL_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
MAIL_FROM=noreply@biz365.ai
```

### **2. For Gmail Users:**

1. **Enable 2-Factor Authentication** in your Google Account
2. **Generate an App Password:**
   - Go to Google Account → Security
   - Under "Signing in to Google", select "App passwords"
   - Create a new app password for "Mail"
   - Use this password as `SMTP_PASS`

### **3. For Other SMTP Providers:**

Update `SMTP_HOST`, `SMTP_PORT`, and `SMTP_SECURE` accordingly:
- **SendGrid**: `smtp.sendgrid.net` (Port 587)
- **Mailgun**: `smtp.mailgun.org` (Port 587)
- **AWS SES**: `email-smtp.us-east-1.amazonaws.com` (Port 587)

---

## 📡 **API ENDPOINTS**

### **1. Send Campaign Emails**

Send emails to all customers matching the campaign criteria:

```http
POST /api/campaigns/:campaignId/send-email
Authorization: Bearer {token}
Content-Type: application/json

{
  "emailSubject": "🎉 Special Offer Just for You!",
  "emailContent": "<p>Hi {{first_name}},</p><p>We have an exclusive offer...</p>",
  "recipientFilters": {
    "segmentIds": ["vip", "loyal"],
    "customerIds": ["uuid1", "uuid2"],
    "tags": ["premium"],
    "status": "active"
  },
  "sendImmediately": true,
  "scheduleTime": "2024-12-25T10:00:00Z"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "sent": 150,
    "failed": 2,
    "totalCustomers": 152,
    "campaignLink": "https://biz365.ai/c/abc123",
    "errors": [
      {
        "customerId": "uuid3",
        "email": "invalid@email",
        "error": "Invalid email address"
      }
    ]
  },
  "message": "Campaign emails sent to 150 customers"
}
```

### **2. Send Test Email**

Test your campaign email before sending to all customers:

```http
POST /api/campaigns/:campaignId/send-test-email
Authorization: Bearer {token}
Content-Type: application/json

{
  "testEmail": "your-test@email.com",
  "emailContent": "<p>Hi {{first_name}},</p><p>We have an exclusive offer...</p>"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Test email sent to your-test@email.com"
  },
  "message": "Test email sent to your-test@email.com"
}
```

### **3. Get Email Statistics**

View email performance metrics for your campaign:

```http
GET /api/campaigns/:campaignId/email-stats
Authorization: Bearer {token}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "campaignId": "camp_123",
    "campaignName": "Holiday Sale 2024",
    "campaignLink": "https://biz365.ai/c/abc123",
    "emailStats": {
      "sent_count": "150",
      "failed_count": "2",
      "opened_count": "95",
      "clicked_count": "42"
    }
  }
}
```

---

## 🎨 **EMAIL TEMPLATE**

### **Built-in Features:**

1. **Responsive Design** - Works on all devices
2. **Gold Branding** - Matches Biz365 theme
3. **Campaign Link Button** - Prominent CTA with gold gradient
4. **Personalization** - Supports customer variables
5. **Plain Text Fallback** - For email clients without HTML support

### **Personalization Variables:**

Use these variables in your email content:

- `{{customer_name}}` - Full customer name
- `{{first_name}}` - Customer's first name
- `{{last_name}}` - Customer's last name
- `{{email}}` - Customer's email address

**Example:**
```html
<p>Hi {{first_name}},</p>
<p>We're excited to offer you an exclusive deal!</p>
<p>As a {{customer_tier}} member, you get 20% off.</p>
```

---

## 🎯 **CUSTOMER SEGMENTATION**

### **Filter Options:**

```javascript
{
  "recipientFilters": {
    // Send to specific customer segments
    "segmentIds": ["vip", "loyal", "promising"],
    
    // Send to specific customers
    "customerIds": ["uuid1", "uuid2", "uuid3"],
    
    // Send to customers with specific tags
    "tags": ["premium", "goldcard"],
    
    // Send only to active customers
    "status": "active"
  }
}
```

### **Available Segments:**

- **VIP** - High-value customers
- **Loyal** - Repeat customers
- **Promising** - Potential VIP customers
- **Can't Lose** - At-risk high-value customers
- **Lost** - Inactive customers

---

## 📊 **TRACKING & ANALYTICS**

### **Automatic Tracking:**

Every email action is tracked in `app.campaign_analytics`:

```sql
-- Email sent successfully
event_type: 'email_sent'

-- Email delivery failed
event_type: 'email_failed'

-- Customer opened email
event_type: 'email_opened'

-- Customer clicked campaign link
event_type: 'email_clicked'
```

### **Performance Metrics:**

Campaign performance is updated in `app.campaign_performance`:

- **sent_count** - Total emails sent (successful + failed)
- **delivered_count** - Successfully delivered emails
- **opened_count** - Emails opened by customers
- **clicked_count** - Campaign links clicked
- **converted_count** - Customers who completed action

---

## 🚀 **USAGE EXAMPLES**

### **Example 1: Welcome Campaign**

```javascript
// After customer signs up
POST /api/campaigns/:campaignId/send-email
{
  "emailSubject": "Welcome to Biz365! 🎉",
  "emailContent": `
    <h2>Welcome, {{first_name}}!</h2>
    <p>We're thrilled to have you join our community.</p>
    <p>As a welcome gift, here's 10% off your first purchase.</p>
    <p>Click below to explore our exclusive offers:</p>
  `,
  "recipientFilters": {
    "customerIds": [newCustomerId]
  },
  "sendImmediately": true
}
```

### **Example 2: VIP Exclusive Offer**

```javascript
POST /api/campaigns/:campaignId/send-email
{
  "emailSubject": "💎 VIP Exclusive: Your Special Reward",
  "emailContent": `
    <h2>Hi {{first_name}},</h2>
    <p>As one of our valued VIP members, you get early access to our biggest sale!</p>
    <p><strong>Your exclusive benefits:</strong></p>
    <ul>
      <li>30% off everything</li>
      <li>Free shipping</li>
      <li>Double loyalty points</li>
    </ul>
  `,
  "recipientFilters": {
    "segmentIds": ["vip"],
    "status": "active"
  },
  "sendImmediately": false,
  "scheduleTime": "2024-12-20T08:00:00Z"
}
```

### **Example 3: Win-Back Campaign**

```javascript
POST /api/campaigns/:campaignId/send-email
{
  "emailSubject": "We Miss You! Come Back for 25% Off",
  "emailContent": `
    <h2>Hey {{first_name}},</h2>
    <p>We haven't seen you in a while and we miss you!</p>
    <p>Here's a special 25% discount to welcome you back.</p>
    <p>Valid for the next 7 days only!</p>
  `,
  "recipientFilters": {
    "segmentIds": ["lost"],
    "status": "active"
  },
  "sendImmediately": true
}
```

---

## 🔗 **CAMPAIGN LINK INTEGRATION**

### **Automatic Link Generation:**

When a campaign is created, a unique campaign link is automatically generated:

```
https://biz365.ai/c/abc123
```

### **Link Features:**

- ✅ **Automatically included** in all campaign emails
- ✅ **Prominently displayed** as a gold gradient button
- ✅ **Click tracking** enabled
- ✅ **QR code generation** available
- ✅ **Conversion tracking** integrated

### **Campaign Link in Email:**

The campaign link appears as a beautiful button:

```html
<a href="https://biz365.ai/c/abc123" class="campaign-button">
  🎁 Click Here to Access Campaign
</a>
```

With fallback text link below for accessibility.

---

## 📈 **PERFORMANCE OPTIMIZATION**

### **Best Practices:**

1. **Segment Your Audience**
   - Target specific customer groups
   - Personalize content for each segment
   - Higher engagement rates

2. **Test Before Sending**
   - Use the test email endpoint
   - Verify all links work
   - Check mobile responsiveness

3. **Schedule Strategically**
   - Send during optimal times
   - Consider customer timezones
   - Avoid weekends for B2B

4. **Track Performance**
   - Monitor open rates
   - Analyze click-through rates
   - Optimize based on data

### **Email Deliverability Tips:**

- ✅ Use a verified sender domain
- ✅ Maintain a good sender reputation
- ✅ Include unsubscribe option
- ✅ Avoid spam trigger words
- ✅ Test with multiple email clients

---

## 🛠 **TROUBLESHOOTING**

### **Email Not Sending:**

1. **Check SMTP Configuration**
   ```bash
   # Verify in logs
   [MAIL:DISABLED] - EMAIL_ENABLED is false
   ```
   Solution: Set `EMAIL_ENABLED=true`

2. **Authentication Failed**
   ```bash
   SMTP authentication error
   ```
   Solution: Verify SMTP_USER and SMTP_PASS

3. **No Customers Found**
   ```json
   { "sent": 0, "message": "No customers found matching criteria" }
   ```
   Solution: Adjust recipientFilters

### **Low Open Rates:**

- Improve subject lines
- Segment audience better
- Send at optimal times
- Verify sender reputation

### **High Bounce Rate:**

- Clean email list regularly
- Verify email addresses
- Check for typos
- Remove invalid emails

---

## 📊 **INTEGRATION WITH EXISTING FEATURES**

### **Magic QR:**
Campaign emails can include QR codes generated from campaign links.

### **Membership:**
Send exclusive offers to membership tiers via segment filtering.

### **WhatsApp:**
Follow up email campaigns with WhatsApp messages for multi-channel engagement.

### **Analytics:**
All email metrics feed into the unified campaign analytics dashboard.

---

## 🎉 **SUCCESS METRICS**

Track these KPIs for your email campaigns:

- **Delivery Rate**: `(sent - failed) / sent * 100`
- **Open Rate**: `opened / delivered * 100`
- **Click-Through Rate**: `clicked / opened * 100`
- **Conversion Rate**: `converted / clicked * 100`
- **ROI**: `revenue / cost * 100`

---

## 🚀 **READY FOR PRODUCTION**

Your campaign email system is **fully integrated** and ready to use! 

### **What's Included:**

✅ **SMTP Email Delivery** with HTML templates  
✅ **Campaign Link Integration** with automatic inclusion  
✅ **Customer Segmentation** for targeted campaigns  
✅ **Performance Tracking** with detailed analytics  
✅ **Test Email** functionality  
✅ **Scheduled Emails** for future delivery  
✅ **Personalization** with customer variables  
✅ **Beautiful Design** with gold branding  

Start sending impactful campaign emails to your customers today! 📧✨

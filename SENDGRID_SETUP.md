# 📧 **SENDGRID EMAIL - COMPLETE SETUP GUIDE**

## 📋 **QUICK ANSWER**

**Add this Webhook URL to your SendGrid account:**

```
https://api.biz365.ai/webhooks/sendgrid
```

---

## 🔧 **SENDGRID SETUP**

### **Step 1: Go to SendGrid**

URL: https://app.sendgrid.com/

### **Step 2: Create API Key**

1. Go to **Settings** → **API Keys**
2. Click **"Create API Key"**
3. Name: **"Biz365 Production"**
4. Select: **"Full Access"** (or restrict to Mail Send only)
5. Click **"Create & View"**
6. **Copy the API Key** (starts with `SG.`)
   - ⚠️ You can only see this once!
   - Save it immediately

### **Step 3: Verify Sender Identity**

#### **Option A: Single Sender Verification (Quick)**

1. Go to **Settings** → **Sender Authentication**
2. Click **"Verify a Single Sender"**
3. Enter email: `noreply@biz365.ai`
4. Fill in sender details:
   ```
   From Name: Biz365
   From Email: noreply@biz365.ai
   Reply To: support@biz365.ai
   Company: Biz365
   Address: Your business address
   ```
5. Check your email and verify

#### **Option B: Domain Authentication (Recommended for Production)**

1. Go to **Settings** → **Sender Authentication**
2. Click **"Authenticate Your Domain"**
3. Select DNS host: **Cloudflare** (or your provider)
4. Enter domain: `biz365.ai`
5. SendGrid provides DNS records:
   ```
   Type: CNAME
   Host: em1234.biz365.ai
   Value: u1234567.wl123.sendgrid.net
   
   Type: CNAME
   Host: s1._domainkey.biz365.ai
   Value: s1.domainkey.u1234567.wl123.sendgrid.net
   
   Type: CNAME
   Host: s2._domainkey.biz365.ai
   Value: s2.domainkey.u1234567.wl123.sendgrid.net
   ```
6. Add these to your DNS (Cloudflare)
7. Click **"Verify"** in SendGrid
8. Wait for verification (can take up to 48 hours)

### **Step 4: Configure Event Webhook**

1. Go to **Settings** → **Mail Settings** → **Event Webhook**
2. Toggle **"Event Webhook Status"** to **ON**
3. Enter **HTTP Post URL:**
   ```
   https://api.biz365.ai/webhooks/sendgrid
   ```
4. Select events to receive:
   ```
   ✅ Processed - Email processed by SendGrid
   ✅ Delivered - Email delivered successfully
   ✅ Opened - Recipient opened email
   ✅ Clicked - Recipient clicked link
   ✅ Bounced - Email bounced
   ✅ Dropped - Email dropped (invalid/spam)
   ✅ Spam Report - Marked as spam
   ✅ Unsubscribe - User unsubscribed
   ```
5. Click **"Save"**

---

## 🔐 **ENVIRONMENT VARIABLES**

Add to your `backend/production.env`:

```env
# SendGrid Configuration
SENDGRID_API_KEY=SG.your_api_key_here
SENDGRID_FROM_EMAIL=noreply@biz365.ai
SENDGRID_FROM_NAME=Biz365

# SendGrid Webhook
SENDGRID_WEBHOOK_URL=https://api.biz365.ai/webhooks/sendgrid

# Email Configuration (if replacing SMTP)
EMAIL_PROVIDER=sendgrid
EMAIL_ENABLED=true
MAIL_FROM=noreply@biz365.ai
MAIL_FROM_NAME=Biz365
```

---

## 📡 **WEBHOOK EVENTS**

### **Delivery Events:**
- `processed` - SendGrid has accepted email
- `delivered` - Email delivered to inbox
- `deferred` - Delivery temporarily delayed
- `bounce` - Email bounced (hard/soft)
- `dropped` - Email dropped before send

### **Engagement Events:**
- `open` - Recipient opened email
- `click` - Recipient clicked link
- `spam_report` - Marked as spam
- `unsubscribe` - Unsubscribed from emails

---

## 🔄 **EMAIL SENDING FLOW**

### **Sending Email with SendGrid:**

```typescript
import sgMail from '@sendgrid/mail';

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

const msg = {
  to: 'customer@example.com',
  from: {
    email: 'noreply@biz365.ai',
    name: 'Biz365'
  },
  subject: 'Welcome to Biz365!',
  text: 'Plain text content',
  html: '<p>HTML content with <strong>formatting</strong></p>',
  trackingSettings: {
    clickTracking: { enable: true },
    openTracking: { enable: true }
  }
};

await sgMail.send(msg);
```

### **Webhook Processing:**

```
1. Email sent via SendGrid API
   ↓
2. SendGrid delivers email
   ↓
3. Customer opens/clicks email
   ↓
4. SendGrid sends webhook to:
   POST https://api.biz365.ai/webhooks/sendgrid
   [
     {
       "email": "customer@example.com",
       "event": "open",
       "timestamp": 1234567890,
       "sg_message_id": "..."
     }
   ]
   ↓
5. Backend processes event:
   - Updates email status
   - Tracks campaign analytics
   - Updates customer engagement
```

---

## 🎨 **SENDGRID TEMPLATES**

### **Create Email Templates:**

1. Go to **Email API** → **Dynamic Templates**
2. Click **"Create a Dynamic Template"**
3. Name: **"Campaign Email"**
4. Click **"Add Version"**
5. Choose editor: **"Code Editor"** or **"Design Editor"**

### **Template Example:**

```html
<!DOCTYPE html>
<html>
<head>
  <style>
    .button {
      background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
      color: #000;
      padding: 15px 40px;
      text-decoration: none;
      border-radius: 30px;
      font-weight: bold;
    }
  </style>
</head>
<body>
  <h1>{{subject}}</h1>
  <p>Hi {{customer_name}},</p>
  <p>{{message_content}}</p>
  <a href="{{campaign_link}}" class="button">
    Click Here
  </a>
</body>
</html>
```

### **Use Template in Code:**

```typescript
await sgMail.send({
  to: 'customer@example.com',
  from: 'noreply@biz365.ai',
  templateId: 'd-1234567890abcdef',
  dynamicTemplateData: {
    subject: 'Special Offer!',
    customer_name: 'John',
    message_content: 'Get 20% off today!',
    campaign_link: 'https://biz365.ai/offer'
  }
});
```

---

## 🔒 **WEBHOOK SECURITY**

### **Verify SendGrid Webhook Signatures:**

```typescript
import { EventWebhookHeader, eventWebhook } from '@sendgrid/eventwebhook';

app.post('/webhooks/sendgrid', (req, res) => {
  const publicKey = process.env.SENDGRID_WEBHOOK_PUBLIC_KEY;
  const signature = req.headers[EventWebhookHeader.SIGNATURE];
  const timestamp = req.headers[EventWebhookHeader.TIMESTAMP];
  
  const ecPublicKey = eventWebhook.convertPublicKeyToECDSA(publicKey);
  const isValid = eventWebhook.verifySignature(
    ecPublicKey,
    req.body,
    signature,
    timestamp
  );
  
  if (!isValid) {
    return res.status(403).send('Forbidden');
  }
  
  // Process events
  const events = req.body;
  events.forEach(event => {
    console.log(`Email ${event.event}: ${event.email}`);
  });
  
  res.status(200).send('OK');
});
```

---

## 📊 **SENDGRID FEATURES**

### **Email Validation API:**

```typescript
// Validate email address before sending
const client = require('@sendgrid/client');
client.setApiKey(process.env.SENDGRID_API_KEY);

const [response] = await client.request({
  url: '/v3/validations/email',
  method: 'POST',
  body: { email: 'customer@example.com' }
});

if (response.body.result.verdict === 'Valid') {
  // Send email
}
```

### **Suppression Management:**

```typescript
// Check if email is in suppression list
const [response] = await client.request({
  url: '/v3/suppression/bounces/{email}',
  method: 'GET'
});
```

---

## 📈 **SENDGRID ANALYTICS**

### **Dashboard Analytics:**
- **Total Sent** - All emails sent
- **Delivered** - Successfully delivered
- **Opens** - Email opens (unique/total)
- **Clicks** - Link clicks (unique/total)
- **Bounces** - Hard/soft bounces
- **Spam Reports** - Marked as spam
- **Unsubscribes** - Opt-outs

### **Access Analytics:**
1. Go to **Stats** → **Overview**
2. View metrics by date range
3. Export reports

---

## 🚀 **INTEGRATION WITH BIZ365**

### **Replace SMTP with SendGrid:**

Current SMTP config:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=dev@biz365.ai
SMTP_PASS=pyzituzkmowryxls
```

SendGrid config (alternative):
```env
EMAIL_PROVIDER=sendgrid
SENDGRID_API_KEY=SG.your_api_key
SENDGRID_FROM_EMAIL=noreply@biz365.ai
```

**Benefits of SendGrid over SMTP:**
- ✅ Better deliverability
- ✅ Advanced analytics
- ✅ Template management
- ✅ Email validation
- ✅ Suppression management
- ✅ Higher sending limits

---

## 📋 **SENDGRID CHECKLIST**

### **Go to: https://app.sendgrid.com/**

Then complete:

- [ ] **API Key created** and copied
- [ ] **Sender verified:** `noreply@biz365.ai`
- [ ] **Domain authenticated:** `biz365.ai` (recommended)
- [ ] **Event Webhook configured:** `https://api.biz365.ai/webhooks/sendgrid`
- [ ] **Events selected:** delivered, opened, clicked, bounced
- [ ] **Webhook enabled**
- [ ] **API Key added** to `.env` file
- [ ] **Test email sent** successfully

---

## 🆚 **SENDGRID vs CURRENT SMTP**

### **Current Setup (Gmail SMTP):**
- ✅ Working for OTP
- ✅ Simple setup
- ⚠️ Limited to 500 emails/day
- ⚠️ Basic analytics
- ⚠️ Can be marked as spam

### **SendGrid (Recommended for Scale):**
- ✅ 100 emails/day (Free tier)
- ✅ 40,000 emails/day (Essentials: $19.95/month)
- ✅ Advanced analytics
- ✅ Template management
- ✅ Better deliverability
- ✅ Professional sender reputation
- ✅ Email validation API
- ✅ Suppression management

---

## ✅ **SUMMARY**

### **Add to SendGrid:**

1. ✅ **Webhook URL:**
   ```
   https://api.biz365.ai/webhooks/sendgrid
   ```

2. ✅ **Webhook Events:**
   - processed, delivered, opened, clicked, bounced, dropped, spam_report, unsubscribe

3. ✅ **Sender Email:**
   ```
   noreply@biz365.ai (or dev@biz365.ai)
   ```

4. ✅ **API Key** (copy to `.env`)

5. ✅ **Optional:** Authenticate domain `biz365.ai` for better deliverability

---

**You can use SendGrid OR keep your current Gmail SMTP!**

**Current Gmail SMTP is working fine for OTP. Consider SendGrid when you need:**
- Higher volume (>500 emails/day)
- Better analytics
- Template management
- Professional deliverability

**Your email system is production-ready either way!** 📧✨

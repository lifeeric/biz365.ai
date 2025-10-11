# 🔐 **COMPLETE API CREDENTIALS GUIDE - CLIENT REFERENCE**

## 📋 **TABLE OF CONTENTS**

1. [Stripe Payment Gateway](#stripe)
2. [WhatsApp Business API](#whatsapp)
3. [Twilio SMS/WhatsApp](#twilio)
4. [SendGrid Email Service](#sendgrid)
5. [Apple Sign In OAuth](#apple)
6. [POS Integration](#pos)
7. [Already Configured Services](#configured)
8. [Webhook URLs Summary](#webhooks)
9. [Security Best Practices](#security)
10. [Testing Checklist](#testing)

---

<a name="stripe"></a>
## 1️⃣ **STRIPE PAYMENT GATEWAY**

### **Dashboard Access:**
https://dashboard.stripe.com/

### **Required Credentials:**

| Credential | Format | Where to Find |
|------------|--------|---------------|
| **Secret Key (Live)** | `sk_live_...` | Dashboard → Developers → API keys |
| **Publishable Key (Live)** | `pk_live_...` | Same location |
| **Webhook Secret** | `whsec_...` | Dashboard → Developers → Webhooks |

### **Step-by-Step Setup:**

#### **1. Get API Keys:**
1. Log in to Stripe Dashboard
2. Go to **Developers** → **API keys**
3. Look for "Live mode" section
4. Copy **Secret key** (click "Reveal live key")
5. Copy **Publishable key**

#### **2. Configure Webhook:**
1. Go to **Developers** → **Webhooks**
2. Click **"+ Add endpoint"**
3. **Endpoint URL**: `https://api.biz365.ai/webhooks/stripe`
4. **Description**: "Biz365 Payment Events"
5. **Events to select**:
   - `checkout.session.completed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `charge.refunded`
6. Click **"Add endpoint"**
7. Copy the **Signing secret** (whsec_...)

### **Test Mode vs Live Mode:**
- ⚠️ Make sure you're in **LIVE MODE** (not test mode)
- Toggle is in the top-right corner of dashboard
- Test keys start with `sk_test_...` and `pk_test_...`
- Live keys start with `sk_live_...` and `pk_live_...`

### **What We'll Use This For:**
- Processing customer payments
- Subscription management
- Refund processing
- Invoice tracking
- Payment analytics

---

<a name="whatsapp"></a>
## 2️⃣ **WHATSAPP BUSINESS API (META)**

### **Dashboard Access:**
https://business.facebook.com/

### **Required Credentials:**

| Credential | Format | Where to Find |
|------------|--------|---------------|
| **Phone Number ID** | `123456789012345` | WhatsApp Manager → API Setup |
| **Business Account ID** | `123456789012345` | Business Settings → Business Info |
| **Access Token (Permanent)** | `EAAxxxxxxxxxxxxxx` | System Users → Create Token |
| **App Secret** | `abc123def456...` | Meta Developers → App Settings |
| **Verify Token** | `your_custom_string` | You create this |

### **Step-by-Step Setup:**

#### **1. Get WhatsApp Business API Access:**
1. Go to https://business.facebook.com/
2. Create a **Business Manager** account (if not already)
3. Go to **WhatsApp** → **Get Started**
4. Complete business verification
5. Wait for approval (can take 1-3 days)

#### **2. Get Phone Number ID:**
1. Go to **WhatsApp Manager**
2. Click on your **WhatsApp Business Account**
3. Go to **API Setup**
4. Copy the **Phone Number ID**

#### **3. Get Business Account ID:**
1. In Business Manager, click **Business Settings**
2. Click **Business Info**
3. Copy the **Business ID**

#### **4. Create Permanent Access Token:**
1. Go to **Business Settings** → **Users** → **System Users**
2. Click **"Add"** to create a system user
3. Name it "Biz365 Integration"
4. Assign role: **Admin**
5. Click **"Add Assets"** → Select WhatsApp Business Account
6. Full control: **Enable**
7. Click **"Generate New Token"**
8. Select permissions:
   - `whatsapp_business_management`
   - `whatsapp_business_messaging`
9. Set token to **never expire**
10. Copy and save the token securely

#### **5. Get App Secret:**
1. Go to https://developers.facebook.com/apps/
2. Select your app
3. Go to **Settings** → **Basic**
4. Click **"Show"** next to **App Secret**
5. Copy the secret

#### **6. Configure Webhook:**
1. In your app, go to **WhatsApp** → **Configuration**
2. Click **"Edit"** next to Webhook
3. **Callback URL**: `https://api.biz365.ai/webhooks/whatsapp`
4. **Verify Token**: Create a secure random string (e.g., `biz365_wa_verify_2024`)
5. Save this verify token - you'll need to give it to us
6. Click **"Verify and Save"**
7. **Subscribe to fields**: `messages`, `message_status`

### **Important Notes:**
- ⚠️ Access token must be **permanent** (never expire)
- ⚠️ Business verification required for production
- ⚠️ Phone number must be verified
- ⚠️ Message templates must be approved before sending

### **What We'll Use This For:**
- Two-way customer messaging
- WhatsApp campaigns
- Chat support
- Order notifications
- Appointment reminders

---

<a name="twilio"></a>
## 3️⃣ **TWILIO (SMS & WHATSAPP)**

### **Dashboard Access:**
https://console.twilio.com/

### **Required Credentials:**

| Credential | Format | Where to Find |
|------------|--------|---------------|
| **Account SID** | `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` | Console → Account Info |
| **Auth Token** | `your_auth_token` | Console → Account Info |
| **Phone Number** | `+1234567890` | Phone Numbers → Manage |

### **Step-by-Step Setup:**

#### **1. Get Account Credentials:**
1. Log in to Twilio Console
2. On the main page, you'll see **Account Info**
3. Copy **Account SID**
4. Copy **Auth Token** (click eye icon to reveal)

#### **2. Get/Buy Phone Number:**
1. Go to **Phone Numbers** → **Manage** → **Active numbers**
2. If you already have one, copy it
3. If not:
   - Click **"Buy a number"**
   - Select country
   - Select capabilities: **SMS** and/or **Voice**
   - Complete purchase

#### **3. Configure SMS Webhooks:**
1. Click on your phone number
2. Scroll to **Messaging**
3. **A MESSAGE COMES IN**:
   - Webhook: `https://api.biz365.ai/webhooks/twilio/sms`
   - HTTP POST
4. **STATUS CALLBACK URL**:
   - Webhook: `https://api.biz365.ai/webhooks/twilio/status`
   - HTTP POST
5. Click **Save**

#### **4. Configure WhatsApp (if using Twilio for WhatsApp):**
1. Go to **Messaging** → **Try it out** → **WhatsApp**
2. Follow Twilio's WhatsApp setup
3. Configure webhook:
   - URL: `https://api.biz365.ai/webhooks/twilio/whatsapp`
   - HTTP POST

### **Pricing:**
- SMS: ~$0.0075 per message (varies by country)
- WhatsApp: ~$0.005 per session
- Buy credits in advance

### **What We'll Use This For:**
- SMS campaigns
- OTP/verification codes
- SMS notifications
- WhatsApp messaging (alternative to Meta API)

---

<a name="sendgrid"></a>
## 4️⃣ **SENDGRID EMAIL SERVICE**

### **Dashboard Access:**
https://app.sendgrid.com/

### **Required Credentials:**

| Credential | Format | Where to Find |
|------------|--------|---------------|
| **API Key** | `SG.xxxxxxxxxxxx` | Settings → API Keys |
| **Verified Sender Email** | `noreply@yourdomain.com` | Settings → Sender Authentication |

### **Step-by-Step Setup:**

#### **1. Create API Key:**
1. Log in to SendGrid
2. Go to **Settings** → **API Keys**
3. Click **"Create API Key"**
4. **API Key Name**: "Biz365 Integration"
5. **API Key Permissions**: **Full Access** (or custom with Mail Send + Email Activity)
6. Click **"Create & View"**
7. **IMPORTANT**: Copy the key immediately - it won't be shown again

#### **2. Verify Sender Email:**
1. Go to **Settings** → **Sender Authentication**
2. Click **"Verify a Single Sender"**
3. Fill in your details:
   - From Name: Your Business Name
   - From Email: noreply@yourdomain.com
   - Reply To: support@yourdomain.com
4. Click **"Create"**
5. Check your email and verify

**OR Domain Authentication (Recommended):**
1. Go to **Settings** → **Sender Authentication**
2. Click **"Authenticate Your Domain"**
3. Follow DNS setup instructions
4. Add CNAME records to your domain DNS

#### **3. Configure Event Webhook:**
1. Go to **Settings** → **Mail Settings** → **Event Webhook**
2. Click **"Enable"**
3. **HTTP Post URL**: `https://api.biz365.ai/webhooks/sendgrid`
4. **Select Actions**:
   - ✓ Processed
   - ✓ Delivered
   - ✓ Open
   - ✓ Click
   - ✓ Bounce
   - ✓ Dropped
   - ✓ Spam Report
   - ✓ Unsubscribe
5. **OAuth**: Leave unchecked
6. Click **"Save"**

### **Important Notes:**
- ⚠️ Sender email MUST be verified
- ⚠️ Domain authentication improves deliverability
- ⚠️ Free tier: 100 emails/day
- ⚠️ Paid plans start at $19.95/month

### **What We'll Use This For:**
- Campaign emails
- Transactional emails
- Email open/click tracking
- Bounce management
- Unsubscribe handling

---

<a name="apple"></a>
## 5️⃣ **APPLE SIGN IN (OAUTH)**

### **Dashboard Access:**
https://developer.apple.com/account/

### **Required Credentials:**

| Credential | Format | Where to Find |
|------------|--------|---------------|
| **Services ID** | `com.yourcompany.app` | Identifiers → Services IDs |
| **Team ID** | `ABCDEF1234` | Membership page |
| **Key ID** | `ABCDEF1234` | Keys section |
| **Private Key** | `.p8 file` | Download from Keys |

### **Prerequisites:**
- Apple Developer Account ($99/year)
- Enrollment as organization (not individual)

### **Step-by-Step Setup:**

#### **1. Get Team ID:**
1. Log in to Apple Developer
2. Go to **Membership**
3. Copy your **Team ID** (10 characters)

#### **2. Create App ID (if not exists):**
1. Go to **Certificates, Identifiers & Profiles**
2. Click **Identifiers** → **+** (Add)
3. Select **App IDs** → Continue
4. Select **App** → Continue
5. Description: "Biz365 App"
6. Bundle ID: `com.biz365.app` (or your custom)
7. Capabilities: Enable **Sign In with Apple**
8. Click **Continue** → **Register**

#### **3. Create Services ID:**
1. Go to **Identifiers** → **+** (Add)
2. Select **Services IDs** → Continue
3. Description: "Biz365 Web"
4. Identifier: `com.biz365.service` (or your custom)
5. Click **Continue** → **Register**
6. Click on your new Services ID
7. Enable **Sign In with Apple**
8. Click **"Configure"**
9. **Primary App ID**: Select the App ID you created
10. **Domains and Subdomains**: Add `biz365.ai`
11. **Return URLs**: Add `https://api.biz365.ai/oauth/apple/callback`
12. Click **"Save"** → **"Continue"** → **"Register"**

#### **4. Create Private Key:**
1. Go to **Keys** → **+** (Add)
2. **Key Name**: "Biz365 Sign In with Apple Key"
3. Enable **Sign In with Apple**
4. Click **"Configure"**
5. Select your **Primary App ID**
6. Click **"Save"** → **"Continue"** → **"Register"**
7. **IMPORTANT**: Click **"Download"** immediately
   - File format: `AuthKey_XXXXXXXXXX.p8`
   - **Cannot download again!**
8. Copy the **Key ID** (shown before download)

#### **5. Send Us:**
1. Services ID (e.g., `com.biz365.service`)
2. Team ID (e.g., `S6P4LLGR6R`)
3. Key ID (e.g., `9UX9US6T2J`)
4. The `.p8` file content (open in text editor and copy)

### **What We'll Use This For:**
- Alternative login method
- Enhanced privacy for users
- iOS app integration
- Better user experience on Apple devices

---

<a name="pos"></a>
## 6️⃣ **POS INTEGRATION**

### **Which POS System Do You Use?**

Select your POS system and we'll provide specific instructions:

---

#### **A) SQUARE POS**

**Dashboard**: https://squareup.com/dashboard/

**Required:**
1. **Application ID**: Dashboard → Apps → Select App → Credentials
2. **Access Token**: Dashboard → Apps → Select App → OAuth
3. **Location ID**: Dashboard → Locations

**Webhook**: `https://api.biz365.ai/webhooks/pos/square`

**Events**:
- `payment.created`
- `order.created`
- `order.updated`

---

#### **B) SHOPIFY POS**

**Dashboard**: https://admin.shopify.com/

**Required:**
1. **API Key**: Apps → Create App → API credentials
2. **API Secret Key**: Same location
3. **Access Token**: After app installation
4. **Store URL**: `yourstore.myshopify.com`

**Webhook**: `https://api.biz365.ai/webhooks/pos/shopify`

**Events**:
- `orders/create`
- `orders/paid`
- `orders/updated`

---

#### **C) CLOVER POS**

**Dashboard**: https://www.clover.com/dashboard/

**Required:**
1. **App ID**: Developer Dashboard → Your App
2. **App Secret**: Same location
3. **Merchant ID**: Settings → API Tokens

**Webhook**: `https://api.biz365.ai/webhooks/pos/clover`

---

#### **D) TOAST POS**

**Dashboard**: https://pos.toasttab.com/

**Required:**
1. **Client ID**: Developer Portal → Apps
2. **Client Secret**: Same location
3. **Restaurant GUID**: Settings

**Webhook**: `https://api.biz365.ai/webhooks/pos/toast`

---

#### **E) CUSTOM/OTHER POS**

Please provide:
1. **POS System Name**
2. **API Documentation URL**
3. **API Endpoint**
4. **Authentication Method** (API Key, OAuth, Basic Auth)
5. **Webhook Support?** (Yes/No)

---

### **Required Data from POS:**

For loyalty program to work, we need:
- ✓ Transaction ID
- ✓ Customer Phone Number (E.164 format: +1234567890)
- ✓ Transaction Amount
- ✓ Currency (USD, INR, etc.)
- ✓ Timestamp
- ✓ Line Items (optional but recommended)

---

<a name="configured"></a>
## ✅ **ALREADY CONFIGURED SERVICES**

These are already set up and working - no action needed!

### **Google Sign In OAuth:**
- ✅ Client ID: `374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com`
- ✅ Client Secret: Configured
- ✅ Redirect URI: `https://api.biz365.ai/oauth/google/callback`
- ✅ Status: **Working**

### **Google Business Profile API:**
- ✅ Same credentials as Google Sign In
- ✅ Redirect URI: `https://api.biz365.ai/api/google-business/oauth/callback`
- ✅ Status: **Working**

### **Google Maps API:**
- ✅ API Key: Configured
- ✅ Places API: Enabled
- ✅ Status: **Working**

---

<a name="webhooks"></a>
## 📡 **WEBHOOK URLs SUMMARY**

All webhooks are ready and waiting for your configuration:

| Service | Webhook URL | HTTP Method |
|---------|-------------|-------------|
| **Stripe** | `https://api.biz365.ai/webhooks/stripe` | POST |
| **WhatsApp** | `https://api.biz365.ai/webhooks/whatsapp` | GET (verify), POST (events) |
| **Twilio SMS** | `https://api.biz365.ai/webhooks/twilio/sms` | POST |
| **Twilio Status** | `https://api.biz365.ai/webhooks/twilio/status` | POST |
| **Twilio WhatsApp** | `https://api.biz365.ai/webhooks/twilio/whatsapp` | POST |
| **SendGrid** | `https://api.biz365.ai/webhooks/sendgrid` | POST |
| **Square POS** | `https://api.biz365.ai/webhooks/pos/square` | POST |
| **Shopify POS** | `https://api.biz365.ai/webhooks/pos/shopify` | POST |

### **OAuth Redirect URLs:**

| Service | Redirect URL |
|---------|--------------|
| **Google OAuth** | `https://api.biz365.ai/oauth/google/callback` |
| **Apple OAuth** | `https://api.biz365.ai/oauth/apple/callback` |
| **Google Business** | `https://api.biz365.ai/api/google-business/oauth/callback` |

---

<a name="security"></a>
## 🔒 **SECURITY BEST PRACTICES**

### **Storing Credentials:**
- ✓ Never commit credentials to git
- ✓ Use environment variables
- ✓ Keep backup in secure password manager
- ✓ Rotate keys periodically

### **Sharing Credentials:**
- ✓ Send via encrypted email
- ✓ Use secure file sharing (e.g., password-protected zip)
- ✓ Don't send via plain SMS
- ✓ Delete messages after we confirm receipt

### **Access Control:**
- ✓ Use limited scope tokens when possible
- ✓ Create separate API users for each integration
- ✓ Enable 2FA on all accounts
- ✓ Monitor API usage regularly

---

<a name="testing"></a>
## ✅ **TESTING CHECKLIST**

After providing credentials, we will test:

### **Stripe:**
- [ ] Test payment processing
- [ ] Test webhook delivery
- [ ] Test subscription creation
- [ ] Test refund processing

### **WhatsApp:**
- [ ] Test message sending
- [ ] Test message receiving
- [ ] Test template messages
- [ ] Test webhook delivery

### **Twilio:**
- [ ] Test SMS sending
- [ ] Test SMS receiving
- [ ] Test status callbacks
- [ ] Test delivery reports

### **SendGrid:**
- [ ] Test email sending
- [ ] Test open tracking
- [ ] Test click tracking
- [ ] Test bounce handling

### **Apple Sign In:**
- [ ] Test login flow
- [ ] Test token exchange
- [ ] Test user data retrieval
- [ ] Test token refresh

### **POS Integration:**
- [ ] Test transaction sync
- [ ] Test customer lookup
- [ ] Test loyalty points calculation
- [ ] Test webhook delivery

---

## 📞 **SUPPORT & ASSISTANCE**

Need help with any setup?

### **We Can:**
- ✓ Guide you step-by-step via screen share
- ✓ Provide video tutorials
- ✓ Answer questions about each service
- ✓ Help troubleshoot setup issues

### **Contact:**
- Email: support@biz365.ai
- Phone: [Your Phone]
- Schedule Setup Call: [Calendly Link]

---

## 🎯 **QUICK START PRIORITY**

### **Day 1 - Core Features:**
1. ✅ Google OAuth (Already Done)
2. 🔴 Stripe (Payment Processing)
3. 🔴 WhatsApp (Customer Communication)

### **Day 2 - Campaigns:**
4. 🟡 Twilio (SMS)
5. 🟡 SendGrid (Email)

### **Day 3 - Advanced:**
6. 🟢 Apple Sign In
7. 🟢 POS Integration

---

## 📋 **CREDENTIAL SUBMISSION FORM**

When ready, send us:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BIZ365 API CREDENTIALS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

STRIPE:
□ Secret Key: sk_live_...
□ Webhook Secret: whsec_...
□ Publishable Key: pk_live_...

WHATSAPP:
□ Phone Number ID: ...
□ Business Account ID: ...
□ Access Token: EAA...
□ App Secret: ...
□ Verify Token: ...

TWILIO:
□ Account SID: AC...
□ Auth Token: ...
□ Phone Number: +...

SENDGRID:
□ API Key: SG....
□ Sender Email: ...

APPLE SIGN IN:
□ Services ID: com....
□ Team ID: ...
□ Key ID: ...
□ Private Key: (attach .p8 file)

POS SYSTEM:
□ System Name: ...
□ (System-specific credentials)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Send to**: dev@biz365.ai  
**Subject**: "API Credentials - [Your Company]"

---

**Thank you for choosing Biz365!** 🚀

We're excited to get your platform live. Once we receive your credentials, we'll have everything configured and tested within 2-4 hours.

Let's build something amazing together! ✨


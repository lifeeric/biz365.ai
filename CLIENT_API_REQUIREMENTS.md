# 🔑 **API CREDENTIALS REQUIRED - CLIENT CHECKLIST**

## 📋 **COMPLETE LIST OF API KEYS & CREDENTIALS NEEDED**

---

## 1️⃣ **STRIPE PAYMENT GATEWAY**

### **What We Need:**

1. **Stripe Secret Key** (Live)
   - Format: `sk_live_...`
   - Where to find: Stripe Dashboard → Developers → API keys

2. **Stripe Webhook Secret**
   - Format: `whsec_...`
   - Where to find: Stripe Dashboard → Developers → Webhooks
   - **Webhook URL to add**: `https://api.biz365.ai/webhooks/stripe`

3. **Stripe Publishable Key** (for frontend)
   - Format: `pk_live_...`
   - Where to find: Same location as Secret Key

### **Events to Subscribe (in Stripe Webhook):**
- `checkout.session.completed`
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `charge.refunded`

### **Stripe Dashboard Link:**
https://dashboard.stripe.com/apikeys

---

## 2️⃣ **WHATSAPP BUSINESS API (META)**

### **What We Need:**

1. **WhatsApp Phone Number ID**
   - Format: `123456789012345`
   - Where to find: Meta Business → WhatsApp → API Setup

2. **WhatsApp Business Account ID**
   - Format: `123456789012345`
   - Where to find: Meta Business → Settings

3. **WhatsApp Access Token** (Permanent)
   - Format: `EAAxxxxxxxxxxxxxx`
   - Where to find: Meta Business → System Users → Create permanent token
   - **Required Permissions**: `whatsapp_business_management`, `whatsapp_business_messaging`

4. **WhatsApp App Secret**
   - Format: `abc123def456...`
   - Where to find: Meta Developers → App → Settings → Basic

5. **Verify Token** (You create this)
   - Any secure random string (e.g., `biz365_wa_verify_2024`)

### **Webhook Configuration:**
- **Webhook URL**: `https://api.biz365.ai/webhooks/whatsapp`
- **Verify Token**: (same as above)
- **Events to Subscribe**: `messages`, `message_status`

### **Meta Business Link:**
https://business.facebook.com/

### **WhatsApp API Setup Guide:**
https://developers.facebook.com/docs/whatsapp/cloud-api/get-started

---

## 3️⃣ **TWILIO (SMS & WhatsApp)**

### **What We Need:**

1. **Twilio Account SID**
   - Format: `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
   - Where to find: Twilio Console → Account Info

2. **Twilio Auth Token**
   - Format: `your_auth_token`
   - Where to find: Twilio Console → Account Info (click to reveal)

3. **Twilio Phone Number**
   - Format: `+1234567890`
   - Where to find: Twilio Console → Phone Numbers → Manage → Active numbers

### **Webhook Configuration:**

**For SMS:**
- **Messaging Webhook URL**: `https://api.biz365.ai/webhooks/twilio/sms`
- **Status Callback URL**: `https://api.biz365.ai/webhooks/twilio/status`
- **HTTP Method**: POST

**For WhatsApp (if using Twilio for WhatsApp):**
- **WhatsApp Webhook URL**: `https://api.biz365.ai/webhooks/twilio/whatsapp`
- **HTTP Method**: POST

### **Twilio Console Link:**
https://console.twilio.com/

---

## 4️⃣ **SENDGRID (EMAIL SERVICE)**

### **What We Need:**

1. **SendGrid API Key**
   - Format: `SG.xxxxxxxxxxxx`
   - Where to find: SendGrid → Settings → API Keys → Create API Key
   - **Permissions**: Full Access (or at minimum: Mail Send + Email Activity)

2. **Verified Sender Email**
   - Your domain email (e.g., `noreply@yourdomain.com`)
   - Must be verified in SendGrid

### **Webhook Configuration:**
- **Event Webhook URL**: `https://api.biz365.ai/webhooks/sendgrid`
- **HTTP Method**: POST
- **Events to Subscribe**:
  - Processed
  - Delivered
  - Open
  - Click
  - Bounce
  - Dropped
  - Spam Report
  - Unsubscribe

### **SendGrid Dashboard Link:**
https://app.sendgrid.com/

---

## 5️⃣ **APPLE SIGN IN (OAUTH)**

### **What We Need:**

1. **Apple Services ID**
   - Format: `com.yourcompany.app`
   - Where to find: Apple Developer → Certificates, IDs & Profiles → Identifiers

2. **Apple Team ID**
   - Format: `ABCDEF1234`
   - Where to find: Apple Developer → Membership

3. **Apple Key ID**
   - Format: `ABCDEF1234`
   - Where to find: Apple Developer → Keys

4. **Apple Private Key** (.p8 file)
   - Download from: Apple Developer → Keys → Create Key
   - **Important**: Download immediately, cannot be retrieved later

5. **Apple Client ID**
   - Same as Services ID

### **Configuration Required:**

**In Apple Developer Console:**
- **Return URLs**: `https://api.biz365.ai/oauth/apple/callback`
- **Domains**: `biz365.ai`, `app.biz365.ai`
- **Sign In with Apple**: Enabled for Services ID

### **Apple Developer Link:**
https://developer.apple.com/account/resources/

### **How to Get Private Key:**
1. Go to Keys section
2. Create new key
3. Enable "Sign In with Apple"
4. Download .p8 file
5. Send us the file contents

---

## 6️⃣ **POS INTEGRATION**

### **What We Need (depends on POS system):**

#### **If using Square:**
1. **Square Application ID**
2. **Square Access Token**
3. **Square Location ID**
4. **Webhook URL**: `https://api.biz365.ai/webhooks/pos/square`

#### **If using Shopify:**
1. **Shopify API Key**
2. **Shopify API Secret**
3. **Shopify Access Token**
4. **Store URL**
5. **Webhook URL**: `https://api.biz365.ai/webhooks/pos/shopify`

#### **If using Custom POS:**
1. **API Endpoint URL**
2. **API Key/Token**
3. **Authentication Method** (Bearer, API Key, Basic Auth)
4. **Webhook Secret** (if supported)

#### **Required POS Data:**
- Transaction ID
- Customer Phone Number (E.164 format)
- Transaction Amount
- Currency
- Timestamp
- Line Items (optional but recommended)

---

## 7️⃣ **GOOGLE BUSINESS PROFILE** (Already Configured ✅)

Current credentials:
- ✅ Google Client ID: `374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com`
- ✅ Google Client Secret: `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`
- ✅ Redirect URI: `https://api.biz365.ai/oauth/google/callback`

**No action needed** - Already set up!

---

## 8️⃣ **GOOGLE MAPS API** (Already Configured ✅)

Current credentials:
- ✅ API Key: `AIzaSyAS8vRRBL44Mw16tTIxwXr76v5XwhifZfE`

**No action needed** - Already set up!

---

## 📝 **SMS MESSAGE TEMPLATE FOR CLIENT**

```
Hi [Client Name],

To complete the integration of payment processing, messaging, and loyalty features for your Biz365 platform, we need the following API credentials:

🔹 STRIPE (Payment Processing):
1. Live Secret Key (sk_live_...)
2. Webhook Secret (whsec_...)
3. Publishable Key (pk_live_...)
Configure webhook at: https://api.biz365.ai/webhooks/stripe

🔹 WHATSAPP BUSINESS API:
1. Phone Number ID
2. Business Account ID
3. Permanent Access Token
4. App Secret
5. Your custom Verify Token
Configure webhook at: https://api.biz365.ai/webhooks/whatsapp

🔹 TWILIO (SMS):
1. Account SID (AC...)
2. Auth Token
3. Phone Number (+...)
Configure SMS webhook at: https://api.biz365.ai/webhooks/twilio/sms

🔹 SENDGRID (Email):
1. API Key (SG....)
2. Verified sender email
Configure webhook at: https://api.biz365.ai/webhooks/sendgrid

🔹 APPLE SIGN IN:
1. Services ID (com....)
2. Team ID
3. Key ID
4. Private Key (.p8 file)
Add return URL: https://api.biz365.ai/oauth/apple/callback

🔹 POS SYSTEM:
Please provide your POS system name and credentials.

You can find detailed setup instructions here:
[Share the setup guides]

Reply with the credentials when ready, or let me know if you need help obtaining them.

Thanks!
```

---

## 📊 **PRIORITY ORDER:**

### **High Priority (Core Features):**
1. ✅ Google OAuth (Already Working)
2. 🔴 Stripe (Payment Processing)
3. 🔴 WhatsApp Business API (Customer Communication)

### **Medium Priority:**
4. 🟡 Twilio (SMS Campaigns)
5. 🟡 SendGrid (Email Tracking)

### **Lower Priority:**
6. 🟢 Apple Sign In (Alternative Login)
7. 🟢 POS Integration (Loyalty Program)

---

## ✅ **CHECKLIST FOR CLIENT**

- [ ] Stripe Account Created & Live Mode Enabled
- [ ] Stripe Webhook Configured
- [ ] WhatsApp Business API Access Approved
- [ ] WhatsApp Webhook Configured
- [ ] Twilio Account with SMS Credits
- [ ] Twilio Webhooks Configured
- [ ] SendGrid Account with Verified Sender
- [ ] SendGrid Event Webhook Configured
- [ ] Apple Developer Account (if needed)
- [ ] Apple Services ID Created
- [ ] POS System API Access Enabled

---

## 📞 **NEED HELP?**

For any API setup questions, client can:
1. Check our detailed setup guides (in backend folder)
2. Contact support for step-by-step assistance
3. Schedule a call for guided setup

**All webhook URLs are ready and waiting for configuration!** 🚀

**Date:** October 10, 2025  
**To:** Client  
**From:** Biz365 Development Team  
**Subject:** Required API Keys and Credentials for Service Integration

---

## 📋 **OVERVIEW**

We need the following API credentials to complete the integration of payment processing, messaging, and authentication services in your Biz365 platform.

---

## 💳 **1. STRIPE PAYMENT GATEWAY**

### **What We Need:**

1. **Stripe Secret Key** (Live Mode)
   - Format: `sk_live_...`
   - Where to find: Stripe Dashboard → Developers → API Keys
   - Required for: Processing payments, subscriptions, refunds

2. **Stripe Webhook Secret**
   - Format: `whsec_...`
   - Where to find: Stripe Dashboard → Developers → Webhooks
   - Required for: Real-time payment notifications

### **Webhook URL to Add in Stripe:**
```
https://api.biz365.ai/webhooks/stripe
```

### **Events to Subscribe:**
- `checkout.session.completed`
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `charge.refunded`

### **How to Get:**
1. Log in to https://dashboard.stripe.com
2. Go to Developers → API Keys
3. Copy "Secret key" (live mode)
4. Go to Developers → Webhooks → Add endpoint
5. Add webhook URL and select events
6. Copy "Signing secret"

---

## 📱 **2. WHATSAPP BUSINESS API (META)**

### **What We Need:**

1. **WhatsApp Phone Number ID**
   - Format: 15-digit number
   - Where to find: Meta Business Manager → WhatsApp → API Setup
   - Required for: Sending messages

2. **WhatsApp Access Token**
   - Format: Long alphanumeric string
   - Where to find: Meta Business Manager → WhatsApp → API Setup
   - Required for: API authentication

3. **WhatsApp App Secret**
   - Format: 32-character hex string
   - Where to find: Meta App Dashboard → Settings → Basic
   - Required for: Webhook verification

4. **WhatsApp Business Account ID**
   - Format: 15-digit number
   - Where to find: Meta Business Manager → Settings → Business Info
   - Required for: Account management

### **Webhook URL to Add in Meta:**
```
https://api.biz365.ai/webhooks/whatsapp
```

### **Verify Token to Use:**
```
biz365_whatsapp_verify_token_2024
```

### **How to Get:**
1. Log in to https://business.facebook.com
2. Go to WhatsApp → API Setup
3. Copy Phone Number ID and Access Token
4. Go to App Settings → Basic
5. Copy App Secret
6. Configure webhook with our URL and verify token

---

## 📲 **3. TWILIO (SMS & WHATSAPP)**

### **What We Need:**

1. **Twilio Account SID**
   - Format: `AC...` (34 characters)
   - Where to find: Twilio Console → Account Info
   - Required for: Account identification

2. **Twilio Auth Token**
   - Format: 32-character alphanumeric
   - Where to find: Twilio Console → Account Info
   - Required for: API authentication

3. **Twilio Phone Number**
   - Format: `+1234567890`
   - Where to find: Twilio Console → Phone Numbers
   - Required for: Sending SMS

4. **Twilio WhatsApp Number** (Optional)
   - Format: `whatsapp:+14155238886`
   - Where to find: Twilio Console → Messaging → WhatsApp Senders
   - Required for: Sending WhatsApp via Twilio

### **Webhook URLs to Add in Twilio:**

**For SMS:**
```
https://api.biz365.ai/webhooks/twilio/sms
```

**For Status Callbacks:**
```
https://api.biz365.ai/webhooks/twilio/status
```

**For WhatsApp:**
```
https://api.biz365.ai/webhooks/twilio/whatsapp
```

### **How to Get:**
1. Log in to https://console.twilio.com
2. Copy Account SID and Auth Token from dashboard
3. Go to Phone Numbers → Manage → Active Numbers
4. Select your number and configure webhooks
5. Add webhook URLs for messaging and status callbacks

---

## 🍎 **4. APPLE SIGN IN (OAUTH)**

### **What We Need:**

1. **Apple Services ID**
   - Format: `com.biz365.app`
   - Where to find: Apple Developer → Certificates, IDs & Profiles → Services IDs
   - Required for: OAuth identification

2. **Apple Team ID**
   - Format: 10-character alphanumeric (e.g., `S6P4LLGR6R`)
   - Where to find: Apple Developer → Membership
   - Required for: Team identification

3. **Apple Key ID**
   - Format: 10-character alphanumeric (e.g., `9UX9US6T2J`)
   - Where to find: Apple Developer → Keys
   - Required for: Authentication

4. **Apple Private Key**
   - Format: `.p8` file or PEM format
   - Where to find: Apple Developer → Keys → Download
   - Required for: Signing tokens

### **Redirect URL to Add in Apple:**
```
https://api.biz365.ai/oauth/apple/callback
```

### **Return URLs to Add:**
```
https://app.biz365.ai
https://app.biz365.ai/dashboard
```

### **How to Get:**
1. Log in to https://developer.apple.com
2. Go to Certificates, IDs & Profiles
3. Create/Edit Services ID
4. Enable "Sign in with Apple"
5. Configure domains and redirect URLs
6. Create a Key for Sign in with Apple
7. Download the private key (.p8 file)
8. Copy Team ID from Membership page

---

## 🏪 **5. POS SYSTEM INTEGRATION**

### **What We Need:**

**Please provide details about your POS system:**

1. **POS System Name**
   - Examples: Square, Clover, Toast, Shopify POS, Custom
   - Required for: Integration type determination

2. **POS API Credentials**
   - Varies by system:
     - **Square**: Access Token, Location ID
     - **Clover**: API Token, Merchant ID
     - **Toast**: Client ID, Client Secret
     - **Shopify**: API Key, Password, Store URL
   - Required for: Fetching sales data

3. **POS Webhook URL** (we'll provide this)
   ```
   https://api.biz365.ai/webhooks/pos/[your-pos-system]
   ```

4. **POS System Details:**
   - Does your POS support webhooks? (Yes/No)
   - Does your POS have an API? (Yes/No)
   - How do you currently export sales data?

### **For Square POS:**
- Access Token (starts with `sq0atp-`)
- Location ID
- Webhook Signature Key

### **For Clover POS:**
- API Token
- Merchant ID
- App ID and App Secret (if custom app)

### **For Shopify POS:**
- API Key
- API Secret Key
- Access Token
- Store URL (yourstore.myshopify.com)

### **For Toast POS:**
- Client ID
- Client Secret
- Restaurant GUID

### **How to Get:**
Depends on your POS system. Generally:
1. Log in to your POS provider's dashboard
2. Go to Developers/Integrations/API section
3. Create a new application/integration
4. Generate API credentials
5. Configure webhook endpoints (if supported)

---

## 📧 **6. SENDGRID (EMAIL SERVICE)**

### **What We Need:**

1. **SendGrid API Key**
   - Format: `SG....` (69+ characters)
   - Where to find: SendGrid → Settings → API Keys
   - Required for: Sending emails

2. **SendGrid Verified Sender Email**
   - Format: `noreply@yourdomain.com`
   - Where to find: SendGrid → Settings → Sender Authentication
   - Required for: Email from address

### **Webhook URL to Add in SendGrid:**
```
https://api.biz365.ai/webhooks/sendgrid
```

### **Events to Subscribe:**
- Processed
- Delivered
- Open
- Click
- Bounce
- Dropped
- Spam Report
- Unsubscribe

### **How to Get:**
1. Log in to https://app.sendgrid.com
2. Go to Settings → API Keys
3. Create API Key with "Full Access"
4. Go to Settings → Mail Settings → Event Webhook
5. Add webhook URL and select events

---

## 📝 **SUMMARY - QUICK CHECKLIST**

Please provide the following:

### **✅ Stripe:**
- [ ] Secret Key (sk_live_...)
- [ ] Webhook Secret (whsec_...)

### **✅ WhatsApp Business API:**
- [ ] Phone Number ID
- [ ] Access Token
- [ ] App Secret
- [ ] Business Account ID

### **✅ Twilio:**
- [ ] Account SID (AC...)
- [ ] Auth Token
- [ ] Phone Number (+...)
- [ ] WhatsApp Number (optional)

### **✅ Apple Sign In:**
- [ ] Services ID (com....)
- [ ] Team ID
- [ ] Key ID
- [ ] Private Key (.p8 file)

### **✅ POS System:**
- [ ] POS System Name
- [ ] API Credentials (varies by system)
- [ ] Webhook support info

### **✅ SendGrid:**
- [ ] API Key (SG....)
- [ ] Verified Sender Email

---

## 🔐 **SECURITY NOTES**

1. **Never share credentials via unsecured channels**
2. **Use a password manager or secure file sharing**
3. **Keep credentials confidential**
4. **Don't commit credentials to version control**
5. **Rotate keys periodically**

---

## 📞 **NEED HELP?**

If you need assistance obtaining any of these credentials:

1. **Email**: dev@biz365.ai
2. **Phone**: [Your Phone Number]
3. **Support**: We can guide you through the setup process

We can also schedule a screen-sharing session to help you retrieve these credentials.

---

## 🚀 **WHAT HAPPENS NEXT?**

Once you provide these credentials:

1. ✅ We'll securely add them to your Biz365 environment
2. ✅ We'll configure all webhooks
3. ✅ We'll test each integration
4. ✅ We'll notify you when everything is live
5. ✅ You'll have full access to:
   - Payment processing (Stripe)
   - WhatsApp & SMS messaging (WhatsApp/Twilio)
   - Apple Sign In authentication
   - POS-driven loyalty system
   - Email campaign tracking (SendGrid)

**Estimated setup time: 2-4 hours after receiving credentials**

---

## 📤 **HOW TO SEND CREDENTIALS:**

**Secure Methods:**

1. **Encrypted Email**: Use ProtonMail or similar
2. **Secure File Sharing**: Use Tresorit, SpiderOak, or similar
3. **Password Manager**: Share via 1Password, LastPass, or Bitwarden
4. **Secure Portal**: We can provide a secure upload link

**DO NOT send via:**
- ❌ Regular email (unencrypted)
- ❌ SMS/WhatsApp (unencrypted)
- ❌ Slack/Teams (unencrypted)

---

## 📋 **TEMPLATE FOR YOUR RESPONSE**

```
STRIPE:
Secret Key: sk_live_xxxxx
Webhook Secret: whsec_xxxxx

WHATSAPP:
Phone Number ID: xxxxx
Access Token: xxxxx
App Secret: xxxxx
Business Account ID: xxxxx

TWILIO:
Account SID: ACxxxxx
Auth Token: xxxxx
Phone Number: +1xxxxx
WhatsApp Number: whatsapp:+1xxxxx

APPLE:
Services ID: com.xxxxx
Team ID: xxxxx
Key ID: xxxxx
Private Key: [Attach .p8 file]

POS:
System Name: xxxxx
API Credentials: xxxxx

SENDGRID:
API Key: SG.xxxxx
Sender Email: noreply@xxxxx
```

---

**Thank you for your cooperation!**  
**Biz365 Development Team** 🚀

# 🔗 **ALL WEBHOOK & REDIRECT URLs - MASTER LIST**

## 📋 **COPY-PASTE READY URLs**

This is your **master reference** for all third-party service configurations.

---

## 🍎 **APPLE SIGN IN**

### **Apple Developer Portal:**
URL: https://developer.apple.com/account/

### **Service ID:** `ai.biz365.app`

### **Add to "Return URLs":**
```
https://api.biz365.ai/oauth/apple/callback
```

### **Add to "Domains and Subdomains":**
```
biz365.ai
api.biz365.ai
app.biz365.ai
```

**Credentials:**
- Team ID: `S6P4LLGR6R`
- Key ID: `9UX9US6T2J`

**Documentation:** `backend/APPLE_OAUTH_SETUP.md`

---

## 🔵 **GOOGLE OAUTH**

### **Google Cloud Console:**
URL: https://console.cloud.google.com/

### **Client ID:** `374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com`

### **Authorized Redirect URIs:**
```
https://api.biz365.ai/oauth/google/callback
https://api.biz365.ai/api/google-business/oauth/callback
```

### **Authorized JavaScript Origins:**
```
https://biz365.ai
https://app.biz365.ai
https://admin.biz365.ai
https://api.biz365.ai
```

**Documentation:** `backend/GOOGLE_OAUTH_SETUP.md`

---

## 💳 **STRIPE PAYMENT**

### **Stripe Dashboard:**
URL: https://dashboard.stripe.com/webhooks

### **Webhook Endpoint:**
```
https://api.biz365.ai/webhooks/stripe
```

### **Redirect URLs (for Checkout):**
```
Success: https://app.biz365.ai/billing/success?session_id={CHECKOUT_SESSION_ID}
Cancel: https://app.biz365.ai/billing/cancel
Return: https://app.biz365.ai/billing
```

### **Webhook Events to Subscribe:**
```
checkout.session.completed
payment_intent.succeeded
payment_intent.payment_failed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
invoice.paid
invoice.payment_failed
charge.succeeded
charge.failed
charge.refunded
```

**Documentation:** `backend/STRIPE_PAYMENT_SETUP.md`

---

## 💬 **WHATSAPP BUSINESS API (Meta)**

### **Meta for Developers:**
URL: https://developers.facebook.com/apps

### **Webhook URL:**
```
https://api.biz365.ai/webhooks/whatsapp
```

### **Verify Token:**
```
biz365_whatsapp_verify_token_2024
```

### **Webhook Fields to Subscribe:**
```
messages
message_status
message_template_status_update
messaging_handovers
```

**Documentation:** `backend/WHATSAPP_BUSINESS_API_SETUP.md`

---

## 📱 **TWILIO (SMS/WhatsApp)**

### **Twilio Console:**
URL: https://console.twilio.com/

### **SMS Webhooks:**
```
Incoming Messages: https://api.biz365.ai/webhooks/twilio/sms
Status Callback: https://api.biz365.ai/webhooks/twilio/status
```

### **WhatsApp Webhooks (if using Twilio WhatsApp):**
```
Incoming Messages: https://api.biz365.ai/webhooks/twilio/whatsapp
Status Callback: https://api.biz365.ai/webhooks/twilio/status
```

**Credentials Needed:**
- Account SID
- Auth Token
- Phone Number

**Documentation:** `backend/TWILIO_SETUP.md`

---

## 📧 **SENDGRID (Email)**

### **SendGrid Dashboard:**
URL: https://app.sendgrid.com/settings/mail_settings

### **Event Webhook URL:**
```
https://api.biz365.ai/webhooks/sendgrid
```

### **Sender Email:**
```
noreply@biz365.ai
```

### **Domain to Authenticate:**
```
biz365.ai
```

### **Events to Subscribe:**
```
processed, delivered, opened, clicked, bounced, dropped, spam_report, unsubscribe
```

**Credentials Needed:**
- SendGrid API Key (starts with `SG.`)

**Documentation:** `backend/SENDGRID_SETUP.md`

---

## 🏢 **GOOGLE MY BUSINESS**

### **Already Configured!** ✅

### **OAuth Redirect:**
```
https://api.biz365.ai/api/google-business/oauth/callback
```

### **Pub/Sub Webhook:**
```
https://api.biz365.ai/webhooks/google/gbp
```

---

## 🌐 **ALL BIZ365 DOMAINS**

### **Main Domains:**
```
biz365.ai - Landing page
app.biz365.ai - Main dashboard
api.biz365.ai - Backend API
admin.biz365.ai - Admin panel
get.biz365.ai - NFC redirect service
```

### **Use in Configurations:**
- **Authorized Domains:** All 5 domains
- **Redirect URIs:** Primarily `api.biz365.ai` for OAuth
- **Success Redirects:** Primarily `app.biz365.ai` for user flow
- **Webhooks:** Always `api.biz365.ai/webhooks/*`

---

## 📋 **MASTER CHECKLIST**

### **🍎 Apple Developer:**
- [ ] Add redirect: `https://api.biz365.ai/oauth/apple/callback`
- [ ] Add domains: `biz365.ai`, `api.biz365.ai`, `app.biz365.ai`
- [ ] Copy Team ID, Key ID to `.env`

### **🔵 Google Cloud Console:**
- [x] Redirect URIs configured ✅
- [x] JavaScript origins configured ✅
- [x] APIs enabled ✅

### **💳 Stripe Dashboard:**
- [ ] Add webhook: `https://api.biz365.ai/webhooks/stripe`
- [ ] Subscribe to events (checkout, payment, subscription)
- [ ] Copy webhook secret to `.env`
- [ ] Copy API keys to `.env`

### **💬 WhatsApp (Meta):**
- [ ] Add webhook: `https://api.biz365.ai/webhooks/whatsapp`
- [ ] Set verify token: `biz365_whatsapp_verify_token_2024`
- [ ] Subscribe to: messages, message_status
- [ ] Copy Phone Number ID to `.env`
- [ ] Copy Access Token to `.env`

### **📱 Twilio:**
- [ ] Configure SMS webhook: `https://api.biz365.ai/webhooks/twilio/sms`
- [ ] Configure status callback: `https://api.biz365.ai/webhooks/twilio/status`
- [ ] Copy Account SID to `.env`
- [ ] Copy Auth Token to `.env`
- [ ] Copy Phone Number to `.env`

### **📧 SendGrid:**
- [ ] Add webhook: `https://api.biz365.ai/webhooks/sendgrid`
- [ ] Subscribe to events (delivered, opened, clicked)
- [ ] Verify sender: `noreply@biz365.ai`
- [ ] Copy API Key to `.env`
- [ ] Optional: Authenticate domain `biz365.ai`

---

## 🎯 **QUICK REFERENCE TABLE**

| Service | Configuration URL | Webhook/Redirect URL |
|---------|------------------|---------------------|
| **Apple** | https://developer.apple.com/account/ | `https://api.biz365.ai/oauth/apple/callback` |
| **Google** | https://console.cloud.google.com/ | `https://api.biz365.ai/oauth/google/callback` |
| **Stripe** | https://dashboard.stripe.com/webhooks | `https://api.biz365.ai/webhooks/stripe` |
| **WhatsApp** | https://developers.facebook.com/ | `https://api.biz365.ai/webhooks/whatsapp` |
| **Twilio** | https://console.twilio.com/ | `https://api.biz365.ai/webhooks/twilio/sms` |
| **SendGrid** | https://app.sendgrid.com/ | `https://api.biz365.ai/webhooks/sendgrid` |

---

## 📝 **ENVIRONMENT VARIABLES TEMPLATE**

Create a file with all your credentials:

```env
# =================================
# APPLE SIGN IN
# =================================
APPLE_CLIENT_ID=ai.biz365.app
APPLE_TEAM_ID=S6P4LLGR6R
APPLE_KEY_ID=9UX9US6T2J
APPLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
APPLE_ALLOWED_REDIRECTS=https://api.biz365.ai/oauth/apple/callback

# =================================
# GOOGLE OAUTH (Already configured!)
# =================================
GOOGLE_CLIENT_ID=374961888502-2i7mf6d5mccqihm6aismh1t3mn7b0uno.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
GOOGLE_ALLOWED_REDIRECTS=https://api.biz365.ai/oauth/google/callback

# =================================
# STRIPE PAYMENT
# =================================
STRIPE_PUBLISHABLE_KEY=pk_live_YOUR_KEY
STRIPE_SECRET_KEY=sk_live_YOUR_KEY
STRIPE_WEBHOOK_SECRET=whsec_YOUR_SECRET
STRIPE_SUCCESS_URL=https://app.biz365.ai/billing/success
STRIPE_CANCEL_URL=https://app.biz365.ai/billing/cancel

# =================================
# WHATSAPP BUSINESS API
# =================================
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id
WHATSAPP_ACCESS_TOKEN=your_permanent_token
WHATSAPP_VERIFY_TOKEN=biz365_whatsapp_verify_token_2024
WHATSAPP_WEBHOOK_URL=https://api.biz365.ai/webhooks/whatsapp

# =================================
# TWILIO SMS/WHATSAPP
# =================================
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+14155552671
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155552671
TWILIO_WEBHOOK_URL=https://api.biz365.ai/webhooks/twilio

# =================================
# SENDGRID EMAIL
# =================================
SENDGRID_API_KEY=SG.your_api_key
SENDGRID_FROM_EMAIL=noreply@biz365.ai
SENDGRID_FROM_NAME=Biz365
SENDGRID_WEBHOOK_URL=https://api.biz365.ai/webhooks/sendgrid
```

---

## 🎉 **ALL SERVICES SUMMARY**

### **URLs to Add:**

| Service | Where to Add | URL to Copy |
|---------|--------------|-------------|
| **Apple** | Developer Portal → Return URLs | `https://api.biz365.ai/oauth/apple/callback` |
| **Stripe** | Dashboard → Webhooks | `https://api.biz365.ai/webhooks/stripe` |
| **WhatsApp** | Meta → Webhooks | `https://api.biz365.ai/webhooks/whatsapp` |
| **Twilio** | Console → Phone Config | `https://api.biz365.ai/webhooks/twilio/sms` |
| **SendGrid** | Settings → Event Webhook | `https://api.biz365.ai/webhooks/sendgrid` |

---

## 📚 **DETAILED GUIDES**

- **Apple OAuth:** `backend/APPLE_OAUTH_SETUP.md`
- **Stripe Payment:** `backend/STRIPE_PAYMENT_SETUP.md`
- **WhatsApp API:** `backend/WHATSAPP_BUSINESS_API_SETUP.md`
- **Twilio SMS:** `backend/TWILIO_SETUP.md`
- **SendGrid Email:** `backend/SENDGRID_SETUP.md`
- **Google OAuth:** `backend/GOOGLE_OAUTH_SETUP.md` (already exists!)

---

## ✅ **YOU'RE ALL SET!**

**Copy the URLs from this document and add them to each service's dashboard.**

**All your integrations will be properly configured and ready to receive webhooks!** 🚀✨

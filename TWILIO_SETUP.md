# 📱 **TWILIO SMS/WHATSAPP - COMPLETE SETUP GUIDE**

## 📋 **QUICK ANSWER**

**Add this Webhook URL to your Twilio Console:**

```
https://api.biz365.ai/webhooks/twilio
```

---

## 🔧 **TWILIO CONSOLE CONFIGURATION**

### **Step 1: Go to Twilio Console**

URL: https://console.twilio.com/

### **Step 2: Get Your Account Credentials**

1. Go to **Console** (main dashboard)
2. **Copy these values:**
   ```
   Account SID: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   Auth Token: your_auth_token
   ```

### **Step 3: Get/Buy a Phone Number**

1. Go to **Phone Numbers** → **Manage** → **Active numbers**
2. Click your phone number or **"Buy a number"**
3. **Copy Phone Number:** `+1 415-555-2671`

### **Step 4: Configure Webhook for SMS**

1. Click on your phone number
2. Scroll to **"Messaging"** section
3. Under **"A MESSAGE COMES IN":**
   - Select: **Webhook**
   - Enter URL:
     ```
     https://api.biz365.ai/webhooks/twilio/sms
     ```
   - HTTP Method: **POST**

4. Under **"MESSAGE STATUS:**
   - Enter URL:
     ```
     https://api.biz365.ai/webhooks/twilio/status
     ```
   - HTTP Method: **POST**

5. Click **"Save configuration"**

### **Step 5: Configure Webhook for WhatsApp (if using Twilio WhatsApp)**

1. Go to **Messaging** → **Try it out** → **Send a WhatsApp message**
2. Set up WhatsApp sender
3. Configure webhook:
   ```
   https://api.biz365.ai/webhooks/twilio/whatsapp
   ```

---

## 🔐 **ENVIRONMENT VARIABLES**

Add to your `backend/production.env`:

```env
# Twilio Configuration
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+14155552671

# Twilio WhatsApp (if using)
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155552671

# Twilio Webhooks
TWILIO_WEBHOOK_URL=https://api.biz365.ai/webhooks/twilio
TWILIO_SMS_WEBHOOK=https://api.biz365.ai/webhooks/twilio/sms
TWILIO_WHATSAPP_WEBHOOK=https://api.biz365.ai/webhooks/twilio/whatsapp
TWILIO_STATUS_WEBHOOK=https://api.biz365.ai/webhooks/twilio/status

# Webhook Security
TWILIO_WEBHOOK_VALIDATE=true
```

---

## 📡 **WEBHOOK ENDPOINTS**

### **For Twilio Console:**

| Purpose | Webhook URL |
|---------|-------------|
| **SMS Incoming** | `https://api.biz365.ai/webhooks/twilio/sms` |
| **SMS Status Callback** | `https://api.biz365.ai/webhooks/twilio/status` |
| **WhatsApp Incoming** | `https://api.biz365.ai/webhooks/twilio/whatsapp` |
| **WhatsApp Status** | `https://api.biz365.ai/webhooks/twilio/status` |
| **Voice** | `https://api.biz365.ai/webhooks/twilio/voice` (if needed) |

---

## 🔄 **SMS FLOW WITH TWILIO**

### **Sending SMS:**
```
1. Backend sends SMS via Twilio API:
   const twilio = require('twilio');
   const client = twilio(ACCOUNT_SID, AUTH_TOKEN);
   
   await client.messages.create({
     body: 'Hello from Biz365!',
     from: '+14155552671',
     to: '+14155559999',
     statusCallback: 'https://api.biz365.ai/webhooks/twilio/status'
   });
   ↓
2. Twilio sends SMS to customer
   ↓
3. Twilio sends status updates to webhook:
   - sent
   - delivered
   - failed
   ↓
4. Backend updates message status in database
```

### **Receiving SMS:**
```
1. Customer sends SMS to your Twilio number
   ↓
2. Twilio sends to webhook:
   POST https://api.biz365.ai/webhooks/twilio/sms
   {
     "MessageSid": "SMxxxxxxx",
     "From": "+14155559999",
     "To": "+14155552671",
     "Body": "Hello",
     "NumMedia": "0"
   }
   ↓
3. Backend processes incoming message
   ↓
4. Saves to chat_messages table
   ↓
5. Sends to frontend via WebSocket
```

---

## 💬 **WHATSAPP WITH TWILIO**

### **Enable Twilio WhatsApp:**

1. Go to **Messaging** → **Try WhatsApp**
2. Follow setup wizard
3. Connect your Facebook Business Manager
4. Configure webhook:
   ```
   https://api.biz365.ai/webhooks/twilio/whatsapp
   ```

### **Send WhatsApp via Twilio:**

```javascript
const client = require('twilio')(ACCOUNT_SID, AUTH_TOKEN);

await client.messages.create({
  body: '🎉 Hello from Biz365!',
  from: 'whatsapp:+14155552671',
  to: 'whatsapp:+14155559999'
});
```

---

## 🔒 **WEBHOOK SECURITY**

### **Verify Twilio Webhook Signatures:**

```typescript
import twilio from 'twilio';

app.post('/webhooks/twilio/sms', (req, res) => {
  const twilioSignature = req.headers['x-twilio-signature'];
  
  // Validate request came from Twilio
  const isValid = twilio.validateRequest(
    process.env.TWILIO_AUTH_TOKEN,
    twilioSignature,
    'https://api.biz365.ai/webhooks/twilio/sms',
    req.body
  );
  
  if (!isValid) {
    return res.status(403).send('Forbidden');
  }
  
  // Process SMS
  const { MessageSid, From, To, Body } = req.body;
  
  res.status(200).send('OK');
});
```

---

## 📋 **TWILIO CONSOLE CHECKLIST**

### **Go to: https://console.twilio.com/**

Then verify:

- [ ] **Account SID copied**
- [ ] **Auth Token copied**
- [ ] **Phone number purchased** (SMS-enabled)
- [ ] **SMS webhook configured:** `https://api.biz365.ai/webhooks/twilio/sms`
- [ ] **Status callback configured:** `https://api.biz365.ai/webhooks/twilio/status`
- [ ] **WhatsApp sender approved** (if using WhatsApp)
- [ ] **WhatsApp webhook configured:** `https://api.biz365.ai/webhooks/twilio/whatsapp`
- [ ] **Credentials added** to `.env` file

---

## 💰 **PRICING CONSIDERATIONS**

### **Twilio SMS Pricing:**
- **US/Canada:** $0.0075 per message
- **India:** $0.0085 per message
- **Other countries:** Varies

### **Twilio WhatsApp Pricing:**
- **Business-Initiated:** $0.005 - $0.02 per message
- **User-Initiated (24hr window):** Free

### **Phone Number:**
- **Monthly:** ~$1.00 per number

---

## 🧪 **TESTING**

### **Test SMS Sending:**

```bash
# Using Twilio CLI
twilio api:core:messages:create \
  --from "+14155552671" \
  --to "+14155559999" \
  --body "Test SMS from Biz365"

# Using curl
curl -X POST "https://api.twilio.com/2010-04-01/Accounts/YOUR_ACCOUNT_SID/Messages.json" \
  --data-urlencode "From=+14155552671" \
  --data-urlencode "To=+14155559999" \
  --data-urlencode "Body=Test SMS from Biz365" \
  -u YOUR_ACCOUNT_SID:YOUR_AUTH_TOKEN
```

### **Test Webhook:**

```bash
# Trigger a test SMS to your Twilio number
# Check webhook logs at:
https://console.twilio.com/us1/monitor/logs/debugger

# Verify your backend received the webhook
```

---

## 📞 **TWILIO FEATURES**

### **Available Features:**
- ✅ **SMS** - Send/receive text messages
- ✅ **WhatsApp** - WhatsApp messaging via Twilio
- ✅ **Voice** - Phone calls (if needed)
- ✅ **Lookup** - Phone number validation
- ✅ **Verify** - OTP verification service

### **Useful Services:**

**Twilio Verify (for OTP):**
```javascript
const verify = client.verify.v2.services('YOUR_VERIFY_SERVICE_SID');

// Send OTP
await verify.verifications.create({
  to: '+14155559999',
  channel: 'sms'
});

// Verify OTP
await verify.verificationChecks.create({
  to: '+14155559999',
  code: '123456'
});
```

---

## ✅ **SUMMARY**

### **Add to Twilio Console:**

1. ✅ **SMS Incoming Webhook:**
   ```
   https://api.biz365.ai/webhooks/twilio/sms
   ```

2. ✅ **SMS Status Callback:**
   ```
   https://api.biz365.ai/webhooks/twilio/status
   ```

3. ✅ **WhatsApp Webhook (if using):**
   ```
   https://api.biz365.ai/webhooks/twilio/whatsapp
   ```

4. ✅ **Copy to `.env`:**
   - Account SID
   - Auth Token
   - Phone Number

---

**Your Twilio SMS/WhatsApp integration will be ready!** 📱✨

# 💬 **WHATSAPP BUSINESS API - COMPLETE SETUP GUIDE**

## 📋 **QUICK ANSWER**

**Add this Webhook URL to Meta/WhatsApp Business:**

```
https://api.biz365.ai/webhooks/whatsapp
```

**Verify Token (for webhook verification):**
```
biz365_whatsapp_verify_token_2024
```

---

## 🔧 **META BUSINESS SETUP**

### **Step 1: Go to Meta for Developers**

URL: https://developers.facebook.com/

### **Step 2: Create/Select Your App**

1. Click **"My Apps"**
2. Select your app or click **"Create App"**
3. Choose **"Business"** as app type
4. Name: **"Biz365 WhatsApp Integration"**

### **Step 3: Add WhatsApp Product**

1. In app dashboard, click **"Add Product"**
2. Find **"WhatsApp"** and click **"Set up"**
3. Select your **Business Portfolio**
4. Click **"Continue"**

### **Step 4: Configure Webhook**

1. Go to **WhatsApp** → **Configuration**
2. Click **"Configure webhooks"**
3. Enter **Callback URL:**
   ```
   https://api.biz365.ai/webhooks/whatsapp
   ```
4. Enter **Verify Token:**
   ```
   biz365_whatsapp_verify_token_2024
   ```
5. Click **"Verify and save"**

### **Step 5: Subscribe to Webhook Fields**

Select these webhook fields:
```
✅ messages - Incoming messages
✅ message_status - Message delivery status  
✅ message_template_status_update - Template status changes
✅ messaging_handovers - Handover events
```

### **Step 6: Get Your Credentials**

1. Go to **WhatsApp** → **API Setup**
2. **Copy these values:**
   - **Phone Number ID**
   - **WhatsApp Business Account ID**
   - **Access Token** (24-hour temporary token)

3. Generate **Permanent Access Token:**
   - Go to **System Users** in Business Settings
   - Create system user
   - Assign WhatsApp permissions
   - Generate permanent token

---

## 🔐 **ENVIRONMENT VARIABLES**

Add to your `backend/production.env`:

```env
# WhatsApp Business API Configuration
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id
WHATSAPP_ACCESS_TOKEN=your_permanent_access_token
WHATSAPP_VERIFY_TOKEN=biz365_whatsapp_verify_token_2024

# WhatsApp Webhook
WHATSAPP_WEBHOOK_URL=https://api.biz365.ai/webhooks/whatsapp

# WhatsApp API Version
WHATSAPP_API_VERSION=v18.0
```

---

## 📡 **WEBHOOK EVENTS**

### **Message Events:**
- `messages` - New incoming message
- `message_status` - Message delivery status (sent, delivered, read, failed)

### **Template Events:**
- `message_template_status_update` - Template approved/rejected

### **Other Events:**
- `messaging_handovers` - Conversation handover
- `messaging_optins` - User opt-in
- `messaging_optouts` - User opt-out

---

## 🔄 **WHATSAPP MESSAGE FLOW**

### **Sending Messages:**
```
1. Backend sends message to WhatsApp API:
   POST https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages
   Headers:
   - Authorization: Bearer {ACCESS_TOKEN}
   Body:
   {
     "messaging_product": "whatsapp",
     "to": "+14155552671",
     "type": "text",
     "text": { "body": "Hello from Biz365!" }
   }
   ↓
2. WhatsApp delivers message to customer
   ↓
3. WhatsApp sends status updates to webhook:
   https://api.biz365.ai/webhooks/whatsapp
   ↓
4. Backend updates message status in database
```

### **Receiving Messages:**
```
1. Customer sends WhatsApp message
   ↓
2. WhatsApp sends to webhook:
   POST https://api.biz365.ai/webhooks/whatsapp
   {
     "object": "whatsapp_business_account",
     "entry": [{
       "changes": [{
         "value": {
           "messages": [{
             "from": "+14155552671",
             "text": { "body": "Hello" },
             "timestamp": "1234567890"
           }]
         }
       }]
     }]
   }
   ↓
3. Backend processes message
   ↓
4. Saves to database
   ↓
5. Sends to frontend via WebSocket
```

---

## 🎨 **TEMPLATE MESSAGES**

### **Create Message Templates:**

1. Go to **WhatsApp** → **Message Templates**
2. Click **"Create Template"**
3. Template example:

```
Name: order_confirmation
Category: UTILITY
Language: English

Body:
Hello {{1}}, your order #{{2}} has been confirmed!
Total: ${{3}}
Estimated delivery: {{4}}

Thank you for choosing Biz365! 🎉

Variables: customer_name, order_id, amount, delivery_date
```

4. Submit for approval
5. Once approved, use template ID in API calls

---

## 🔒 **WEBHOOK SECURITY**

### **Verify Webhook Signatures:**

```typescript
import crypto from 'crypto';

app.post('/webhooks/whatsapp', async (req, res) => {
  // Verify webhook token (initial verification)
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token']) {
    if (req.query['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.send(req.query['hub.challenge']);
    } else {
      return res.sendStatus(403);
    }
  }
  
  // Verify webhook signature (for actual webhooks)
  const signature = req.headers['x-hub-signature-256'];
  
  if (signature) {
    const expectedSignature = crypto
      .createHmac('sha256', process.env.WHATSAPP_APP_SECRET)
      .update(JSON.stringify(req.body))
      .digest('hex');
    
    if (`sha256=${expectedSignature}` !== signature) {
      return res.sendStatus(403);
    }
  }
  
  // Process webhook event
  const event = req.body;
  
  res.sendStatus(200);
});
```

---

## 📋 **META DASHBOARD CHECKLIST**

### **Go to: https://developers.facebook.com/apps**

Then verify:

- [ ] **App created:** Biz365 WhatsApp Integration
- [ ] **WhatsApp product added**
- [ ] **Webhook URL configured:** `https://api.biz365.ai/webhooks/whatsapp`
- [ ] **Verify token set:** `biz365_whatsapp_verify_token_2024`
- [ ] **Webhook fields subscribed:** messages, message_status
- [ ] **Phone number verified** and added
- [ ] **Business verification completed**
- [ ] **Permanent access token generated**
- [ ] **Access token copied** to environment variables

---

## 📱 **PHONE NUMBER CONFIGURATION**

### **Add/Verify Phone Number:**

1. Go to **WhatsApp** → **API Setup**
2. Click **"Add phone number"**
3. Verify your phone number via SMS/call
4. **Copy Phone Number ID** (this is what you use in API calls)

Example:
```
Phone Number: +1 415-555-2671
Phone Number ID: 123456789012345
```

---

## 🧪 **TESTING**

### **Test Webhook Connection:**

```bash
# Send test message
curl -X POST "https://graph.facebook.com/v18.0/YOUR_PHONE_NUMBER_ID/messages" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "messaging_product": "whatsapp",
    "to": "YOUR_TEST_NUMBER",
    "type": "text",
    "text": { "body": "Test message from Biz365!" }
  }'
```

### **Monitor Webhook Activity:**

1. Go to **WhatsApp** → **Webhooks**
2. Click **"Test"** button
3. Send test event
4. Check webhook logs
5. Verify backend received event

---

## 🌐 **WHATSAPP API ENDPOINTS**

### **Send Message:**
```
POST https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages
```

### **Send Template:**
```
POST https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages
Body: {
  "messaging_product": "whatsapp",
  "to": "+14155552671",
  "type": "template",
  "template": {
    "name": "order_confirmation",
    "language": { "code": "en" },
    "components": [...]
  }
}
```

### **Upload Media:**
```
POST https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/media
```

### **Get Media:**
```
GET https://graph.facebook.com/v18.0/{MEDIA_ID}
```

---

## ✅ **SUMMARY**

### **Add to Meta/WhatsApp Dashboard:**

1. ✅ **Webhook URL:**
   ```
   https://api.biz365.ai/webhooks/whatsapp
   ```

2. ✅ **Verify Token:**
   ```
   biz365_whatsapp_verify_token_2024
   ```

3. ✅ **Subscribe to Events:**
   - messages
   - message_status
   - message_template_status_update

4. ✅ **Get Credentials:**
   - Phone Number ID
   - Business Account ID
   - Permanent Access Token

5. ✅ **Add to `.env`:**
   - WHATSAPP_PHONE_NUMBER_ID
   - WHATSAPP_ACCESS_TOKEN
   - WHATSAPP_VERIFY_TOKEN

---

**Your WhatsApp Business API will be ready to send and receive messages!** 💬✨

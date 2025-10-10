# 💳 **STRIPE PAYMENT GATEWAY - COMPLETE SETUP GUIDE**

## 📋 **QUICK ANSWER**

**Add these URLs to your Stripe Dashboard:**

### **Webhook Endpoint:**
```
https://api.biz365.ai/webhooks/stripe
```

### **Redirect URLs (for Checkout/OAuth):**
```
Success: https://app.biz365.ai/billing/success
Cancel: https://app.biz365.ai/billing/cancel
Return URL: https://app.biz365.ai/billing
```

---

## 🔧 **STRIPE DASHBOARD CONFIGURATION**

### **Step 1: Go to Stripe Dashboard**

URL: https://dashboard.stripe.com/

### **Step 2: Configure Webhooks**

1. Click **"Developers"** in top navigation
2. Click **"Webhooks"** tab
3. Click **"Add endpoint"**
4. Enter endpoint URL:
   ```
   https://api.biz365.ai/webhooks/stripe
   ```
5. Select events to listen to:
   ```
   ✅ checkout.session.completed
   ✅ payment_intent.succeeded
   ✅ payment_intent.payment_failed
   ✅ customer.subscription.created
   ✅ customer.subscription.updated
   ✅ customer.subscription.deleted
   ✅ invoice.paid
   ✅ invoice.payment_failed
   ✅ charge.succeeded
   ✅ charge.failed
   ✅ charge.refunded
   ```
6. Click **"Add endpoint"**
7. **Copy the Webhook Secret** (starts with `whsec_`)

### **Step 3: Get Your API Keys**

1. Click **"Developers"** → **"API keys"**
2. **Copy these keys:**
   - **Publishable key** (starts with `pk_live_` or `pk_test_`)
   - **Secret key** (starts with `sk_live_` or `sk_test_`)

---

## 🔐 **ENVIRONMENT VARIABLES**

Add to your `backend/production.env`:

```env
# Stripe Configuration
STRIPE_PUBLISHABLE_KEY=pk_live_YOUR_PUBLISHABLE_KEY
STRIPE_SECRET_KEY=sk_live_YOUR_SECRET_KEY
STRIPE_WEBHOOK_SECRET=whsec_YOUR_WEBHOOK_SECRET

# Stripe URLs
STRIPE_SUCCESS_URL=https://app.biz365.ai/billing/success
STRIPE_CANCEL_URL=https://app.biz365.ai/billing/cancel
STRIPE_RETURN_URL=https://app.biz365.ai/billing

# Stripe Webhook Endpoint
STRIPE_WEBHOOK_ENDPOINT=https://api.biz365.ai/webhooks/stripe
```

---

## 📡 **STRIPE WEBHOOK EVENTS**

### **Payment Events:**
- `checkout.session.completed` - Checkout completed successfully
- `payment_intent.succeeded` - Payment successful
- `payment_intent.payment_failed` - Payment failed

### **Subscription Events:**
- `customer.subscription.created` - New subscription
- `customer.subscription.updated` - Subscription changed
- `customer.subscription.deleted` - Subscription cancelled

### **Invoice Events:**
- `invoice.paid` - Invoice paid successfully
- `invoice.payment_failed` - Invoice payment failed

### **Charge Events:**
- `charge.succeeded` - Charge successful
- `charge.failed` - Charge failed
- `charge.refunded` - Charge refunded

---

## 🎯 **STRIPE CHECKOUT FLOW**

### **Payment Flow:**
```
1. User selects plan in Biz365
   ↓
2. Backend creates Stripe Checkout Session:
   POST https://api.stripe.com/v1/checkout/sessions
   {
     "success_url": "https://app.biz365.ai/billing/success?session_id={CHECKOUT_SESSION_ID}",
     "cancel_url": "https://app.biz365.ai/billing/cancel",
     "mode": "subscription",
     "customer_email": user.email
   }
   ↓
3. User redirected to Stripe Checkout
   ↓
4. User completes payment
   ↓
5. Stripe redirects to success_url
   ↓
6. Stripe sends webhook to:
   https://api.biz365.ai/webhooks/stripe
   ↓
7. Backend processes webhook:
   - Verifies signature
   - Updates subscription in database
   - Sends confirmation email
   ↓
8. User sees success page
```

---

## 🔒 **WEBHOOK SECURITY**

### **Verify Webhook Signatures:**

```typescript
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

app.post('/webhooks/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  
  try {
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    
    // Process event
    switch (event.type) {
      case 'checkout.session.completed':
        // Handle successful checkout
        break;
      case 'payment_intent.succeeded':
        // Handle successful payment
        break;
      // ... other events
    }
    
    res.json({ received: true });
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
});
```

---

## 📋 **STRIPE DASHBOARD CHECKLIST**

### **Go to: https://dashboard.stripe.com/webhooks**

Then verify:

- [ ] **Webhook endpoint added:** `https://api.biz365.ai/webhooks/stripe`
- [ ] **Events selected:** (at minimum)
  - [ ] `checkout.session.completed`
  - [ ] `payment_intent.succeeded`
  - [ ] `customer.subscription.created`
  - [ ] `customer.subscription.updated`
  - [ ] `invoice.paid`
- [ ] **Webhook secret copied** and added to `.env`
- [ ] **API keys copied** (Publishable & Secret)
- [ ] **Test mode webhooks** configured (for testing)
- [ ] **Live mode webhooks** configured (for production)

---

## 🧪 **TESTING**

### **Test Webhook Locally:**

Use Stripe CLI:
```bash
# Install Stripe CLI
# https://stripe.com/docs/stripe-cli

# Login to Stripe
stripe login

# Forward webhooks to local backend
stripe listen --forward-to localhost:3000/webhooks/stripe

# Trigger test event
stripe trigger checkout.session.completed
```

### **Test in Production:**

1. Create test payment in Stripe Dashboard
2. Check webhook logs in Stripe Dashboard
3. Verify backend received webhook
4. Check database for updated subscription

---

## 💡 **STRIPE PRODUCTS & PRICES**

### **Create Products in Stripe:**

1. Go to: https://dashboard.stripe.com/products
2. Click **"Add product"**
3. Create your plans:

```
Plan: Basic
Price: $9.99/month
Product ID: prod_basic_biz365

Plan: Pro
Price: $29.99/month
Product ID: prod_pro_biz365

Plan: Enterprise
Price: $99.99/month
Product ID: prod_enterprise_biz365
```

4. Copy Price IDs (start with `price_`)

---

## 🔗 **COMPLETE STRIPE SETUP**

### **URLs to Configure:**

| Purpose | URL |
|---------|-----|
| **Webhook Endpoint** | `https://api.biz365.ai/webhooks/stripe` |
| **Success Redirect** | `https://app.biz365.ai/billing/success?session_id={CHECKOUT_SESSION_ID}` |
| **Cancel Redirect** | `https://app.biz365.ai/billing/cancel` |
| **Return URL** | `https://app.biz365.ai/billing` |
| **Account Portal** | Use Stripe Customer Portal (auto-hosted) |

---

## 📞 **SUPPORT & DOCS**

**Stripe Documentation:**
- Webhooks: https://stripe.com/docs/webhooks
- Checkout: https://stripe.com/docs/payments/checkout
- Subscriptions: https://stripe.com/docs/billing/subscriptions

**Stripe Dashboard:**
- Main: https://dashboard.stripe.com/
- Webhooks: https://dashboard.stripe.com/webhooks
- API Keys: https://dashboard.stripe.com/apikeys
- Products: https://dashboard.stripe.com/products

---

## ✅ **SUMMARY**

**Add these to Stripe Dashboard:**

1. ✅ **Webhook Endpoint:**
   ```
   https://api.biz365.ai/webhooks/stripe
   ```

2. ✅ **Success URL:**
   ```
   https://app.biz365.ai/billing/success?session_id={CHECKOUT_SESSION_ID}
   ```

3. ✅ **Cancel URL:**
   ```
   https://app.biz365.ai/billing/cancel
   ```

4. ✅ **Copy these to `.env`:**
   - Publishable Key
   - Secret Key
   - Webhook Secret

**Your Stripe payment gateway will be ready!** 💳✨

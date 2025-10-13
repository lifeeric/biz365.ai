# 💳 MyPlan + Stripe Integration Guide

## 📋 Overview

Complete implementation of subscription billing with Stripe payment gateway integration for the Biz365 platform.

## 🏗️ Architecture

### Database Schema

#### `app.billing_plans`
- Stores available subscription plans (Starter, Professional, Enterprise)
- Contains pricing for monthly and yearly billing cycles
- Includes Stripe price IDs for integration
- Features and limits stored as JSONB

#### `app.subscriptions`
- Tracks active subscriptions per organization
- Links to Stripe subscription IDs
- Stores billing cycle and period dates
- Handles subscription status (active, canceled, past_due)

#### `app.payments`
- Records all payment transactions
- Links to Stripe session, customer, and payment intent IDs
- Tracks payment status and metadata

#### `app.payment_transactions`
- Detailed transaction history
- Tracks individual charges and failures
- Links to parent payment records

---

## 🔧 Backend Implementation

### Services

#### `StripeService` (`src/services/stripeService.ts`)
- **`getPlans()`**: Fetch all available billing plans
- **`createCheckoutSession()`**: Create Stripe checkout session
- **`handleCheckoutSuccess()`**: Process successful payment
- **`handleWebhook()`**: Process Stripe webhook events
- **`cancelSubscription()`**: Cancel active subscription
- **`getSubscription()`**: Get current subscription details

### API Routes (`src/routes/payments.ts`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/payments/plans` | Get all available plans | No |
| POST | `/api/payments/create-checkout-session` | Create checkout session | Yes |
| GET | `/api/payments/subscription` | Get current subscription | Yes |
| POST | `/api/payments/cancel-subscription` | Cancel subscription | Yes |
| GET | `/api/payments/history` | Get payment history | Yes |
| POST | `/api/payments/webhook` | Stripe webhook handler | No |
| GET | `/api/payments/checkout-success` | Handle checkout success | Yes |

---

## 🎨 Frontend Integration

### MyPlan Component Structure

```
src/pages/MyPlan/
├── index.jsx              # Main MyPlan page
├── PlanCard.jsx           # Individual plan display
├── SubscriptionStatus.jsx # Current subscription info
├── PaymentHistory.jsx     # Payment history table
└── CancelModal.jsx        # Subscription cancellation
```

### API Integration Example

```javascript
// Fetch available plans
const fetchPlans = async () => {
  const response = await fetch('https://api.biz365.ai/api/payments/plans');
  const data = await response.json();
  return data.data;
};

// Create checkout session
const createCheckout = async (planId, billingCycle) => {
  const response = await fetch('https://api.biz365.ai/api/payments/create-checkout-session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ planId, billingCycle })
  });
  
  const data = await response.json();
  
  // Redirect to Stripe checkout
  window.location.href = data.data.url;
};

// Get current subscription
const fetchSubscription = async () => {
  const response = await fetch('https://api.biz365.ai/api/payments/subscription', {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  
  const data = await response.json();
  return data.data;
};
```

---

## ⚙️ Configuration

### Environment Variables

Add these to your `docker-compose.env` or production environment:

```bash
# Stripe Configuration
STRIPE_ENABLED=true
STRIPE_PUBLISHABLE_KEY=pk_live_your_publishable_key
STRIPE_SECRET_KEY=sk_live_your_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
STRIPE_API_VERSION=2023-10-16

# Redirect URLs
STRIPE_SUCCESS_REDIRECT_URL=https://app.biz365.ai/payment/success
STRIPE_CANCEL_REDIRECT_URL=https://app.biz365.ai/payment/cancel
```

### Stripe Dashboard Setup

1. **Create Products in Stripe Dashboard**
   - Go to Products → Add Product
   - Create 3 products: Starter, Professional, Enterprise
   - For each product, create 2 prices: Monthly and Yearly

2. **Get Price IDs**
   - Copy the price IDs (format: `price_xxxxx`)
   - Update the database with these IDs:

```sql
-- Update Starter plan
UPDATE app.billing_plans
SET 
  stripe_price_id_monthly = 'price_starter_monthly',
  stripe_price_id_yearly = 'price_starter_yearly',
  stripe_product_id = 'prod_starter'
WHERE name = 'Starter';

-- Update Professional plan
UPDATE app.billing_plans
SET 
  stripe_price_id_monthly = 'price_pro_monthly',
  stripe_price_id_yearly = 'price_pro_yearly',
  stripe_product_id = 'prod_pro'
WHERE name = 'Professional';

-- Update Enterprise plan
UPDATE app.billing_plans
SET 
  stripe_price_id_monthly = 'price_enterprise_monthly',
  stripe_price_id_yearly = 'price_enterprise_yearly',
  stripe_product_id = 'prod_enterprise'
WHERE name = 'Enterprise';
```

3. **Configure Webhooks**
   - Go to Developers → Webhooks → Add endpoint
   - URL: `https://api.biz365.ai/api/payments/webhook`
   - Events to listen:
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_succeeded`
     - `invoice.payment_failed`
   - Copy the webhook secret and add to environment

---

## 🚀 Deployment Steps

### 1. Run Database Migration

```bash
cd backend
node scripts/run-billing-plans-migration.js
```

This will:
- Create `billing_plans` table
- Add Stripe columns to `subscriptions` table
- Insert 3 default plans (Starter, Professional, Enterprise)

### 2. Configure Stripe

- Set up products and prices in Stripe Dashboard
- Update database with Stripe price IDs
- Configure webhook endpoint

### 3. Update Environment Variables

Add Stripe configuration to your environment:
- Docker Compose: Update `docker-compose.env`
- Coolify: Update environment variables in dashboard
- Production: Update production environment

### 4. Restart Backend

```bash
# Docker Compose
docker-compose restart backend

# Coolify
# Click "Redeploy" in Coolify dashboard
```

### 5. Test Payment Flow

1. Visit MyPlan page
2. Select a plan and billing cycle
3. Click "Subscribe"
4. Complete payment in Stripe checkout
5. Verify subscription is activated

---

## 🧪 Testing

### Test Mode

Use Stripe test keys for development:

```bash
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
```

### Test Cards

| Card Number | Description |
|-------------|-------------|
| 4242 4242 4242 4242 | Successful payment |
| 4000 0000 0000 9995 | Declined payment |
| 4000 0025 0000 3155 | Requires authentication |

### Webhook Testing

Use Stripe CLI for local webhook testing:

```bash
stripe listen --forward-to localhost:3000/api/payments/webhook
stripe trigger checkout.session.completed
```

---

## 📊 Subscription Plans

### Starter Plan
- **Price**: $29/month or $290/year
- **Features**:
  - Up to 500 customers
  - 1,000 SMS/month
  - 5,000 emails/month
  - 500 WhatsApp messages/month
  - Basic analytics
  - Email support

### Professional Plan
- **Price**: $79/month or $790/year
- **Features**:
  - Up to 2,500 customers
  - 5,000 SMS/month
  - 25,000 emails/month
  - 2,500 WhatsApp messages/month
  - Advanced analytics
  - Campaign automation
  - Priority support

### Enterprise Plan
- **Price**: $199/month or $1,990/year
- **Features**:
  - Unlimited customers
  - 25,000 SMS/month
  - Unlimited emails
  - 10,000 WhatsApp messages/month
  - Custom analytics
  - Advanced automation
  - Dedicated support
  - API access
  - Custom integrations

---

## 🔒 Security

### Webhook Verification

All webhooks are verified using Stripe signature:

```javascript
const event = stripe.webhooks.constructEvent(
  payload,
  signature,
  webhookSecret
);
```

### Payment Data

- Credit card data never touches your servers
- All payment processing handled by Stripe
- PCI compliance managed by Stripe

---

## 📈 Monitoring

### Key Metrics to Track

1. **Subscription Metrics**
   - Active subscriptions
   - Monthly recurring revenue (MRR)
   - Churn rate
   - Upgrade/downgrade rates

2. **Payment Metrics**
   - Successful payments
   - Failed payments
   - Refund rate
   - Average transaction value

### Database Queries

```sql
-- Active subscriptions by plan
SELECT 
  bp.name,
  COUNT(*) as active_count,
  SUM(CASE WHEN s.billing_cycle = 'monthly' THEN bp.monthly_price ELSE bp.yearly_price END) as mrr
FROM app.subscriptions s
JOIN app.billing_plans bp ON s.plan_id = bp.id
WHERE s.status = 'active'
GROUP BY bp.name, bp.monthly_price, bp.yearly_price;

-- Payment success rate (last 30 days)
SELECT 
  COUNT(*) FILTER (WHERE status = 'completed') as successful,
  COUNT(*) FILTER (WHERE status = 'failed') as failed,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE status = 'completed') / COUNT(*),
    2
  ) as success_rate
FROM app.payments
WHERE created_at >= NOW() - INTERVAL '30 days';
```

---

## 🐛 Troubleshooting

### Common Issues

#### 1. Webhook Not Receiving Events

**Problem**: Stripe webhook events not being processed

**Solution**:
- Verify webhook URL is publicly accessible
- Check webhook secret is correct
- Ensure webhook endpoint is listening for raw body
- Check Stripe Dashboard → Webhooks → Logs

#### 2. Checkout Session Creation Fails

**Problem**: Error creating checkout session

**Solution**:
- Verify Stripe price IDs are correct in database
- Check Stripe API key is valid
- Ensure organization and user exist
- Check network connectivity to Stripe

#### 3. Subscription Not Activated After Payment

**Problem**: Payment successful but subscription not active

**Solution**:
- Check webhook was received and processed
- Verify `checkout.session.completed` event handler
- Check database for payment and subscription records
- Review application logs for errors

---

## 📞 Support

### Resources

- **Stripe Documentation**: https://stripe.com/docs
- **Stripe API Reference**: https://stripe.com/docs/api
- **Stripe Dashboard**: https://dashboard.stripe.com
- **Stripe Support**: https://support.stripe.com

### Internal Documentation

- Database Schema: `backend/migrations/`
- API Routes: `backend/src/routes/payments.ts`
- Stripe Service: `backend/src/services/stripeService.ts`
- Environment Config: `backend/docker-compose.env`

---

## ✅ Checklist

### Pre-Launch

- [ ] Database migration completed
- [ ] Stripe products and prices created
- [ ] Price IDs updated in database
- [ ] Environment variables configured
- [ ] Webhook endpoint configured
- [ ] Test payment flow completed
- [ ] Production keys configured
- [ ] Frontend MyPlan page deployed

### Post-Launch

- [ ] Monitor webhook logs
- [ ] Track subscription metrics
- [ ] Monitor payment success rate
- [ ] Set up alerts for failed payments
- [ ] Review customer feedback
- [ ] Optimize conversion funnel

---

## 🎯 Next Steps

1. **Run the migration**: `node scripts/run-billing-plans-migration.js`
2. **Configure Stripe**: Set up products, prices, and webhooks
3. **Update environment**: Add Stripe keys to production
4. **Test thoroughly**: Use test mode before going live
5. **Deploy frontend**: Create MyPlan page with plan selection
6. **Monitor**: Track subscriptions and payments

---

**Last Updated**: October 13, 2025
**Version**: 1.0.0


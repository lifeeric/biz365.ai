# 🚀 Stripe Payment Integration - Quick Start Guide

## ✅ What's Already Done

✅ **Backend is 100% complete and ready to use!**
- Stripe service implemented
- Payment API routes configured
- Database schema verified
- Webhook handlers ready
- Server configured

## 🎯 What You Need To Do (3 Simple Steps)

### Step 1: Get Stripe Keys (5 minutes)

1. **Go to Stripe Dashboard**: https://dashboard.stripe.com
2. **Sign up or login** to your account
3. **Get your API keys**:
   - Click "Developers" → "API keys"
   - Copy your **Publishable key** (starts with `pk_test_` or `pk_live_`)
   - Copy your **Secret key** (starts with `sk_test_` or `sk_live_`)
   - Keep these safe!

4. **Set up webhook**:
   - Click "Developers" → "Webhooks"
   - Click "Add endpoint"
   - Enter URL: `https://api.biz365.ai/api/payments/webhook`
   - Select events:
     - `checkout.session.completed`
     - `payment_intent.succeeded`
     - `payment_intent.payment_failed`
   - Click "Add endpoint"
   - Copy the **Webhook secret** (starts with `whsec_`)

### Step 2: Configure Coolify (2 minutes)

1. **Login to Coolify** dashboard
2. **Go to your backend service**
3. **Click "Environment Variables"** tab
4. **Add these variables**:

```bash
STRIPE_ENABLED=true
STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
STRIPE_SECRET_KEY=sk_test_YOUR_KEY_HERE
STRIPE_WEBHOOK_SECRET=whsec_YOUR_SECRET_HERE
STRIPE_API_VERSION=2023-10-16
STRIPE_SUCCESS_REDIRECT_URL=https://app.biz365.ai/payment/success
STRIPE_CANCEL_REDIRECT_URL=https://app.biz365.ai/payment/cancel
```

5. **Click "Save"**
6. **Click "Redeploy"** button
7. **Wait 2-3 minutes** for deployment

### Step 3: Test It! (5 minutes)

**Test the API directly:**

```bash
# 1. Get available plans
curl https://api.biz365.ai/api/payments/plans

# 2. Create checkout session (requires auth token)
curl -X POST https://api.biz365.ai/api/payments/create-checkout-session \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_AUTH_TOKEN" \
  -d '{"planId": "PLAN_ID_FROM_STEP_1", "billingCycle": "monthly"}'

# 3. Visit the returned URL to complete payment
```

**Use Stripe test card:**
- Card: `4242 4242 4242 4242`
- Expiry: Any future date
- CVC: Any 3 digits
- ZIP: Any 5 digits

---

## 📋 Available Plans

Your database already has these plans configured:

| Plan | Monthly | Yearly | Customers | Users |
|------|---------|--------|-----------|-------|
| **Free Trial** | $0 | $0 | 100 | 1 |
| **Starter** | $29 | $290 | 500 | 2 |
| **Professional** | $79 | $790 | 2,000 | 5 |
| **Enterprise** | $199 | $1,990 | 10,000 | 25 |

---

## 🎨 Frontend Integration (Copy & Paste)

### 1. Create MyPlan Page

```jsx
// src/pages/MyPlan.jsx
import React, { useState, useEffect } from 'react';

const MyPlan = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await fetch('https://api.biz365.ai/api/payments/plans');
      const data = await response.json();
      if (data.ok) {
        setPlans(data.data);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (planId) => {
    const token = localStorage.getItem('authToken'); // Your auth token
    
    try {
      const response = await fetch('https://api.biz365.ai/api/payments/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          planId,
          billingCycle: 'monthly'
        })
      });

      const data = await response.json();
      if (data.ok) {
        window.location.href = data.data.url; // Redirect to Stripe
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to start checkout');
    }
  };

  if (loading) return <div>Loading plans...</div>;

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-8">Choose Your Plan</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map(plan => (
          <div key={plan.id} className="border rounded-lg p-6 shadow-lg">
            <h2 className="text-2xl font-bold mb-2">{plan.name}</h2>
            <p className="text-gray-600 mb-4">{plan.description}</p>
            
            <div className="text-4xl font-bold mb-4">
              ${plan.monthlyPrice}
              <span className="text-lg text-gray-500">/month</span>
            </div>

            <ul className="mb-6 space-y-2">
              {plan.features.map((feature, idx) => (
                <li key={idx} className="flex items-center">
                  <span className="mr-2">✓</span>
                  {feature}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleSubscribe(plan.id)}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
            >
              Subscribe Now
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MyPlan;
```

### 2. Add Route

```jsx
// In your router file
import MyPlan from './pages/MyPlan';

// Add route
<Route path="/myplan" element={<MyPlan />} />
```

### 3. Create Success Page

```jsx
// src/pages/PaymentSuccess.jsx
import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    if (sessionId) {
      // Notify backend of successful payment
      fetch(`https://api.biz365.ai/api/payments/checkout-success?session_id=${sessionId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      });
    }
  }, [sessionId]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-green-600 mb-4">✓ Payment Successful!</h1>
        <p className="text-xl mb-8">Your subscription has been activated.</p>
        <a href="/dashboard" className="bg-blue-600 text-white py-2 px-6 rounded">
          Go to Dashboard
        </a>
      </div>
    </div>
  );
};

export default PaymentSuccess;
```

---

## 🧪 Testing Checklist

- [ ] Stripe keys added to Coolify
- [ ] Backend redeployed successfully
- [ ] Can fetch plans: `GET /api/payments/plans`
- [ ] Can create checkout session (with auth)
- [ ] Stripe checkout page loads
- [ ] Test card payment completes
- [ ] Redirects to success page
- [ ] Subscription activated in database
- [ ] Payment record created

---

## 📊 Verify It's Working

### Check Plans API
```bash
curl https://api.biz365.ai/api/payments/plans
```

Should return:
```json
{
  "ok": true,
  "data": [
    {
      "id": "...",
      "name": "Free Trial",
      "monthlyPrice": 0,
      ...
    },
    ...
  ]
}
```

### Check Database
```sql
-- Check active subscriptions
SELECT * FROM app.subscriptions WHERE status = 'active';

-- Check payments
SELECT * FROM app.payments ORDER BY created_at DESC LIMIT 10;
```

---

## 🐛 Troubleshooting

### "Cannot connect to Stripe"
- ✅ Check `STRIPE_SECRET_KEY` is set correctly
- ✅ Verify backend is redeployed
- ✅ Check backend logs for errors

### "Webhook not receiving events"
- ✅ Verify webhook URL is correct
- ✅ Check `STRIPE_WEBHOOK_SECRET` matches Stripe dashboard
- ✅ Test webhook from Stripe dashboard

### "Payment succeeds but subscription not activated"
- ✅ Check webhook is configured
- ✅ Verify `checkout.session.completed` event is enabled
- ✅ Check backend logs for webhook processing errors

---

## 📞 Need Help?

1. **Check logs**: Coolify → Backend → Logs tab
2. **Test webhook**: Stripe Dashboard → Webhooks → Test webhook
3. **Verify environment**: Coolify → Backend → Environment Variables

---

## 🎉 You're Done!

Once you complete the 3 steps above:
- ✅ Backend is fully functional
- ✅ Payments are processing
- ✅ Subscriptions are activating
- ✅ Ready for production!

**Next**: Build the frontend MyPlan page and start accepting payments! 🚀

---

**Questions?** Check `MYPLAN_IMPLEMENTATION_SUMMARY.md` for detailed documentation.


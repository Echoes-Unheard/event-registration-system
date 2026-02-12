# 🚀 Manual Deployment Guide - Supabase Dashboard

This guide will walk you through deploying your Event Registration & Payment System directly through the Supabase Dashboard (no CLI needed!).

## Step 1: Create the Database Table

1. **Go to your Supabase Dashboard**: https://supabase.com/dashboard
2. **Select your project**: `ppyluldkewdjaxdrymws`
3. **Navigate to**: SQL Editor (left sidebar)
4. **Click**: "New Query"
5. **Copy and paste** the entire SQL from [`supabase/migrations/001_create_registrations_table.sql`](file:///C:/Users/soudf/.gemini/antigravity/scratch/event-registration-system/supabase/migrations/001_create_registrations_table.sql)
6. **Click**: "Run" (or press Ctrl+Enter)
7. **Verify**: You should see "Success. No rows returned"

> [!TIP]
> After running, go to **Table Editor** in the left sidebar and verify the `registrations` table exists with all columns.

---

## Step 2: Deploy the `initiate-payment` Function

1. **Navigate to**: Edge Functions (left sidebar)
2. **Click**: "Create a new function"
3. **Function name**: `initiate-payment`
4. **Delete** the default code
5. **Copy and paste** the entire code from [`supabase/functions/initiate-payment/index.ts`](file:///C:/Users/soudf/.gemini/antigravity/scratch/event-registration-system/supabase/functions/initiate-payment/index.ts)
6. **Click**: "Deploy function"

---

## Step 3: Deploy the `payment-callback` Function

1. **Still in**: Edge Functions
2. **Click**: "Create a new function"
3. **Function name**: `payment-callback`
4. **Delete** the default code
5. **Copy and paste** the entire code from [`supabase/functions/payment-callback/index.ts`](file:///C:/Users/soudf/.gemini/antigravity/scratch/event-registration-system/supabase/functions/payment-callback/index.ts)
6. **Click**: "Deploy function"

---

## Step 4: Get Your Function URLs

After deploying both functions, you'll need the URLs for your frontend:

1. **Go to**: Edge Functions
2. **Click on**: `initiate-payment`
3. **Copy the URL** - it will look like:
   ```
   https://ppyluldkewdjaxdrymws.supabase.co/functions/v1/initiate-payment
   ```
4. **Repeat** for `payment-callback`

---

## Step 5: Test Your Setup

### Option A: Test with cURL (Command Line)

```powershell
curl -X POST https://ppyluldkewdjaxdrymws.supabase.co/functions/v1/initiate-payment `
  -H "Content-Type: application/json" `
  -d '{
    "admissionNumber": "TEST001",
    "faculty": "Computer Science",
    "email": "test@example.com",
    "phone_number": "0712345678",
    "amount": 10
  }'
```

### Option B: Test with a Simple HTML Page

Create a file called `test.html` and open it in your browser:

```html
<!DOCTYPE html>
<html>
<head>
  <title>Payment Test</title>
  <style>
    body { font-family: Arial; max-width: 500px; margin: 50px auto; padding: 20px; }
    input, button { width: 100%; padding: 10px; margin: 5px 0; }
    button { background: #4CAF50; color: white; border: none; cursor: pointer; }
    button:hover { background: #45a049; }
    #result { margin-top: 20px; padding: 10px; background: #f0f0f0; }
  </style>
</head>
<body>
  <h2>Event Registration Test</h2>
  <form id="form">
    <input type="text" id="admission" placeholder="Admission Number" required>
    <input type="text" id="faculty" placeholder="Faculty" required>
    <input type="email" id="email" placeholder="Email" required>
    <input type="tel" id="phone" placeholder="Phone (07XXXXXXXX)" required>
    <button type="submit">Pay KES 10</button>
  </form>
  <div id="result"></div>

  <script>
    const FUNCTION_URL = 'https://ppyluldkewdjaxdrymws.supabase.co/functions/v1/initiate-payment';
    
    document.getElementById('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const result = document.getElementById('result');
      result.innerHTML = 'Processing...';
      
      try {
        const response = await fetch(FUNCTION_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            admissionNumber: document.getElementById('admission').value,
            faculty: document.getElementById('faculty').value,
            email: document.getElementById('email').value,
            phone_number: document.getElementById('phone').value,
            amount: 10
          })
        });
        
        const data = await response.json();
        
        if (data.success) {
          result.innerHTML = `<strong>✅ Success!</strong><br>${data.message}<br><br>Transaction Ref: ${data.data.transaction_reference}`;
        } else {
          result.innerHTML = `<strong>❌ Error:</strong><br>${data.error}`;
        }
      } catch (error) {
        result.innerHTML = `<strong>❌ Error:</strong><br>${error.message}`;
      }
    });
  </script>
</body>
</html>
```

---

## ✅ Verification Checklist

After deployment, verify:

- [ ] `registrations` table exists in Table Editor
- [ ] `initiate-payment` function shows as "Active" in Edge Functions
- [ ] `payment-callback` function shows as "Active" in Edge Functions
- [ ] Test payment returns success message
- [ ] New record appears in `registrations` table with status "pending"
- [ ] After completing M-Pesa payment, status updates to "success"

---

## 🔍 Troubleshooting

### Function Deployment Errors

If you get import errors when deploying functions:
- Make sure you copied the **entire** code including all imports
- Verify the function name matches exactly (`initiate-payment` and `payment-callback`)

### Database Errors

If the SQL fails to run:
- Check if the table already exists (drop it first: `DROP TABLE IF EXISTS registrations CASCADE;`)
- Make sure you're in the correct project

### Payment Not Working

1. **Check function logs**: Go to Edge Functions → Click function name → View logs
2. **Verify API key**: Make sure the Lipia API key in `initiate-payment/index.ts` is correct
3. **Check phone number**: Must be a valid Safaricom number (07XX or 01XX)

---

## 📱 Next Steps

Once everything is working:

1. **Build your frontend** using the function URLs
2. **Monitor payments** in the Table Editor
3. **Check function logs** for any errors
4. **Set up email notifications** (optional - using Resend or similar)

---

## 🆘 Need Help?

- **Function Logs**: Edge Functions → Select function → Logs tab
- **Database Data**: Table Editor → registrations
- **API Errors**: Check the browser console (F12) when testing

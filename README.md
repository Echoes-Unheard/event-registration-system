# Event Registration & Payment System - Supabase Backend

This project implements an event registration and payment system using Supabase Edge Functions and the Lipia Online M-Pesa payment gateway.

## 📁 Project Structure

```
event-registration-system/
├── supabase/
│   ├── migrations/
│   │   └── 001_create_registrations_table.sql
│   └── functions/
│       ├── initiate-payment/
│       │   └── index.ts
│       └── payment-callback/
│           └── index.ts
└── README.md
```

## 🚀 Setup Instructions

### 1. Prerequisites

- Supabase account ([supabase.com](https://supabase.com))
- Lipia Online API key (already configured: `59f5ace1ad8724f37ba9131d7a027a3ea4b055f9`)
- Supabase CLI installed: `npm install -g supabase`

### 2. Initialize Supabase Project

```bash
# Login to Supabase
supabase login

# Link to your Supabase project
supabase link --project-ref YOUR_PROJECT_REF

# Run the migration to create the database table
supabase db push
```

### 3. Deploy Edge Functions

```bash
# Deploy initiate-payment function
supabase functions deploy initiate-payment

# Deploy payment-callback function
supabase functions deploy payment-callback
```

### 4. Set Environment Variables

The functions automatically have access to:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key (set automatically)

## 📊 Database Schema

The `registrations` table stores all event registrations:

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key (auto-generated) |
| `admission_number` | TEXT | Student admission number |
| `faculty` | TEXT | Student faculty |
| `email` | TEXT | Student email |
| `phone` | TEXT | Phone number (254XXXXXXXXX format) |
| `amount` | NUMERIC | Payment amount (default: 10) |
| `status` | TEXT | Payment status: pending/success/failed |
| `transaction_ref` | TEXT | Lipia transaction reference |
| `mpesa_receipt` | TEXT | M-Pesa receipt number (when successful) |
| `created_at` | TIMESTAMP | Record creation time |
| `updated_at` | TIMESTAMP | Last update time (auto-updated) |

## 🔌 API Endpoints

### 1. Initiate Payment

**Endpoint:** `POST /functions/v1/initiate-payment`

**Request Body:**
```json
{
  "admissionNumber": "CS/2021/001",
  "faculty": "Computer Science",
  "email": "student@example.com",
  "phone_number": "0712345678",
  "amount": 10
}
```

**Success Response:**
```json
{
  "success": true,
  "message": "Payment initiated successfully. Please check your phone to complete the payment.",
  "data": {
    "registration_id": "uuid-here",
    "transaction_reference": "txn_ref_here",
    "amount": 10,
    "phone": "254712345678"
  }
}
```

### 2. Payment Callback

**Endpoint:** `POST /functions/v1/payment-callback`

This endpoint is called automatically by Lipia Online when payment status changes. It updates the registration record accordingly.

## 📱 Frontend Integration Example

```html
<!DOCTYPE html>
<html>
<head>
  <title>Event Registration</title>
</head>
<body>
  <form id="registrationForm">
    <input type="text" id="admissionNumber" placeholder="Admission Number" required>
    <input type="text" id="faculty" placeholder="Faculty" required>
    <input type="email" id="email" placeholder="Email" required>
    <input type="tel" id="phone" placeholder="Phone (07XXXXXXXX)" required>
    <button type="submit">Pay KES 10</button>
  </form>

  <script>
    const SUPABASE_URL = 'YOUR_SUPABASE_URL';
    
    document.getElementById('registrationForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const payload = {
        admissionNumber: document.getElementById('admissionNumber').value,
        faculty: document.getElementById('faculty').value,
        email: document.getElementById('email').value,
        phone_number: document.getElementById('phone').value,
        amount: 10
      };

      try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/initiate-payment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const result = await response.json();
        
        if (result.success) {
          alert(result.message);
          // Poll for payment status or show success message
        } else {
          alert('Error: ' + result.error);
        }
      } catch (error) {
        alert('Failed to initiate payment. Please try again.');
      }
    });
  </script>
</body>
</html>
```

## 🔐 Security Notes

- The Lipia API key is configured in the code (development only)
- For production, move API keys to Supabase secrets:
  ```bash
  supabase secrets set LIPIA_API_KEY=your_api_key_here
  ```
  Then update the code to use: `Deno.env.get("LIPIA_API_KEY")`

## 📞 Phone Number Formatting

The system automatically formats phone numbers to the required `254XXXXXXXXX` format:
- `0712345678` → `254712345678`
- `+254712345678` → `254712345678`
- `254712345678` → `254712345678`

## 🧪 Testing

1. Use Lipia Online test mode if available
2. Test with your own phone number
3. Monitor the Supabase database to see status updates
4. Check Edge Function logs: `supabase functions logs initiate-payment`

## 📝 Notes

- The callback URL is automatically set to your Supabase function URL
- Payment status updates happen in real-time via webhooks
- All timestamps are stored in UTC with timezone info
- Database indexes are created for faster lookups

## 🆘 Troubleshooting

**Callback not working?**
- Ensure your Supabase project URL is publicly accessible
- Check Edge Function logs for errors
- Verify the callback endpoint is deployed

**Payment stuck in pending?**
- Check Lipia Online dashboard for transaction status
- Verify phone number format is correct
- Check if user completed M-Pesa prompt on their phone

## 📚 Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Lipia Online API Docs](https://lipia-online.vercel.app/docs)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)

# ZEEMAN

Food delivery app for Android and iOS, built with Expo (React Native), with a Supabase backend and Razorpay payments.
One app serves three kinds of account, chosen at sign-up:

- **Customers** browse approved restaurants, order, pay online or by cash, track orders live and cancel before the restaurant accepts.
- **Restaurants** create their listing, manage their menu and stock, open and close, and accept, decline and prepare orders as they arrive.
- **Riders** go online, take ready orders (only one rider can win each), see pickup and drop details, collect cash where needed and track earnings.

Orders update live on every phone involved. All prices and totals are calculated on the server, and payment is confirmed on the server using Razorpay's signature, so the app can't be tricked into marking an order paid.

## 1. Create the backend (Supabase, free to start)

1. Create a project at [supabase.com](https://supabase.com). Pick the Mumbai region.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261210000000_init.sql`, and run it.
3. Under **Project Settings > API**, copy the project URL and the publishable key.
4. Copy `.env.example` to `.env` and paste them in.

## 2. Set up payments (Razorpay)

1. Create an account at [razorpay.com](https://razorpay.com). You can use **Test mode** right away; live mode needs business KYC.
2. Under **Settings > API Keys**, generate a key id and secret.
3. Install the Supabase CLI, then from this folder:
   ```
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=choose-a-long-random-string
   npx supabase functions deploy create-payment
   npx supabase functions deploy verify-payment
   npx supabase functions deploy razorpay-webhook --no-verify-jwt
   ```
4. In Razorpay, under **Settings > Webhooks**, add `https://YOUR-PROJECT-REF.supabase.co/functions/v1/razorpay-webhook` with the same webhook secret and the events `payment.captured` and `order.paid`. This catches payments when a customer closes the app mid-payment.

## 3. Run the app on your phone

1. Install Node.js 20 or newer, and **Expo Go** on your phone.
2. Run `npm install`, then `npx expo start`, and scan the QR code.

## 4. Onboard real restaurants and riders

Restaurants and riders sign up in the app. Nobody appears to customers until you approve them, using the queries in `supabase/admin.sql`:

- Approve a restaurant after checking its details (and FSSAI licence for a real launch).
- Verify a rider after checking their ID and driving licence.
- Refunds for declined or cancelled paid orders show up there too. Issue them from the Razorpay dashboard.

## 5. Publish to the stores

`npx eas-cli@latest build --platform all`, then `npx eas-cli@latest submit`. You need a Google Play developer account and an Apple Developer account. Switch Razorpay to live keys first.

## Code map

- `App.tsx` header and routing by account type
- `src/screens/Auth.tsx` sign in and sign up
- `src/screens/Customer.tsx` restaurants, menu, cart, checkout, order tracking
- `src/screens/PayScreen.tsx` Razorpay checkout inside the app
- `src/screens/RestaurantApp.tsx` restaurant setup, live orders, menu editor
- `src/screens/RiderApp.tsx` rider jobs and earnings
- `src/hooks.ts` live order updates
- `supabase/migrations` database, security rules, order functions
- `supabase/functions` payment start, payment check, Razorpay webhook
- `supabase/tests/db-rules.test.mjs` checks the security rules and order flow (`npm i @electric-sql/pglite`, then `node supabase/tests/db-rules.test.mjs supabase/migrations/20261210000000_init.sql`)

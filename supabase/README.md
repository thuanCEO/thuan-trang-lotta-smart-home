# Supabase order storage

The storefront saves an order before showing the Zalo handoff. The browser calls
the public `create-order` Edge Function with the Supabase publishable key. The
function validates the submission and writes it using the server-side service
role key. The `orders` table has RLS enabled and grants no direct access to
anonymous or authenticated browser clients.
The function validates fields, uses an idempotency key, rejects a filled honeypot,
and limits each hashed client IP to 10 attempts per 10-minute window.

## Deploy

1. Create a Supabase project and install the Supabase CLI.
2. From the repository root, run:

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   supabase functions deploy create-order
   ```

3. Copy `.env.example` to `.env.local` for local development. Set the project
   URL and **publishable** key from Supabase Project Settings → API Keys. Add the
   same two `VITE_` variables to the Vercel project's Environment Variables,
   then redeploy.
4. Create a Resend account and verify the inbox that should receive order alerts.
   Add these secrets to Supabase Edge Functions (never to Vercel's `VITE_`
   variables or the repository):

   ```sh
   supabase secrets set RESEND_API_KEY=re_... ORDERS_NOTIFICATION_EMAIL=you@example.com ORDERS_FROM_EMAIL="Thuận Trang <onboarding@resend.dev>"
   supabase functions deploy create-order
   ```

   The Resend onboarding sender is for sending to the verified account email.
   For other recipient addresses, verify a sending domain with Resend and set
   `ORDERS_FROM_EMAIL` to an address on that domain. Email alerts contain only
   the order code and a Supabase dashboard link; customer details remain in the
   `orders` table. Orders are still saved if email delivery is unconfigured or
   fails, and the checkout reports that status so the buyer can notify the shop
   via Zalo.

Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the deployed
Edge Function. Never put the service role key in `.env.local`, Vercel frontend
variables, or any `VITE_` variable. The publishable key is intended to be
exposed in browser code.

Orders are stored with status `new`; the dashboard can be used to view them.
Product names, quantities, and prices are submitted by the storefront and are
an order snapshot for the shop to confirm, not an online payment or inventory
reservation.

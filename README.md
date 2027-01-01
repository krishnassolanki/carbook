# CarBook.club

Group car buying. Buyers of one brand in one city join a group of 10. Dealers send offers. The best offer wins.
Free for buyers in v1. Login is by phone OTP only.

## Try it now (demo mode, no setup)
```
npm install
npm run dev
```
Open http://localhost:3000. With no Supabase keys the app runs in demo mode and stores data in your browser.
Demo OTP is always `123456`.
- Any phone number: buyer
- `9000000001`: dealer (Shree Hyundai, Hyundai, Ahmedabad)
- `9000000002`: admin

Try: join a Mahindra group as a buyer, log in as admin, start quotes on the full Hyundai group, select a winner, then check the dealer and buyer views.

## Go live
1. Create a project at supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql`. It creates tables, security rules, functions, 15 cities (only Ahmedabad live) and the brands and models.
3. Authentication > Providers > Phone: enable it and connect an SMS provider (Twilio or MSG91). Without this, real OTP will not send.
4. Copy `.env.example` to `.env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. Deploy on Vercel: import the project, add the same two environment variables, deploy. Then point CarBook.club to it in Vercel > Domains.
6. Log in once with your phone, then run the SQL at the bottom of `schema.sql` to make yourself an admin. Use the same SQL to approve dealers.

## Notes
- Dealers see only counts and model mix. Buyer phone numbers are never shown to dealers.
- A city goes live by setting `cities.live = true`.
- The real Supabase path is written but has not been tested against a live project. Test it with a staging project first.

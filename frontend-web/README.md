# Shimla Orchards Website (Next.js 16 + Tailwind v4)

Customer website, fully responsive (mobile bottom tab bar, bottom-sheet modals). All content, logo, numbers, emails, social links and partner page come from **Admin → Website Content**.

## Run
```bash
cp .env.example .env.local   # set NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # production (pm2: pm2 start npm --name web -- start)
```
Backend `.env` → `CORS_ORIGINS` must include this site's origin.

| Env | Use |
|---|---|
| `NEXT_PUBLIC_API_URL` | Browser API base, e.g. `https://api.example.com/api/v1` |
| `API_URL_INTERNAL` | Server-side API base (can be `http://127.0.0.1:5000/api/v1` on same VPS) |
| `NEXT_PUBLIC_SITE_URL` | Public site URL (sitemap, robots) |
| `NEXT_PUBLIC_SOCKET_URL` | Optional; defaults to API host |

## Features
- OTP login / signup (new users add name + email), token refresh, logout, delete account
- Location access popup (GPS / search address / pincode / skip) → serviceability + store, logged to admin **Location Access**
- Home (hero, banners, categories, rails, achievements, features, reviews, partner + app CTA), shop with category filter + search, product page (variants, reviews, JSON-LD)
- Guest cart (localStorage) merged on login; cart → checkout (addresses with map search/GPS, delivery slots, coupon, quote, COD / Razorpay)
- Orders: timeline, live driver location (socket), delivery OTP, cancel, retry payment, invoice, review
- Account: profile, addresses, notifications (+ browser notifications), support tickets (realtime replies)
- Blog, CMS pages (`/p/<slug>`), FAQs, Contact (form → admin Contact Enquiries), Delivery partner page (form → admin Partner Applications)
- SEO: metadata from admin SEO, sitemap.xml, robots.txt, manifest, admin-managed redirects (`src/proxy.js`)
- Works with fallback content if the API is down

# Shimla Orchards Admin (Vite + React + Tailwind v4)

```bash
cd admin
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api/v1
npm run dev               # http://localhost:5173
npm run build             # dist/ -> Nginx static
```

Login: staff mobile (seed ADMIN_MOBILE, default 9000000001) + OTP (dev mein backend log mein).
Backend `.env` CORS_ORIGINS mein admin URL hona chahiye. White theme, sidebar permission ke hisaab se dikhta hai.

## Modules
| Section | Pages |
|---|---|
| Overview | Dashboard (today stats, sales chart 7/14/30d, top products, location stats), Reports (stock, drivers, supplier ledger, vendor settlement + CSV) |
| Orders | List (live socket `order:new` + beep + toast), detail (status flow, assign driver, cancel, delivery time, refund, invoice, distance, proof), manual COD order |
| Catalog | Categories, Products + variants, Inventory (add, price, adjust, movements, low stock) |
| Stores & Delivery | Stores (map picker), Service areas (pincodes, charges), Delivery slots |
| Procurement | Vendors, Suppliers (ledger, payment), Purchase orders (draft -> ordered -> receive), Supplier payments |
| People | Customers (addresses, location consent, orders, block), Delivery partners (earnings, payout), Staff, Roles (permission matrix) |
| Finance | Payments, Refunds (approve / Razorpay / mark done) |
| Marketing | Coupons, Banners, Push broadcast |
| Support | Tickets (chat reply, status), Reviews |
| Customer App | Onboarding screens (slides, splash, location screen, phone preview), Location access |
| Website CMS | Pages, Blogs, Blog categories, FAQs, Menus, SEO meta, Redirects |
| System | Settings (grouped, typed values), Google Maps (keys + test all APIs), Media library, Audit logs, Notifications |

Address search / map picker backend ke `/admin/maps/*` use karte hain (server key), map display ke liye Web key.
Images upload `/admin/media` (Cloudflare R2) se; R2 nahi hai to "Paste URL".

### New (phase 3)
- **Integrations / API Keys** — Razorpay, Cloudflare R2, SMTP, WhatsApp Cloud API, SMS/OTP (test buttons included)
- **Website Content** — logo & assets, contact numbers/emails, social links, app links, homepage hero, achievement numbers, features, reviews, delivery-partner page, footer & SEO
- **Partner Applications** & **Contact Enquiries** — status, notes, call/WhatsApp/email, CSV export, "Create driver account"
- `.env`: `VITE_WEB_URL` (website URL for preview links)

## Structure
```
src/api/client.js          axios + auto token refresh
src/context/AuthContext    OTP login, permissions (can)
src/components/            Layout (nav + socket), ResourcePage (generic CRUD), form (fields, maps), ui, cells
src/pages/                 har module ki file
```
Nginx: `try_files $uri /index.html;` (SPA).

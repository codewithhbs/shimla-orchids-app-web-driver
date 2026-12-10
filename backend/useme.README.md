# Shimla Orchids Backend: Use Kaise Karein

Node.js monolith: Express 5, MongoDB, Redis, BullMQ, Socket.IO.
Setup, models, seed, admin, customer aur driver APIs ready hain. Alag services folder nahi hai.

## 1. Requirements
- Node.js 22 ya naya
- Docker Desktop (MongoDB + Redis ke liye)

## 2. Install
```powershell
cd backend
npm install
copy .env.example .env
```

## 3. .env
| Key | Zaroori | Kaam |
|---|---|---|
| MONGO_URI, REDIS_URL | haan | database, cache |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET | haan, 32+ characters | tokens |
| ADMIN_MOBILE | recommended | aapka admin number |
| STORE_PINCODES | recommended | comma se alag PIN codes |
| CORS_ORIGINS | web ke liye | admin / website URL |
| BULL_BOARD_PASSWORD | queue dashboard | khali ho to dashboard band |
| R2_* | uploads | Cloudflare R2 |
| RAZORPAY_* | payments | Razorpay |
| MSG91_* | OTP SMS | MSG91 |
| GOOGLE_APPLICATION_CREDENTIALS | push | service account JSON ka path |

Secret banane ke liye:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 4. Database start
```powershell
docker compose up -d
docker compose ps
```
mongo `healthy` hone ka wait karo (replica set apne aap banta hai).

## 5. Seed
```powershell
npm run seed
```
- Saare 39 models mein data. Products sirf **Vegetables aur Fruits**.
- Dobara chalane par duplicate nahi banta (delivery slot har naye din ka banta hai).
- Pehle se maujood record update nahi hote.
- `NODE_ENV=production` mein blocked hai.

| Login | Mobile |
|---|---|
| Admin | ADMIN_MOBILE (default 9000000001) |
| Customer | 9000000002 |
| Driver | 9000000003 |

Development mein OTP server log mein dikhta hai. Staff aur driver numbers customer app mein login nahi kar sakte.
Image paths (`seed/*.webp`) placeholder hain. Apni images R2 par upload karo.
Policy pages `draft` hain. Asli content likh kar publish karo.
Prices demo hain aur **paise** mein save hote hain (4500 = Rs 45).

Database saaf karke dobara seed (saara data delete hoga):
```powershell
docker compose down -v
docker compose up -d
npm run seed
```

## 6. Run
```powershell
npm run dev          # API + Socket.IO
npm run dev:worker   # BullMQ workers, dusra terminal
```
- Health: http://localhost:5000/api/v1/health
- Queues: http://localhost:5000/admin/queues

## 7. Folder
| Folder | Kaam |
|---|---|
| controllers/admin | admin APIs |
| controllers/customer | customer app APIs |
| controllers/shared | checkout, pricing, stock reservation |
| routes/admin, routes/customer | `/api/v1/admin`, `/api/v1/customer` |
| config, middlewares, models, queues, workers, sockets, utils | setup |

## 8. Order flow
1. `PUT /customer/cart/items`
2. `POST /customer/checkout/quote`
3. `POST /customer/orders` (`cod` ya `online`)
4. Online: Razorpay checkout, phir `POST /customer/payments/verify`
5. Razorpay webhook: `/api/v1/customer/payments/webhook` (`payment.captured`, `refund.processed`)
6. Unpaid online order 15 minute baad expire hota hai (worker chalna chahiye)

Razorpay mein auto-capture on rakho.

## 9. Middleware
```js
router.post('/drivers', auth, can('drivers.create'), validate({ body: schema }), handler);
router.get('/orders', auth, allow('staff'), branchScope, handler); // req.storeFilter
router.post('/otp', limiter('otp', 5), handler);
router.post('/upload', auth, upload.single('file'), handler);
```
- Validated data `req.valid.body` mein milta hai.
- Error: `throw new ApiError(404, 'Not found')`

## 10. Queue
```js
await queues.notification.add('order', { tokens, title, body, data: { orderId } });
```
Workers: notification, sms (MSG91), order (expiry, slots, low stock, sweep), invoice (PDF).

## 11. Socket events
Connect: `io(URL, { auth: { token: accessToken } })`

| Event | Direction | Data |
|---|---|---|
| order:join / order:leave | client -> server | orderId |
| driver:location | driver -> server | { orderId, lat, lng } |
| driver:location | server -> order room | { orderId, lat, lng, at } |

Rooms: `user:<id>`, `admins:all`, `admins:<storeId>`, `order:<id>`
Service se emit:
```js
getIO().to(`order:${orderId}`).emit('order:status', { orderId, status });
```
`getIO()` sirf API process mein chalta hai.

## 12. Production (VPS)
```bash
npm ci --omit=dev
pm2 start ecosystem.config.cjs
pm2 save
```
- `.env` mein `NODE_ENV=production`
- Production mein auto indexing band hai: pehli baar `npm run init`, har update ke baad `npm run db:indexes`.
- nginx mein WebSocket headers (`Upgrade`, `Connection`) lagao.
- MongoDB aur Redis par password lagao aur public mat kholo. `docker-compose.yml` sirf local ke liye hai.

## 13. Problems
| Error | Fix |
|---|---|
| Invalid env | .env ki missing key bharo |
| ECONNREFUSED 27017 / 6379 | `docker compose up -d` |
| Transaction numbers are only allowed... | replica set chalu nahi; MONGO_URI mein `replicaSet=rs0` |
| /health 503 | response mein dekho mongo ya redis false hai |
| Push nahi aata | service account path aur worker process check karo |

## 14. Driver flow (`/api/v1/driver`)
online -> accept -> pickup (order `ready` hona chahiye) -> arrived -> deliver (`otp`, COD mein `cashCollected` paise mein)

Delivery OTP customer ko `/customer/orders/:id/track` mein `deliveryOtp` se dikhta hai.
Background location: `POST /driver/location`.

## 15. Full flow test
```powershell
npm run seed
npm run dev          # terminal 1
npm run dev:worker   # terminal 2
npm run e2e          # terminal 3
```

## 16. Settings
| Key | Kaam |
|---|---|
| driver_earning | per delivery amount (paise) |
| slot_template | roz 3 din ke slots banane ke liye |
| business_name, business_address, gstin | invoice |
| delivery_open, cod_enabled | on / off |

## 17. Live database (pehli baar)
`.env` mein `NODE_ENV=production`, `ADMIN_MOBILE`, `STORE_PINCODES` set karo.
```bash
npm ci --omit=dev
npm run init
pm2 start ecosystem.config.cjs
```
`init` indexes, admin, role, default store, service area aur settings banata hai. Demo data nahi. Live par `seed` aur `e2e` mat chalao.

## 18. Login sessions
- Refresh token har baar badalta hai: app ko naya `refreshToken` save karna hai.
- Purana refresh token dobara bheja to session khatam. App mein ek time par ek hi refresh call karo.
- `logout` current device, `logout-all` saare devices.
- Sessions Redis mein hain; Redis persistence on rakho.

## 19. GST
- Product par `hsnCode` aur `taxPercent` set karo. Seed ke HSN `07`/`08` sirf demo chapter codes hain.
- `business_state` aur address state same: CGST + SGST, alag: IGST.
- Settings: `gstin`, `delivery_tax_percent`, `delivery_hsn`, `coupon_borne_by` (`vendor` / `platform`).
- Rates, HSN aur invoice format CA se confirm karo.

## 15. Onboarding, Google Maps, Location Access (naya)
Naye models: `OnboardingSlide`, `LocationConsent`. Settings keys (group `app`): `onboarding.config`, `maps.google`.
Production mein deploy ke baad: `npm run db:indexes`. Dev mein `npm run seed` default slides + config bana deta hai.

### Customer app (public)
| Method | Path | Kaam |
|---|---|---|
| GET | /customer/app-config | onboarding slides + splash + location screen + maps client keys (5 min Redis cache) |
| POST | /customer/location-consent | Allow / Not Now log. Login ke baad token ke saath dobara bhejo to user link ho jata hai |

`location-consent` body:
```json
{ "deviceId": "install-uuid", "status": "granted|denied|blocked|skipped", "source": "onboarding|select_location|settings|checkout|home",
  "platform": "android", "appVersion": "1.0.0", "precise": true, "lat": 28.73, "lng": 77.08, "pincode": "110085", "area": "Rohini", "city": "Delhi" }
```
- "Not Now" = `skipped`, OS deny = `denied`, "Don't ask again" = `blocked`.
- deviceId: app install par ek baar UUID banao, SecureStore/AsyncStorage mein rakho.
- Server key kabhi app ko nahi jati; sirf android/ios/web keys jati hain.

### Admin
| Path | Permission |
|---|---|
| GET/POST /admin/onboarding/slides, PATCH/DELETE /:id, PUT /reorder `{ids}` | cms.read / cms.write |
| GET/PUT /admin/onboarding/config | cms.read / cms.write |
| GET/PUT /admin/maps, POST /admin/maps/test `{address}` | settings.read / settings.write |
| GET /admin/location-consents (?status&platform&source&linked=yes/no&q&from&to), /stats, /points, /export (CSV), /:id | customers.read |

Customer detail (`GET /admin/customers/:id`) ab `locationConsents` bhi deta hai.

## 16. Maps API (customer / driver / admin)
Same routes teeno jagah: `/customer/maps/*` (public, 120 req/min/IP), `/driver/maps/*` (driver token), `/admin/maps/*` (staff token).
Sab Google calls backend se server key ke saath, Redis cache `maps:*` (geocode 7 din). Maps disabled / key nahi = 503.

| Method | Path | Kaam |
|---|---|---|
| GET | /maps/autocomplete?q=&sessionToken=&lat=&lng= | Places API (New) suggestions `[{placeId, text, main, secondary, distanceMeters}]` |
| GET | /maps/place/:placeId?sessionToken= | place details -> `{address, line1, area, city, state, pincode, lat, lng}` |
| GET | /maps/geocode?address= | address -> lat/lng (getLatLng) |
| GET | /maps/reverse?lat=&lng= | lat/lng -> address + pincode |
| GET | /maps/locate?lat=&lng= | reverse geocode + serviceability `{serviceable, store, area, deliveryCharge, freeDeliveryAbove, minOrder}` |
| GET | /maps/distance?fromLat&fromLng (ya storeId)&toLat&toLng&mode=TWO_WHEELER&polyline=1 | Routes API distance/ETA, fail = haversine estimate (`source: estimate`) |

Flow (app): search box -> autocomplete (ek sessionToken uuid per search) -> place -> save address. GPS button -> locate.

Google Cloud mein enable karo: Maps SDK for Android, Maps SDK for iOS, Maps JavaScript API, Geocoding API, Places API (New), Routes API.
Server key ko VPS IP se restrict karo; app keys ko package name/bundle id se. Admin -> Google Maps -> "Test all APIs" se check karo.

## 20. Integrations / API keys (admin se manage)
Admin → **Integrations / API Keys** (sirf global admin, `settings.write`). Values DB mein `Setting` key `integrations.<name>` mein save hoti hain (public nahi). Agar admin mein blank hai to `.env` value fallback ke roop mein use hoti hai.

| Tab | Kya | .env fallback |
|---|---|---|
| Razorpay | keyId, keySecret, webhookSecret, business name, theme colour | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| Cloudflare R2 | accountId, access key, secret, public/private bucket, public URL | `R2_*` |
| SMTP | host, port, secure, user, pass, from, notify email | `SMTP_*` |
| WhatsApp Cloud API | phoneNumberId, WABA id, access token, OTP template | — |
| SMS / OTP | MSG91 authKey, templateId, OTP channel (sms / whatsapp / both) | `MSG91_*` |

- Secrets response mein masked aate hain (`••••1234`). Masked/blank bhejo to purani value rehti hai; `clear_<field>: true` se hat jaati hai.
- Har tab pe **Test** button: Razorpay/R2/SMTP connection check, SMTP/WhatsApp pe test message.
- Cache 30 sec. Save karte hi clients reset ho jaate hain, restart ki zaroorat nahi.

APIs (`/api/v1/admin`): `GET /integrations`, `GET|PUT /integrations/:name`, `POST /integrations/:name/test {to?}`

## 21. Website content (admin → Website Content)
`Setting` key `site.config`: logo/favicon/OG image, phones, support/info/careers email, WhatsApp, address, hours, social links, app links, announcement bar, hero, achievement numbers (stats), features, testimonials, delivery partner page (earnings, benefits, steps, requirements, vehicles, cities, FAQ), footer, SEO.

- Admin: `GET|PUT /admin/site-config`, `GET /admin/site-config/defaults`
- Public: `GET /customer/site-config` → site + maps + location prompt + public settings + `razorpayEnabled` (Redis 120 sec cache, save pe clear)

## 22. Enquiries (contact form + delivery partner applications)
- Public: `POST /customer/enquiries` (5 per IP limit) — `type: 'contact' | 'partner'`
- Admin: `GET /admin/enquiries?type&status&q&from&to`, `GET /admin/enquiries/stats`, `GET|PATCH|DELETE /admin/enquiries/:id`
- Naya enquiry aate hi admin ko socket `enquiry:new` + SMTP email (`notifyEmail` ya support email) + customer ko auto-reply.
- Partner application se admin mein "Create driver account" se driver form prefill hota hai.

## 23. Website ke liye
- `.env` → `CORS_ORIGINS` mein website origin add karo (jaise `https://shimlaorchards.com,http://localhost:3000`).
- Naya endpoint: `POST /customer/orders/:id/pay` — pending online order ka payment dobara (same Razorpay order).

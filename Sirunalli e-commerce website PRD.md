# Sirunalli e-commerce website PRD

Dec 16, 2026 · @Ragav

## 1. Overview

Sirunalli is a minimalist online store where a home-based maker sells authentic homemade Indian food products (pickles & preserves, snacks & savouries, and spice powders) directly to customers, with the familiar browse, cart, and checkout flow of mainstream marketplaces but a calmer, artisanal look.

**Problem.** Selling homemade products through WhatsApp and word of mouth does not scale: orders get lost, totals and delivery fees are calculated manually, and customers cannot browse or search a structured catalogue. Large marketplaces bury small makers among thousands of listings and take a commission.

**Vision.** A trusted, own-brand storefront where customers can browse curated homemade essentials, verify their accounts cleanly, and place orders in minutes on any phone or desktop.

**Goals**

- Deliver a fast, mobile-first storefront with catalogue search, category filtering, cart, and billing/checkout.
- Support reliable customer authentication via Email + Password with 6-digit Email OTP verification, password reset via Email OTP, and Google OAuth with mandatory mobile number completion.
- Keep the interface warm, calm, and uncluttered with custom square product photography and a subtle homemade/botanical background texture.
- Protect customer data, OTP flows, and order creation with PostgreSQL Row Level Security (RLS) and server-side validation.

**Success metrics (first 3 months after launch)**

| Metric | Target |
| --- | --- |
| Mobile page load (LCP) | Under 2.5 s on 4G |
| Cart-to-order conversion | Above 30% of started checkouts |
| Orders placed without manual follow-up | Above 90% |
| Repeat customers | Above 20% of buyers |
| Admin time to add a product | Under 3 minutes |

These targets are proposed defaults; the client should confirm or adjust them.

## 2. Users

Three user types use the site; the shopper on a mobile phone is the primary one.

| User | Who they are | What they need |
| --- | --- | --- |
| Shopper | Family, friends, and new customers, mostly on mobile in Tamil Nadu and across India | Browse categories, search products fast, add to cart, and place COD or UPI-on-delivery orders |
| Gift buyer | Orders for someone else, often at festival time | Simple checkout with delivery address entry and clear order confirmation |
| Owner (admin) | Client or family member managing the catalogue and orders | Manage products, stock levels, and incoming orders |

**Key user journeys**

1. **Browse & Order (Guest or Logged-in):** Shopper lands on `/` (which renders `/products`), searches or filters by category/price/stock, adds items to the cart, reviews totals on `/cart`, enters delivery details and selects Cash on Delivery or UPI on Delivery on `/checkout`, and receives an order ID confirmation.
2. **Email Signup & Verification:** New shopper registers on `/signup` (full name, email, `+91` 10-digit mobile, password), receives a 6-digit OTP via Gmail SMTP, verifies it on `/verify-email`, and logs in on `/login`.
3. **Google OAuth & Profile Completion:** Returning or new shopper clicks "Continue with Google", completes `/auth/callback`, and if no mobile number is on file, adds their `+91` mobile number on `/complete-profile`.
4. **Password Reset:** Shopper uses `/forgot-password` to request a 6-digit Email OTP, verifies the code, and sets a new password.

## 3. Scope

The current MVP foundation implements the customer-facing storefront, authentication, cart, checkout, and database schema with RLS. Payments gateway integration, courier automation, and the admin dashboard are planned for subsequent phases.

| Phase | Included |
| --- | --- |
| MVP (Implemented Core) | Catalogue (`/products` & `/`), search, category chips, sort/in-stock filter drawer, pagination, cart (`/cart`), billing & checkout (`/checkout` with COD & UPI on Delivery), `POST /api/orders` with stock deduction, Email OTP signup (`/signup`, `/verify-email`), login (`/login`), password reset (`/forgot-password`), Google OAuth + `/complete-profile`, PostgreSQL schema + RLS |
| Phase 1.5 (Pre-launch Polish) | Product detail pages (`/products/[slug]`), customer order history page, policy pages (shipping, refunds, privacy, terms), Razorpay online payments + webhooks |
| Phase 2 | Admin panel for product/order/stock management, Shiprocket courier integration, WhatsApp/SMS order updates, reviews with photos, coupons, wishlist, Tamil/English toggle |
| Out of scope | Multi-vendor marketplace, native mobile app, own delivery fleet, international shipping |

## 4. Customer-facing requirements & implemented flows

Every requirement is tagged **Implemented** (live in codebase), **P0** (must ship before full public launch), or **P1** (Phase 2).

| ID | Route / Feature | Requirement | Status / Priority |
| --- | --- | --- | --- |
| C1 | Storefront (`/`, `/products`) | Sticky `Navbar` with brand wordmark, search bar (inline on desktop, dedicated row on mobile), cart badge, and login/logout action; `CategoryChips` (`All`, `Pickles & Preserves`, `Snacks & Savouries`, `Spice Powders`); 8-item pagination (`Load more`) | Implemented |
| C2 | Search & Filter (`ProductGrid`, `FilterDrawer`) | Debounced keyword search (`ilike` on product name), slide-over `FilterDrawer` with sort (`Newest`, `Price: Low to High`, `Price: High to Low`) and `In stock only` toggle | Implemented |
| C3 | Product Card (`ProductCard`) | Square product photo, product title, `₹` formatted price, stock state (`Out of stock` when `stock <= 0`), and `Add` button | Implemented |
| C4 | Cart (`/cart`) | Persistent local cart (`useCart`) with quantity `-`/`+` steppers (capped by available stock), item removal, subtotal, delivery fee (`Free` at `₹499+`, otherwise `₹49`), total, and `Proceed to billing` CTA | Implemented |
| C5 | Checkout (`/checkout`, `POST /api/orders`) | Pre-fills `fullName` and `mobile` from `profiles` when signed in; validates delivery address (`addressLine`, `city`, `state`, 6-digit `pincode`) and payment method (`cod` Cash on Delivery or `upi` UPI on Delivery); server recomputes totals, verifies and decrements stock, creates `orders` and `order_items`, and displays order ID confirmation | Implemented |
| C6 | Sign up & Email OTP (`/signup`, `/verify-email`) | Collects full name, email, `+91` 10-digit mobile, and password (8+ chars with letter & number); rate-limited by IP and email; sends 6-digit OTP via Gmail SMTP (`10 min` expiry, max 5 attempts, `30s` resend cooldown); creates confirmed Supabase Auth user + `profiles` row on verification | Implemented |
| C7 | Login & Google OAuth (`/login`, `/auth/callback`, `/complete-profile`) | Email + password login with status banners (`?verified=1`, `?reset=1`); Google OAuth flow via `/auth/callback` that provisions `profiles` and routes users without a mobile number to `/complete-profile` | Implemented |
| C8 | Forgot Password (`/forgot-password`) | 3-step recovery flow: send 6-digit OTP to email, verify OTP (with resend cooldown), and set a new password via `reset-password` | Implemented |
| C9 | Product Detail Page (`/products/[slug]`) | Dedicated page with maker story, ingredients, shelf life, weight/variant options, and delivery estimate | P0 |
| C10 | Orders & Notifications | Customer order history page, automated email/WhatsApp order & shipping updates, and policy pages | P0 |
| C11 | Online Payments (Razorpay) | Prepaid UPI, cards, and net banking with verified webhooks and refund support | P0 |
| C12 | Reviews, Coupons, Wishlist & Language | Verified-buyer reviews, discount codes, saved wishlist, and Tamil/English toggle | P1 |

## 5. Admin panel requirements (Planned)

The admin panel will let a non-technical owner run the store daily from a phone or laptop.

| ID | Feature | Requirement | Priority |
| --- | --- | --- | --- |
| A1 | Role-based admin access | Owner and staff roles separated from customer accounts | P0 |
| A2 | Product management | Create, edit, hide, and delete products; upload images; set price, stock, category, ingredients, shelf life, and maker story | P0 |
| A3 | Stock management | Low-stock alerts and automatic "Out of stock" state at zero | P0 |
| A4 | Order fulfilment | Filter orders by status/date, update status (`placed`, `packed`, `shipped`, `delivered`, `cancelled`), and record tracking numbers | P0 |
| A5 | Shipping & Refunds | Courier booking (Shiprocket) and payment gateway refunds (Razorpay) | P1 |
| A6 | Reports & Coupons | Sales summaries, CSV export, and scheduled discount codes | P1 |

## 6. UX and visual design

The interface uses a warm, calm, minimalist aesthetic tailored for a homemade Indian food brand—familiar e-commerce patterns with generous breathing room and zero visual clutter.

**Palette & Typography (`tailwind.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`)**

| Token / Element | Specification |
| --- | --- |
| Background | `#FAF7F2` (warm cream) enhanced with a subtle homemade/botanical linen SVG texture (`public/images/bg-warm-linen.svg`) across auth pages and `/products` |
| Surface (cards/inputs) | `#FFFFFF` with thin `1px` `#E7E1D8` borders and `12px` (`rounded-xl`) corners; no heavy drop shadows |
| Foreground & Muted | `#1F1F1F` primary text, `#6B6B6B` secondary/muted text |
| Accent | `#B5573A` terracotta (`#9E492F` hover) for primary actions, active states, and focus rings |
| Semantic states | `#2E7D32` success, `#C0392B` error |
| Typography | `Inter` (`--font-inter`) for UI and body (`16px` base), `Fraunces` (`--font-fraunces`) for serif headings and brand wordmark |
| Product imagery | Clean, square (`aspect-square`) custom SVG product illustrations on warm cream/linen backgrounds stored under `public/images/products/*.svg` for all 12 catalogue items |

**Responsive requirements (360px mobile to desktop)**

- **Mobile-first (`360px` baseline):** Zero horizontal overflow (`overflow-x` clean across all pages, drawers, and grids).
- **Tap targets:** Minimum `44px × 44px` (`min-h-[44px] min-w-[44px]`) on all interactive buttons, links, search inputs, quantity steppers, and drawer controls.
- **Responsive layout scaling:**
  - `Navbar`: Single-row header on desktop (`md+`) with centered search; dedicated second-row search input on mobile (`< md`).
  - `ProductGrid`: 2-column grid on mobile (`360px+`), 3 columns on `md`, 4 columns on `lg`, with horizontally scrollable `CategoryChips` (hidden scrollbar) and slide-over `FilterDrawer`.
  - `Cart` & `Checkout`: Single-column stacked layout on mobile; 3-column (`lg:grid-cols-3`) layout with sticky/side order summary on desktop.
  - Auth pages (`/login`, `/signup`, `/verify-email`, `/forgot-password`, `/complete-profile`): Centered `max-w-[420px]` card with comfortable `px-4 py-10` outer padding.
- **Accessibility:** WCAG AA text contrast, `2px solid #B5573A` `:focus-visible` outlines, semantic landmarks, and descriptive `aria-label` attributes on icon buttons.

## 7. Tech stack and architecture

| Layer | Choice | Role in current implementation |
| --- | --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript | Server Components for initial `/products` data fetch; Client Components for interactive grid, cart, checkout, and auth forms; Route Handlers for `/api/auth/*` and `/api/orders` |
| Styling | Tailwind CSS 3.4 | Design tokens (`#FAF7F2`, `#1F1F1F`, `#B5573A`, `#E7E1D8`), `Inter` & `Fraunces` via `next/font/google`, responsive utilities |
| Forms & Validation | `react-hook-form` + `zod` | Shared client and server validation schemas for auth and checkout |
| Database & Auth | Supabase (PostgreSQL + `@supabase/ssr` + `@supabase/supabase-js`) | Cookie-based SSR/client sessions, Google OAuth, admin client (`SUPABASE_SERVICE_ROLE_KEY`) for OTP and order transactions, PostgreSQL RLS |
| Email OTP | Nodemailer + Gmail SMTP (`GMAIL_USER`, `GMAIL_APP_PASSWORD`) | Sends 6-digit signup verification and password-reset OTP emails |
| Icons & Assets | `lucide-react` + local `public/images/` | Minimalist UI icons and static warm linen background + custom product photography |

**Environment configuration (`.env.example`)**

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL` (for OAuth redirect URLs)
- `GMAIL_USER`, `GMAIL_APP_PASSWORD` (Gmail SMTP for Email OTP)
- `OTP_SECRET` (HMAC secret for hashing OTPs and encrypting pending signup payloads in PostgreSQL)

## 8. Data model and Row Level Security (`supabase/schema.sql`)

Seven PostgreSQL tables power the current implementation, with RLS enabled on every table.

| Table | Key columns | Access & RLS Policy |
| --- | --- | --- |
| `profiles` | `id` (FK `auth.users`), `full_name`, `email`, `mobile` (unique), `created_at` | `authenticated` users can `select`, `insert`, and `update` only where `auth.uid() = id` |
| `categories` | `id`, `name`, `slug` (unique) | Publicly readable (`select` for `anon`, `authenticated`) |
| `products` | `id`, `name`, `slug` (unique), `price`, `image_url`, `stock`, `category_id` (FK `categories`), `created_at` | Publicly readable (`select` for `anon`, `authenticated`); indexed on `category_id` and `created_at desc` |
| `otp_codes` | `id`, `email`, `purpose` (`signup` \| `reset`), `otp_hash`, `attempts`, `max_attempts`, `used`, `payload` (`jsonb`), `expires_at`, `last_sent_at` | RLS enabled, no public policies (accessed server-only via `service_role`) |
| `rate_limits` | `key` (PK), `count`, `window_start` | RLS enabled, no public policies (accessed server-only via `service_role`) |
| `orders` | `id`, `user_id` (nullable FK `auth.users`), `full_name`, `mobile`, `address_line`, `city`, `state`, `pincode`, `payment_method` (`cod` \| `upi`), `subtotal`, `delivery_fee`, `total`, `status`, `created_at` | `authenticated` users can `select` only where `auth.uid() = user_id`; inserts performed server-side in `POST /api/orders` via `service_role` |
| `order_items` | `id`, `order_id` (FK `orders`), `product_id` (FK `products`), `product_name`, `unit_price`, `quantity` | `authenticated` users can `select` only items belonging to their own orders; inserts performed server-side |

**Seed catalogue (`supabase/seed.sql`)**

- 3 categories: `Pickles & Preserves`, `Snacks & Savouries`, `Spice Powders`.
- 12 homemade products with square custom SVG product illustrations under `/images/products/*.svg` (including one out-of-stock item, `Garlic & Ginger Thokku`, to exercise out-of-stock UI).

## 9. Non-functional requirements and compliance

| Area | Requirement |
| --- | --- |
| Performance | Largest Contentful Paint under 2.5 s on 4G; server-rendered initial catalogue (`PAGE_SIZE = 8`); lazy-loaded product images |
| Responsiveness | Clean layout from `360px` mobile viewports to desktop with no horizontal overflow and `44px+` tap targets |
| Security | PostgreSQL RLS on all tables; `OTP_SECRET`-hashed OTPs with 10-minute expiry and 5-attempt cap; IP and email rate limiting on auth endpoints; server-side price/total calculation and stock checks on `POST /api/orders` |
| Accessibility | WCAG AA contrast (`#1F1F1F` on `#FAF7F2`/`#FFFFFF`), keyboard navigation with visible focus rings, `alt` text on all product images |
| Privacy | Collect only name, email, `+91` mobile number, and delivery address when placing an order |

**Compliance checklist for the client**

- [ ] Business registration and bank account (required before enabling Razorpay settlements)
- [ ] GST registration and invoice format, if applicable
- [ ] FSSAI licence and label details for homemade food items
- [ ] Shipping, returns/refunds, privacy, and terms pages published before payment gateway review
- [ ] Custom domain name and dedicated business email

## 10. Risks and open questions

**Risks**

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Gmail SMTP daily sending limits or credential expiry | Signup/reset OTP emails fail | Monitor delivery; migrate to a dedicated transactional email provider (e.g. Resend/Postmark) before high traffic |
| Concurrent checkout on low-stock items | Overselling if two orders check stock simultaneously | Move stock decrement in `POST /api/orders` into an atomic PostgreSQL RPC/transaction |
| Payment gateway approval delayed by missing policy pages | Prepaid launch slips | Publish shipping, refund, privacy, and terms pages early |
| Shipping cost variance for jars and fragile items | Lower margin or abandoned carts | Validate parcel weights and review the `₹499` free-delivery threshold |

**Open questions for the client**

- [ ] Are there additional products, weight variants (e.g. 250 g / 500 g), or batch dates to add beyond the 12 initial items?
- [ ] What are the FSSAI licence number and GST details to display on invoices and footers?
- [ ] Should delivery cover Tamil Nadu only or all of India, and does the `₹49` / free-at-`₹499` delivery rule match actual courier costs?
- [ ] When should Razorpay online payments and the owner admin panel be prioritized for launch?

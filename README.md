<div align="center">

<img src="./public/images/readme-banner.svg" alt="Sirunalli — Homemade Essentials" width="100%" />

<br />

**A calm, mobile-first storefront for authentic homemade Indian food — pickles, snacks and spice powders, sold direct by the maker.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-sirunalli.vercel.app-B5573A?style=for-the-badge&logo=vercel&logoColor=white)](https://sirunalli.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-2E7D32?style=for-the-badge)](./LICENSE)

</div>

---

## ✨ What is Sirunalli?

Sirunalli replaces the "DM us on WhatsApp" order flow with a **real storefront**: a structured catalogue you can search and filter, a persistent cart, server-verified checkout, and a proper account system — wrapped in a warm, uncluttered design that feels homemade rather than corporate.

Built as a production-grade MVP: catalogue, cart, checkout, authentication, and an owner admin panel on top of a hardened PostgreSQL schema with Row Level Security.

> **Status:** Core storefront + auth + admin panel implemented · Online payments and courier automation on the roadmap.

---

## 🍯 Feature highlights

<table>
<tr>
<td width="50%" valign="top">

### 🛍️ Storefront
- Sticky navbar with inline search, cart badge and auth state
- Category chips: **Pickles & Preserves**, **Snacks & Savouries**, **Spice Powders**
- Debounced keyword search, sort by newest / price, in-stock-only filter
- Slide-over filter drawer, 8-item pagination, skeleton loading states
- Responsive 2 → 3 → 4 column grid from `360px` up

</td>
<td width="50%" valign="top">

### 🧺 Cart & Checkout
- Local persistent cart with stock-capped quantity steppers
- Free delivery at **₹499+**, otherwise **₹49**
- Pre-filled name & mobile for signed-in customers
- **Cash on Delivery** or **UPI on Delivery**
- Server recomputes totals, verifies and decrements stock atomically per order

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🔐 Authentication
- Email + password signup with **6-digit email OTP** verification
- OTPs are HMAC-hashed, expire in 10 minutes, 5-attempt cap, 30s resend cooldown
- IP **and** email rate limiting on every auth endpoint
- **Google OAuth** with mandatory `+91` mobile completion
- 3-step password reset via email OTP

</td>
<td width="50%" valign="top">

### 🧑‍🍳 Admin panel
- Password-protected `/admin` with optional `ADMIN_EMAIL` allow-list
- Create, edit, delete products & categories with auto-slugging
- Live stock and price editing
- Order management: filter by status, move through `placed → packed → shipped → delivered / cancelled`
- Catalogue cache revalidation after every mutation

</td>
</tr>
</table>

---

## 🧱 Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| **Framework** | Next.js 15 (App Router) + React 19 | Server Components for the initial catalogue fetch, Client Components for interactive grid/cart/forms |
| **Language** | TypeScript 5.7 | End-to-end type safety, shared types from `src/types` |
| **Styling** | Tailwind CSS 3.4 | Brand design tokens, mobile-first responsive utilities |
| **Fonts** | `Inter` + `Fraunces` via `next/font` | Clean UI sans paired with an artisanal serif wordmark |
| **Database & Auth** | Supabase (PostgreSQL, `@supabase/ssr`) | Cookie-based SSR sessions, Google OAuth, RLS on every table |
| **Validation** | `zod` + `react-hook-form` | One schema shared by client forms and API route handlers |
| **Email** | Nodemailer + Gmail SMTP | 6-digit OTP delivery for signup and password reset |
| **Icons** | `lucide-react` | Lightweight, consistent line icons |
| **Deploy** | Vercel | Zero-config Next.js hosting |

---

## 🚀 Getting started

### 1. Clone & install

```bash
git clone https://github.com/RagavU1430/Delivery-Site.git
cd Delivery-Site
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for OTP + order transactions |
| `NEXT_PUBLIC_APP_URL` | Base URL used for OAuth redirects |
| `GMAIL_USER` | Gmail address used to send OTP mail |
| `GMAIL_APP_PASSWORD` | 16-character Google App Password |
| `OTP_SECRET` | 32+ char secret for hashing OTPs and encrypting pending signups |
| `ADMIN_EMAIL` | *(optional)* Restrict `/api/admin/*` to one account |

### 3. Set up the database

In the Supabase SQL editor, run:

```sql
-- 1. Tables, indexes and Row Level Security policies
supabase/schema.sql

-- 2. Categories + 12 seeded homemade products
supabase/seed.sql
```

Then enable **Email** and **Google** providers under *Authentication → Providers* in Supabase, and add `http://localhost:3000/auth/callback` to the allowed redirect URLs.

### 4. Run it

```bash
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint     # eslint
npm run typecheck # tsc --noEmit
```

---

## 🗂️ Project structure

```
.
├── public/images/            # Linen background + 12 SVG product illustrations
├── supabase/
│   ├── schema.sql            # Tables, indexes, RLS policies
│   └── seed.sql              # 3 categories, 12 products
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/        # Protected product, category & order CRUD
│   │   │   ├── auth/         # signup · verify-otp · resend-otp · reset-password
│   │   │   └── orders/       # Server-verified order creation
│   │   ├── admin/            # Owner dashboard
│   │   ├── products/ cart/ checkout/          # Shopping flow
│   │   ├── login/ signup/ verify-email/       # Auth screens
│   │   ├── forgot-password/ complete-profile/ # Recovery & OAuth completion
│   │   └── layout.tsx page.tsx globals.css
│   ├── components/
│   │   ├── layout/           # Navbar, admin shortcut
│   │   ├── products/         # Grid, card, chips, filter drawer, skeletons
│   │   └── ui/               # Button, Input, OtpInput, GoogleButton, SlideToPay
│   ├── lib/
│   │   ├── cart/             # Persistent cart store
│   │   ├── supabase/         # Browser, server & admin clients
│   │   ├── utils/            # crypto, email, formatting, rate limiting
│   │   └── validations/      # Shared zod schemas
│   └── types/database.ts     # Generated table types
└── tailwind.config.ts        # Brand tokens & typography scale
```

---

## 🔌 API routes

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Validate details, issue hashed signup OTP |
| `POST` | `/api/auth/verify-otp` | Verify code, create confirmed user + profile |
| `POST` | `/api/auth/resend-otp` | Re-issue OTP after cooldown |
| `POST` | `/api/auth/forgot-password` | Start password reset flow |
| `POST` | `/api/auth/reset-password` | Verify reset OTP and set new password |
| `GET` | `/api/products` | Public catalogue query (search, sort, filter) |
| `POST` | `/api/orders` | Validate, price, verify stock and create order |
| `GET/POST` | `/api/admin/products` | List / create products |
| `PATCH/DELETE` | `/api/admin/products/[id]` | Update / delete a product |
| `GET/POST` | `/api/admin/categories` | List / create categories |
| `GET` | `/api/admin/orders` | List orders with status filter |
| `PATCH` | `/api/admin/orders/[id]` | Advance order status |

---

## 🗄️ Data model

Every table has **Row Level Security enabled**.

| Table | Purpose | Access |
| --- | --- | --- |
| `profiles` | Customer name, email, unique mobile | Owner-only `select` / `insert` / `update` |
| `categories` | Store taxonomy | Public read |
| `products` | Catalogue with price & stock | Public read, admin write |
| `otp_codes` | Hashed OTPs, attempts, encrypted payloads | Service-role only |
| `rate_limits` | Sliding-window counters | Service-role only |
| `orders` | Billing, totals, payment method, status | Customer reads own orders |
| `order_items` | Line items with price snapshot | Customer reads own order items |

---

## 🎨 Design system

| Token | Value | Use |
| --- | --- | --- |
| Background | `#FAF7F2` | Warm cream canvas + botanical linen texture |
| Surface | `#FFFFFF` | Cards and inputs with `#E7E1D8` hairlines |
| Foreground | `#1F1F1F` | Primary text |
| Muted | `#6B6B6B` | Secondary text |
| Accent | `#B5573A` | Terracotta CTAs, focus rings, active states |
| Success / Error | `#2E7D32` / `#C0392B` | Semantic feedback |

Accessibility is treated as a requirement, not a polish step: WCAG AA contrast, visible `2px` focus outlines, semantic landmarks, `aria-label`s on icon buttons, and **44×44px minimum tap targets** throughout.

---

## 🛡️ Security notes

- All OTPs are HMAC-hashed with `OTP_SECRET` — plaintext codes never touch the database.
- Prices and totals are **never trusted from the client**; `/api/orders` re-reads products and recomputes everything server-side.
- Auth endpoints are rate-limited by both IP and email address.
- Service-role keys are used only in server route handlers, never shipped to the browser.
- Admin routes require an authenticated session plus an optional email allow-list.

---

## 🗺️ Roadmap

- [x] Catalogue, search, filters, pagination
- [x] Persistent cart with delivery-fee logic
- [x] Checkout with COD / UPI-on-delivery + stock deduction
- [x] Email OTP signup, password reset, Google OAuth
- [x] Admin panel for products, categories and orders
- [ ] Product detail pages with maker story & variants
- [ ] Customer order history + policy pages
- [ ] Razorpay online payments with verified webhooks
- [ ] Shiprocket courier integration & tracking
- [ ] Reviews, coupons, wishlist, Tamil/English toggle

---

## 🤝 Contributing

Contributions are welcome. Fork the repo, create a feature branch, and open a pull request:

```bash
git checkout -b feature/your-feature
npm run typecheck && npm run lint
git commit -m "feat: describe your change"
git push origin feature/your-feature
```

Please keep changes consistent with the existing design tokens and mobile-first conventions.

---

## 📄 License

Released under the [MIT License](./LICENSE).

<div align="center">

**Made with care for a home kitchen in Tamil Nadu.**

<sub>Sirunalli · homemade pickles, snacks & spice powders</sub>

</div>

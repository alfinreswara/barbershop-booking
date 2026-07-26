# JEONG Barbershop — Booking App

Full-stack barbershop booking application built with **Next.js 16 (App Router)**, **Supabase**, **Tailwind CSS v4**, and **shadcn/ui**.

## 🚀 Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Database:** Supabase (PostgreSQL + Auth + RLS)
- **Styling:** Tailwind CSS v4 + shadcn/ui
- **Notifications:** WhatsApp (Fonnte), Email (Resend), n8n Webhooks
- **Auth:** Email/Password + Google OAuth

## 📋 Features

### Customer
- Landing page with brand showcase
- Service catalog with category filter
- Barber profiles with ratings & specialties
- 4-step booking wizard (multi-service, any barber, calendar, time slots)
- Customer dashboard (upcoming/history, cancel, reschedule, review)
- Profile editing

### Barber
- Today's schedule with status updates (Start → Complete)
- Time-off management
- Quick stats (bookings, revenue, rating)

### Admin
- Dashboard with key stats & recent bookings
- Booking management with status flow & filters
- Service CRUD (create, edit, activate/deactivate)
- Barber CRUD
- Customer list with search & booking stats
- Revenue reports (daily/weekly/monthly) with chart
- Top services & barbers analytics
- Review moderation (visibility toggle)
- Shop settings (name, address, schedule, buffer time)
- CSV export

## 🛠 Setup

### 1. Clone & Install

```bash
git clone <repo>
cd barbershop-booking
bun install    # or npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
cp .env.example .env.local
```

Required:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key

Optional (for notifications) — each channel is skipped unless **all** of its
variables are set:
- WhatsApp: `FONNTE_API_TOKEN`
- Email: `RESEND_API_KEY` **and** `NOTIFICATION_FROM_EMAIL`
- n8n: `N8N_WEBHOOK_URL` **and** `N8N_WEBHOOK_SECRET` (the secret is required so
  the webhook is never posted unauthenticated)

All variables are validated on first use by `src/lib/env.ts`; a missing or
malformed value fails with a named error instead of a runtime `undefined`.

### 3. Database Setup

Run the migrations on your Supabase project, in order:

1. `supabase/migrations/001_initial_schema.sql` — tables, indexes, RLS policies,
   and triggers. The only seeded row is `shop_settings`; **no services or
   barbers are created**, so `/services` and `/barbers` render empty until you
   add them via `/admin/services` and `/admin/barbers`.
2. `supabase/migrations/002_prevent_booking_overlap.sql` — replaces the weak
   exact-start-time unique index with a `btree_gist` EXCLUDE constraint that
   rejects **any** overlapping active booking for the same barber.
3. `supabase/migrations/003_fix_rls_recursion.sql` — required. The admin
   policies in 001 check the caller's role by selecting from `public.users`,
   which on `users` itself recurses forever; Postgres then fails **every**
   query, including anonymous reads. This routes the check through a
   `SECURITY DEFINER` helper (`public.is_admin()`).

For a fresh project you can paste `supabase/FULL_MIGRATE.sql` into the SQL
Editor instead — it is a generated concatenation of all three files.

### 4. Supabase Auth Config

In Supabase Dashboard → Authentication:
- Enable Email/Password provider
- (Optional) Enable Google OAuth provider
- Set redirect URL: `https://yourdomain.com/api/auth/callback`

### 5. Run Development

```bash
bun dev    # or npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 6. Build & Deploy

```bash
bun run build
bun start
```

Deploy to Vercel, Railway, or any Node.js host.

## 📁 Project Structure

```
src/
├── app/
│   ├── page.tsx                 # Landing page
│   ├── services/                # Services catalog
│   ├── barbers/                 # Barber profiles
│   ├── auth/                    # Login, Register, Reset Password
│   ├── book/                    # 4-step booking wizard + success
│   ├── dashboard/               # Customer dashboard + profile
│   ├── barber/                  # Barber dashboard
│   ├── admin/                   # Admin dashboard + sub-pages
│   └── api/                     # All API routes
├── components/
│   ├── Navbar.tsx               # Responsive navigation
│   ├── Footer.tsx               # Site footer
│   └── ui/                      # shadcn/ui components
├── lib/
│   ├── supabase/                # Client, server, middleware
│   ├── validation/              # Zod schemas + ValidationError
│   ├── db/locks.ts              # Booking overlap pre-checks
│   ├── env.ts                   # Validated env access (server-only)
│   ├── error-handler.ts         # Single source of API response shapes
│   ├── rate-limit.ts            # Best-effort in-memory limiter
│   ├── notifications.ts         # WhatsApp, Email, n8n, logging
│   ├── api-helpers.ts           # Auth guards + response helpers
│   └── api-client.ts            # Client-side API fetch + formatters
├── hooks/                       # useAuth hook
├── contexts/                    # AuthContext provider
├── types/                       # TypeScript types
└── proxy.ts                     # Route protection + rate limiting
```

> Next.js 16 renamed the middleware entrypoint: route protection lives in
> `src/proxy.ts` (exporting `proxy`), not `src/middleware.ts`.

## ⚠️ Known limitations

- **Rate limiting is per-process.** `src/lib/rate-limit.ts` keeps counters in
  memory, so on Vercel or any autoscaled host the effective limit is
  `limit × instanceCount` and resets on cold start. Back it with Redis/Upstash
  or platform edge rate limiting before relying on it as a control.
- **Auto-assign barber is not implemented** on `POST /api/bookings`; sending
  `barber_id: "any"` returns a 400. The booking wizard resolves a concrete
  barber client-side before submitting.

## 📊 Database Schema

10 tables: `users`, `barbers`, `services`, `bookings`, `booking_services`, `reviews`, `barber_schedules`, `barber_time_off`, `notification_logs`, `shop_settings`

Full schema with RLS policies in `supabase/migrations/001_initial_schema.sql`.

## 🔐 Role-Based Access

| Route | Access |
|-------|--------|
| `/` `/services` `/barbers` | Public |
| `/book` `/dashboard` | Customer (authenticated) |
| `/barber` | Barber role |
| `/admin/*` | Admin role |

## License

Private — All rights reserved.

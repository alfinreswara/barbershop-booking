# JEONG Barbershop — Booking App

Full-stack barbershop booking application built with **Next.js 14+ (App Router)**, **Supabase**, **Tailwind CSS**, and **shadcn/ui**.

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

Optional (for notifications):
- `FONNTE_API_TOKEN` — Fonnte.com API token for WhatsApp
- `RESEND_API_KEY` — Resend.com API key for email
- `NOTIFICATION_FROM_EMAIL` — From email for Resend
- `N8N_WEBHOOK_URL` — n8n webhook endpoint
- `N8N_WEBHOOK_SECRET` — Secret for n8n webhook auth

### 3. Database Setup

Run the migration on your Supabase project:

```sql
-- Copy content of supabase/migrations/001_initial_schema.sql
-- and run it in Supabase SQL Editor
```

This creates all tables, indexes, RLS policies, triggers, and seed data.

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
│   ├── notifications.ts         # WhatsApp, Email, n8n, logging
│   ├── api-helpers.ts           # Server-side utilities
│   └── api-client.ts            # Client-side API fetch + formatters
├── hooks/                       # useAuth hook
├── contexts/                    # AuthContext provider
├── types/                       # TypeScript types
└── middleware.ts                # Route protection
```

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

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

Also:
- `NEXT_PUBLIC_APP_URL` — absolute base for links inside notifications
- `CRON_SECRET` — bearer token guarding `/api/cron/reminders`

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

4. `supabase/migrations/004_restrict_user_self_update.sql` — required. RLS is
   row-level, so the "update own profile" policy let any signed-in user write
   **any** column on their own row, including `role`. Column-level grants
   narrow self-service writes to `full_name`, `phone` and `avatar_url`.

5. `supabase/migrations/005_image_storage.sql` — creates the public `images`
   bucket used by uploads. It grants **no** client write policy: everything
   goes through `POST /api/uploads`, which checks the caller, the MIME type and
   the size, then writes with the service-role key.

For a fresh project you can paste `supabase/FULL_MIGRATE.sql` into the SQL
Editor instead — it is a generated concatenation of all five files.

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

### 6. Tests

```bash
bun run test        # or npm test
bun run test:watch
```

Vitest, `tests/`, no database required — the Supabase client is stubbed. The
suite deliberately concentrates on the logic that has actually shipped bugs:
opening-hours enforcement, slot time construction, the rate limiter's window
and eviction, error-to-status mapping, and the schemas that keep privileged
fields out of self-service updates.

### 7. Build & Deploy

```bash
bun run build
bun start
```

Deploy to Vercel, Railway, or any Node.js host.

#### Production checklist

Every item here has bitten this project at least once, or fails silently.

- [ ] **Set the env vars on the host — do this first.** `.env.local` is not
      deployed. Without `NEXT_PUBLIC_SUPABASE_URL` and
      `NEXT_PUBLIC_SUPABASE_ANON_KEY` the **build fails**, not just the app:
      pages are prerendered, and prerendering constructs the Supabase client.
      Missing notification keys are harmless by comparison — that channel is
      simply skipped.
- [ ] **`NEXT_PUBLIC_APP_URL` = the real origin.** Password-reset links are
      built from it. It falls back to the request origin rather than localhost,
      but set it explicitly if the app sits behind a proxy.
- [ ] **`CRON_SECRET`** — reminders return 503 until it is set, in both the app
      and the platform's cron config. Closed by default, never open.
- [ ] **Supabase → Authentication → URL Configuration**: add
      `https://yourdomain.com/api/auth/callback`. Google sign-in and password
      reset fail without it.
- [ ] **Run all five migrations** on the production project if it is not the
      one used in development. `FULL_MIGRATE.sql` does them in one paste.
- [ ] **Do not run `supabase/seed.sql`** in production — it inserts demo
      barbers and services. Add the real ones through `/admin`.
- [ ] **Verify the sending domain in Resend** and point
      `NOTIFICATION_FROM_EMAIL` at it. `onboarding@resend.dev` only delivers to
      the Resend account owner, so customer email silently fails.
- [ ] **Make the first admin by hand**: register through the UI, then
      `UPDATE public.users SET role = 'admin' WHERE email = '...';`
      Registration always creates a `customer`, and nothing in the UI grants
      the admin role.
- [ ] **Schedule the reminder endpoint** from n8n or an external cron service
      (see Reminders). Vercel Hobby cannot run it hourly.
- [ ] **Vercel Hobby is not licensed for commercial use.**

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
│   ├── db/availability.ts       # Opening hours / schedule / time-off checks
│   ├── barber-account.ts        # Links a login account to a barber row
│   ├── uploads.ts               # Image upload rules (types, size, paths)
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

tests/                           # Vitest unit tests (no database needed)
```

> Next.js 16 renamed the middleware entrypoint: route protection lives in
> `src/proxy.ts` (exporting `proxy`), not `src/middleware.ts`.

## 👤 Giving a barber access to /barber

`/barber` finds the signed-in barber through `barbers.user_id`, so a barber row
with no linked account has no dashboard. To connect one:

1. The barber registers normally at `/auth/register`.
2. An admin opens **Admin → Barber → Edit** and fills **Email akun barber**.

Linking promotes that account from `customer` to `barber`; clearing the field
unlinks it and drops the role back to `customer`. One account per barber —
reusing an account is rejected with `ACCOUNT_ALREADY_LINKED`. Admins who also
cut hair keep their `admin` role when linked.

## 🖼 Image uploads

`POST /api/uploads` (multipart: `file`, `kind` = `barber` | `service` |
`avatar`) stores an image and returns its public URL. The caller then saves
that URL on the record through the record's own endpoint.

Admins may upload `barber` and `service` images; any signed-in user may upload
their own `avatar`. JPEG, PNG and WebP only, 2 MiB max — the extension comes
from the detected MIME type, never from the uploaded filename, so nothing
scriptable lands in a public bucket. The URL field stays editable alongside the
picker, since externally hosted images were the only option before.

Replacing or clearing an image deletes the old object, but only when the URL
points at this bucket — records may still hold externally hosted URLs from
before uploads existed, and those are never ours to delete. The delete runs
after the record is saved and is best-effort: a failure leaves an orphan, which
is waste, not breakage.

## ⏰ Reminders

`GET /api/cron/reminders` sends 24-hour and 2-hour reminders. It needs to be
called **hourly** — each run covers a one-hour window, so a longer interval
silently skips the bookings that fall between runs. Already-sent reminders are
detected via `notification_logs`, so a retried or duplicated run will not
message anyone twice.

There is deliberately no `vercel.json`. Vercel's Hobby plan caps cron jobs at
once per day and **rejects a more frequent schedule at deploy time**, failing
the build — which is exactly what happened when an hourly `vercel.json` was
committed here. Schedule it from outside instead:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://yourdomain.com/api/cron/reminders
```

- **n8n** — a Schedule trigger every hour, which fits if you already run n8n.
- **cron-job.org** or any external cron service — free, no plan change.
- **Vercel Pro** — then add back:
  `{"crons":[{"path":"/api/cron/reminders","schedule":"0 * * * *"}]}`

The endpoint requires `Authorization: Bearer $CRON_SECRET`. With no secret
configured it returns 503 rather than running unauthenticated.

## 🕐 Opening hours are enforced server-side

`src/lib/db/availability.ts` checks every booking and reschedule against shop
hours, the barber's weekly schedule, and time off — rejecting with
`SHOP_CLOSED`, `OUTSIDE_SHOP_HOURS`, `BARBER_NOT_WORKING`,
`OUTSIDE_BARBER_HOURS`, or `BARBER_TIME_OFF`. The slot list is a convenience;
this is the authority.

Wall-clock times assume **WIB (+07:00)**, matching how slots are generated.
Indonesia has no DST so the fixed offset is exact — a shop in a DST-observing
zone needs a real timezone conversion in `SHOP_UTC_OFFSET_MINUTES`.

## ⚠️ Known limitations

- **Rate limiting is per-process.** `src/lib/rate-limit.ts` keeps counters in
  memory, so on Vercel or any autoscaled host the effective limit is
  `limit × instanceCount` and resets on cold start. Back it with Redis/Upstash
  or platform edge rate limiting before relying on it as a control.
- **`barber_time_off` has no admin RLS policy.** The staff endpoints use the
  service-role client and enforce ownership in code; anything reading that
  table through the request-scoped client will see an empty list as an admin.
- **No payment integration.** The flow assumes payment happens in the shop.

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

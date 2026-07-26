# Barbershop Booking - Full Next.js + Supabase Project

## Tech Stack
- Next.js 16 (App Router)
- TypeScript 5+
- Tailwind CSS v4
- shadcn/ui
- Supabase (Auth, Database, Realtime, Storage)
- n8n webhooks
- WhatsApp (Fonnte API)

## Tasks

### Phase 1: Project Setup
- [x] Initialize Next.js 16 project
- [x] Configure Tailwind + shadcn/ui
- [x] Set up Supabase client
- [x] Environment variables template
- [x] Database migrations (SQL)

### Phase 2: Auth
- [x] Supabase Auth setup (email + Google OAuth)
- [x] Middleware for protected routes (updated to Next.js 16 proxy convention)
- [x] Role-based access (customer, barber, admin)
- [x] Forgot password flow

### Phase 3: API Routes
- [x] /api/auth/* (register, login, logout, forgot-password, reset-password)
- [x] /api/services (CRUD)
- [x] /api/barbers (CRUD + schedule + time-off)
- [x] /api/slots/available
- [x] /api/bookings (CRUD + status + cancel + reschedule)
- [x] /api/reviews (create, list, visibility)
- [x] /api/admin/* (dashboard, reports, customers, settings, export)
- [x] /api/webhooks/n8n

### Phase 4: Frontend Pages - Customer
- [x] Landing Page /
- [x] Services /services
- [x] Barbers /barbers
- [x] Booking Flow /book (4-step wizard)
- [x] Booking Success /book/success
- [x] Login /auth/login
- [x] Register /auth/register
- [x] Customer Dashboard /dashboard
- [x] Profile /dashboard/profile

### Phase 5: Frontend Pages - Admin
- [x] Admin Dashboard /admin
- [x] Booking List /admin/bookings
- [x] Barber Management /admin/barbers
- [x] Service Management /admin/services
- [x] Customer List /admin/customers
- [x] Reports /admin/reports
- [x] Settings /admin/settings

### Phase 6: Frontend Pages - Barber
- [x] Today's Schedule /barber
- [x] Time Off — a tab inside /barber, not a separate /barber/time-off route
- [x] Link a barber to a login account (Admin → Barber → Email akun barber)

### Phase 7: Integrations
- [x] n8n webhook endpoints
- [x] WhatsApp notification helper
- [x] Email notification helper
- [x] Both channels wired into create / cancel / reschedule / complete
- [x] Scheduled reminders (H-1 and 2 hours) via /api/cron/reminders
- [x] Automated tests (Vitest, `bun run test`)
- [x] Image uploads (Supabase Storage, via /api/uploads)
- [ ] Payment integration

### Phase 8: Package & Deliver
- [x] README with deploy instructions
- [x] .env.example
- [ ] Package as .tar.gz
- [ ] Upload to Slack

-- COMBINED MIGRATION for Supabase SQL Editor — convenience copy only.
--
-- GENERATED from, and must stay in sync with:
--   supabase/migrations/001_initial_schema.sql
--   supabase/migrations/002_prevent_booking_overlap.sql
--   supabase/migrations/003_fix_rls_recursion.sql
--   supabase/migrations/004_restrict_user_self_update.sql
--   supabase/migrations/005_image_storage.sql
-- Edit those files, then regenerate this one. Do not edit here directly.
--
-- Regenerate with:
--   cat supabase/migrations/*.sql > supabase/FULL_MIGRATE.sql
--   (then re-add this header and the VERIFY block at the bottom)
--
-- Run this entire file once in SQL Editor on a fresh project.

-- =============================================
-- Barbershop Booking Application - Initial Schema
-- =============================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================
-- 1. Users table (extends Supabase Auth)
-- =============================================
CREATE TABLE public.users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id       UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email         VARCHAR(255) UNIQUE NOT NULL,
  phone         VARCHAR(20),
  full_name     VARCHAR(100) NOT NULL,
  avatar_url    TEXT,
  role          VARCHAR(20) NOT NULL DEFAULT 'customer'
                CHECK (role IN ('customer', 'barber', 'admin')),
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 2. Barbers table
-- =============================================
CREATE TABLE public.barbers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.users(id) ON DELETE SET NULL,
  name          VARCHAR(100) NOT NULL,
  bio           TEXT,
  specialities  TEXT[] DEFAULT '{}',
  photo_url     TEXT,
  is_active     BOOLEAN DEFAULT TRUE,
  avg_rating    NUMERIC(3,2) DEFAULT 0,
  total_reviews INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 3. Barber schedules (weekly)
-- =============================================
CREATE TABLE public.barber_schedules (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id     UUID NOT NULL REFERENCES public.barbers(id) ON DELETE CASCADE,
  day_of_week   SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time    TIME NOT NULL,
  end_time      TIME NOT NULL,
  is_working    BOOLEAN DEFAULT TRUE,
  UNIQUE (barber_id, day_of_week)
);

-- =============================================
-- 4. Barber time off
-- =============================================
CREATE TABLE public.barber_time_off (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id     UUID NOT NULL REFERENCES public.barbers(id) ON DELETE CASCADE,
  date          DATE NOT NULL,
  reason        TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 5. Services
-- =============================================
CREATE TABLE public.services (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  description   TEXT,
  price         NUMERIC(12,2) NOT NULL,
  duration_min  SMALLINT NOT NULL,
  category      VARCHAR(50),
  image_url     TEXT,
  is_active     BOOLEAN DEFAULT TRUE,
  sort_order    SMALLINT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 6. Shop settings (single row)
-- =============================================
CREATE TABLE public.shop_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_name       VARCHAR(100) NOT NULL,
  address         TEXT,
  phone           VARCHAR(20),
  email           VARCHAR(255),
  logo_url        TEXT,
  buffer_time_min SMALLINT DEFAULT 10,
  mon_open        TIME DEFAULT '09:00', mon_close TIME DEFAULT '21:00', mon_is_open BOOLEAN DEFAULT TRUE,
  tue_open        TIME DEFAULT '09:00', tue_close TIME DEFAULT '21:00', tue_is_open BOOLEAN DEFAULT TRUE,
  wed_open        TIME DEFAULT '09:00', wed_close TIME DEFAULT '21:00', wed_is_open BOOLEAN DEFAULT TRUE,
  thu_open        TIME DEFAULT '09:00', thu_close TIME DEFAULT '21:00', thu_is_open BOOLEAN DEFAULT TRUE,
  fri_open        TIME DEFAULT '09:00', fri_close TIME DEFAULT '21:00', fri_is_open BOOLEAN DEFAULT TRUE,
  sat_open        TIME DEFAULT '09:00', sat_close TIME DEFAULT '22:00', sat_is_open BOOLEAN DEFAULT TRUE,
  sun_open        TIME DEFAULT '09:00', sun_close TIME DEFAULT '22:00', sun_is_open BOOLEAN DEFAULT FALSE,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 7. Bookings
-- =============================================
CREATE TABLE public.bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number  VARCHAR(20) UNIQUE NOT NULL,
  customer_id     UUID NOT NULL REFERENCES public.users(id),
  barber_id       UUID NOT NULL REFERENCES public.barbers(id),
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN (
                    'PENDING', 'CONFIRMED', 'IN_PROGRESS',
                    'COMPLETED', 'CANCELLED', 'NO_SHOW'
                  )),
  total_price     NUMERIC(12,2) NOT NULL,
  total_duration  SMALLINT NOT NULL,
  notes           TEXT,
  cancel_reason   TEXT,
  cancelled_by    UUID REFERENCES public.users(id),
  reschedule_count SMALLINT DEFAULT 0,
  reminder_h1_sent  BOOLEAN DEFAULT FALSE,
  reminder_2h_sent  BOOLEAN DEFAULT FALSE,
  review_sent       BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Prevent double booking
CREATE UNIQUE INDEX idx_no_double_booking
  ON public.bookings (barber_id, start_time)
  WHERE status NOT IN ('CANCELLED', 'NO_SHOW');

-- =============================================
-- 8. Booking services (junction table)
-- =============================================
CREATE TABLE public.booking_services (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  service_id  UUID REFERENCES public.services(id),
  service_name VARCHAR(100) NOT NULL,
  price       NUMERIC(12,2) NOT NULL,
  duration    SMALLINT NOT NULL
);

-- =============================================
-- 9. Reviews
-- =============================================
CREATE TABLE public.reviews (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID UNIQUE REFERENCES public.bookings(id),
  customer_id UUID NOT NULL REFERENCES public.users(id),
  barber_id   UUID NOT NULL REFERENCES public.barbers(id),
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  photo_urls  TEXT[] DEFAULT '{}',
  is_visible  BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 10. Notification logs
-- =============================================
CREATE TABLE public.notification_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID REFERENCES public.bookings(id),
  recipient_id  UUID REFERENCES public.users(id),
  channel       VARCHAR(20) CHECK (channel IN ('whatsapp', 'email', 'push')),
  type          VARCHAR(50),
  status        VARCHAR(20) CHECK (status IN ('sent', 'failed', 'pending')),
  payload       JSONB,
  sent_at       TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Indexes
-- =============================================
CREATE INDEX idx_users_auth_id ON public.users(auth_id);
CREATE INDEX idx_users_role ON public.users(role);
CREATE INDEX idx_barbers_active ON public.barbers(is_active);
CREATE INDEX idx_barber_schedules_barber ON public.barber_schedules(barber_id);
CREATE INDEX idx_barber_time_off_barber_date ON public.barber_time_off(barber_id, date);
CREATE INDEX idx_services_active ON public.services(is_active, sort_order);
CREATE INDEX idx_bookings_customer ON public.bookings(customer_id);
CREATE INDEX idx_bookings_barber ON public.bookings(barber_id);
CREATE INDEX idx_bookings_start_time ON public.bookings(start_time);
CREATE INDEX idx_bookings_status ON public.bookings(status);
CREATE INDEX idx_bookings_barber_date ON public.bookings(barber_id, start_time);
CREATE INDEX idx_booking_services_booking ON public.booking_services(booking_id);
CREATE INDEX idx_reviews_barber ON public.reviews(barber_id);
CREATE INDEX idx_reviews_customer ON public.reviews(customer_id);
CREATE INDEX idx_notification_logs_booking ON public.notification_logs(booking_id);

-- =============================================
-- Row Level Security (RLS)
-- =============================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barber_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barber_time_off ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Public read for services, barbers, shop_settings
CREATE POLICY "Services are viewable by everyone" ON public.services FOR SELECT USING (true);
CREATE POLICY "Barbers are viewable by everyone" ON public.barbers FOR SELECT USING (true);
CREATE POLICY "Barber schedules are viewable by everyone" ON public.barber_schedules FOR SELECT USING (true);
CREATE POLICY "Shop settings are viewable by everyone" ON public.shop_settings FOR SELECT USING (true);
CREATE POLICY "Visible reviews are viewable by everyone" ON public.reviews FOR SELECT USING (is_visible = true);

-- Users can read their own profile
CREATE POLICY "Users can view own profile" ON public.users FOR SELECT
  USING (auth_id = auth.uid());

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE
  USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

-- Customers can view their own bookings
CREATE POLICY "Customers can view own bookings" ON public.bookings FOR SELECT
  USING (customer_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid()));

-- Customers can create bookings
CREATE POLICY "Customers can create bookings" ON public.bookings FOR INSERT
  WITH CHECK (customer_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid()));

-- Booking services readable by booking owner
CREATE POLICY "Booking services viewable by booking owner" ON public.booking_services FOR SELECT
  USING (booking_id IN (
    SELECT id FROM public.bookings WHERE customer_id IN (
      SELECT id FROM public.users WHERE auth_id = auth.uid()
    )
  ));

-- Customers can create reviews for their bookings
CREATE POLICY "Customers can create reviews" ON public.reviews FOR INSERT
  WITH CHECK (customer_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid()));

-- Admin policies (using service role key bypasses RLS)
-- Barbers can view their own bookings
CREATE POLICY "Barbers can view own bookings" ON public.bookings FOR SELECT
  USING (barber_id IN (
    SELECT id FROM public.barbers WHERE user_id IN (
      SELECT id FROM public.users WHERE auth_id = auth.uid()
    )
  ));

-- Barber time off manageable by barber
CREATE POLICY "Barbers can manage own time off" ON public.barber_time_off FOR ALL
  USING (barber_id IN (
    SELECT id FROM public.barbers WHERE user_id IN (
      SELECT id FROM public.users WHERE auth_id = auth.uid()
    )
  ));

-- Admin can do everything (check role)
CREATE POLICY "Admins can manage users" ON public.users FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage barbers" ON public.barbers FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage barber schedules" ON public.barber_schedules FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage services" ON public.services FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage shop settings" ON public.shop_settings FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage all bookings" ON public.bookings FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage all booking services" ON public.booking_services FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage all reviews" ON public.reviews FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can view notification logs" ON public.notification_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

-- =============================================
-- Functions
-- =============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_barbers_updated_at BEFORE UPDATE ON public.barbers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_services_updated_at BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_shop_settings_updated_at BEFORE UPDATE ON public.shop_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Generate booking number
CREATE OR REPLACE FUNCTION public.generate_booking_number()
RETURNS TEXT AS $$
DECLARE
  today_str TEXT;
  seq INT;
BEGIN
  today_str := TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD');
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(booking_number FROM 13) AS INT)
  ), 0) + 1 INTO seq
  FROM public.bookings
  WHERE booking_number LIKE 'BB-' || today_str || '-%';
  RETURN 'BB-' || today_str || '-' || LPAD(seq::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- Update barber avg rating
CREATE OR REPLACE FUNCTION public.update_barber_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.barbers SET
    avg_rating = COALESCE((
      SELECT AVG(rating)::NUMERIC(3,2) FROM public.reviews
      WHERE barber_id = NEW.barber_id AND is_visible = true
    ), 0),
    total_reviews = (
      SELECT COUNT(*) FROM public.reviews
      WHERE barber_id = NEW.barber_id AND is_visible = true
    )
  WHERE id = NEW.barber_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_rating_on_review AFTER INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_barber_rating();

-- Auto-create user profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (auth_id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
    'customer'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- Seed data
-- =============================================
INSERT INTO public.shop_settings (shop_name, address, phone, email, buffer_time_min)
VALUES (
  'JEONG Barbershop',
  'Jl. Sudirman No. 123, Jakarta Selatan',
  '08123456789',
  'hello@jeongbarbershop.com',
  10
);
-- =============================================
-- Prevent overlapping bookings for the same barber
-- The original unique index only blocked identical start_time.
-- This EXCLUDE constraint blocks any time-range overlap for
-- active statuses (PENDING, CONFIRMED, IN_PROGRESS).
-- =============================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Drop the weak exact-start-time unique index (replaced by exclusion)
DROP INDEX IF EXISTS public.idx_no_double_booking;

-- Exclude overlapping ranges per barber for active bookings.
-- tstzrange is half-open [start, end) so back-to-back slots are allowed.
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlap;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  )
  WHERE (status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS'));

-- Fast lookup helper for app-layer pre-checks (optional, used by RPC)
CREATE OR REPLACE FUNCTION public.booking_has_overlap(
  p_barber_id UUID,
  p_start_time TIMESTAMPTZ,
  p_end_time TIMESTAMPTZ,
  p_exclude_booking_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.barber_id = p_barber_id
      AND b.status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS')
      AND (p_exclude_booking_id IS NULL OR b.id <> p_exclude_booking_id)
      AND tstzrange(b.start_time, b.end_time, '[)') &&
          tstzrange(p_start_time, p_end_time, '[)')
  );
$$;

COMMENT ON CONSTRAINT bookings_no_overlap ON public.bookings IS
  'Rejects overlapping active bookings for the same barber';
-- =============================================
-- Fix infinite recursion in the admin RLS policies
--
-- 001 defined every admin policy as
--   USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'))
-- On public.users that is self-referential: evaluating the policy requires
-- reading users, which requires evaluating the policy. Postgres aborts with
-- "infinite recursion detected in policy for relation \"users\"".
--
-- Because every other admin policy also subqueries users, the recursion
-- propagated to all of them -- even an anonymous GET /api/services failed.
--
-- Fix: read the role through a SECURITY DEFINER function. It runs as the
-- function owner, so the users policies are not re-entered.
-- =============================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
-- Pin search_path: SECURITY DEFINER runs with the owner's rights, so an
-- attacker-controlled search_path could otherwise resolve `users` elsewhere.
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_id = auth.uid() AND role = 'admin'
  );
$$;

COMMENT ON FUNCTION public.is_admin() IS
  'True when the current JWT maps to a user row with role = admin. SECURITY DEFINER so admin RLS policies do not recurse through public.users.';

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- Recreate every admin policy against the helper.
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
CREATE POLICY "Admins can manage users" ON public.users FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage barbers" ON public.barbers;
CREATE POLICY "Admins can manage barbers" ON public.barbers FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage barber schedules" ON public.barber_schedules;
CREATE POLICY "Admins can manage barber schedules" ON public.barber_schedules FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
CREATE POLICY "Admins can manage services" ON public.services FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage shop settings" ON public.shop_settings;
CREATE POLICY "Admins can manage shop settings" ON public.shop_settings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage all bookings" ON public.bookings;
CREATE POLICY "Admins can manage all bookings" ON public.bookings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage all booking services" ON public.booking_services;
CREATE POLICY "Admins can manage all booking services" ON public.booking_services FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage all reviews" ON public.reviews;
CREATE POLICY "Admins can manage all reviews" ON public.reviews FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can view notification logs" ON public.notification_logs;
CREATE POLICY "Admins can view notification logs" ON public.notification_logs FOR SELECT
  USING (public.is_admin());
-- =============================================
-- Stop users from writing privileged columns on their own row
--
-- "Users can update own profile" (001) is a ROW-level policy: it proves the
-- row belongs to the caller, and says nothing about which columns may change.
-- Postgres RLS cannot express that. So any signed-in customer could run
--
--   supabase.from('users').update({ role: 'admin' }).eq('id', myId)
--
-- from the browser console with the public anon key and take over /admin.
-- Verified against a live project: the PATCH returned 200 and the row came
-- back with the new role.
--
-- Column-level privileges are the mechanism that does express it. RLS and
-- GRANTs are ANDed, so the policy still confines writes to the caller's own
-- row while these grants confine them to harmless columns.
--
-- `role` and `is_active` are deliberately excluded: is_active gates
-- requireAuth(), so a self-writable flag would let a deactivated account
-- switch itself back on.
--
-- The service-role key used by the API's admin client bypasses both, so
-- server-side role changes (linking a barber account) keep working.
-- =============================================

REVOKE UPDATE ON public.users FROM anon, authenticated;

GRANT UPDATE (full_name, phone, avatar_url) ON public.users TO authenticated;

COMMENT ON TABLE public.users IS
  'Profile rows. Clients may only self-update full_name, phone and avatar_url; role and is_active are service-role only (see 004_restrict_user_self_update.sql).';
-- =============================================
-- Storage bucket for barber photos, service images and avatars
--
-- Uploads go through POST /api/uploads, which authenticates the caller,
-- checks the MIME type and size, and writes with the service-role key. So the
-- bucket needs no client write policies at all -- granting them would open a
-- second, unvalidated path to the same files.
--
-- Read is public: these images are shown on the landing page and the barber
-- and service catalogues, which anonymous visitors can see.
-- =============================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'images',
  'images',
  TRUE,
  2097152, -- 2 MiB; the API enforces the same limit before it gets here
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read. Dropped first so re-running the migration is safe.
DROP POLICY IF EXISTS "Images are publicly readable" ON storage.objects;
CREATE POLICY "Images are publicly readable" ON storage.objects
  FOR SELECT USING (bucket_id = 'images');

-- Deliberately no INSERT/UPDATE/DELETE policy: the service-role key used by
-- /api/uploads bypasses RLS, and nothing else should be writing here.

-- ========== VERIFY ==========
SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1;
SELECT conname FROM pg_constraint WHERE conname='bookings_no_overlap';
SELECT proname FROM pg_proc WHERE proname IN ('booking_has_overlap','is_admin') ORDER BY 1;
-- Should list exactly full_name, phone, avatar_url:
SELECT column_name FROM information_schema.column_privileges
WHERE table_name='users' AND grantee='authenticated' AND privilege_type='UPDATE'
ORDER BY 1;
SELECT id, public, file_size_limit FROM storage.buckets WHERE id='images';

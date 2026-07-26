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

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

-- =============================================
-- Optional demo/development seed.
--
-- NOT a migration -- do not add this to supabase/migrations/. Run it by hand
-- in the SQL Editor when you want a browsable catalog instead of empty pages.
-- 001 only seeds shop_settings, so /services and /barbers are blank until
-- something like this runs.
--
-- Safe to run more than once: every statement is keyed on a natural unique
-- value and is a no-op on repeat.
-- =============================================

-- ---------- Services ----------
INSERT INTO public.services (name, description, price, duration_min, category, sort_order)
SELECT v.name, v.description, v.price, v.duration_min, v.category, v.sort_order
FROM (VALUES
  ('Classic Haircut',   'Potong rambut klasik, keramas, dan penataan.',            65000,  45, 'Haircut', 1),
  ('Skin Fade',         'Fade rapi sampai kulit dengan garis tegas.',              85000,  60, 'Haircut', 2),
  ('Kids Haircut',      'Potong rambut untuk usia di bawah 12 tahun.',             45000,  30, 'Haircut', 3),
  ('Beard Trim',        'Perapian dan pembentukan jenggot.',                       40000,  30, 'Grooming', 4),
  ('Hot Towel Shave',   'Cukur pisau lurus dengan handuk panas.',                  75000,  45, 'Grooming', 5),
  ('Hair Coloring',     'Pewarnaan penuh, harga dapat naik untuk rambut panjang.', 250000, 120, 'Coloring', 6),
  ('Hair Wash & Style', 'Keramas, kondisioner, dan blow dry.',                     35000,  20, 'Treatment', 7)
) AS v(name, description, price, duration_min, category, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.services s WHERE s.name = v.name);

-- ---------- Barbers ----------
-- user_id stays NULL: these are catalog entries, not login accounts. Link a
-- real account later with
--   UPDATE public.barbers SET user_id = (SELECT id FROM public.users WHERE email = '...')
--   WHERE name = 'Budi Santoso';
INSERT INTO public.barbers (name, bio, specialities)
SELECT v.name, v.bio, v.specialities
FROM (VALUES
  ('Budi Santoso', 'Sepuluh tahun di kursi barber, spesialis fade.', ARRAY['Fade', 'Classic Cut']),
  ('Andi Pratama', 'Penggemar cukur tradisional dan perawatan jenggot.', ARRAY['Shave', 'Beard']),
  ('Rian Kusuma',  'Potongan modern dan pewarnaan.', ARRAY['Coloring', 'Modern Cut'])
) AS v(name, bio, specialities)
WHERE NOT EXISTS (SELECT 1 FROM public.barbers b WHERE b.name = v.name);

-- ---------- Weekly schedules ----------
-- Without a barber_schedules row, /api/slots/available returns nothing for
-- that barber and the booking wizard cannot proceed past step 3.
-- day_of_week: 0 = Sunday .. 6 = Saturday. Sunday is left closed to match the
-- sun_is_open = FALSE default in shop_settings.
INSERT INTO public.barber_schedules (barber_id, day_of_week, start_time, end_time, is_working)
SELECT b.id, d.day_of_week, d.start_time, d.end_time, TRUE
FROM public.barbers b
CROSS JOIN (VALUES
  (1, TIME '09:00', TIME '21:00'),
  (2, TIME '09:00', TIME '21:00'),
  (3, TIME '09:00', TIME '21:00'),
  (4, TIME '09:00', TIME '21:00'),
  (5, TIME '09:00', TIME '21:00'),
  (6, TIME '09:00', TIME '22:00')
) AS d(day_of_week, start_time, end_time)
WHERE b.name IN ('Budi Santoso', 'Andi Pratama', 'Rian Kusuma')
ON CONFLICT (barber_id, day_of_week) DO NOTHING;

-- ---------- Promote yourself to admin ----------
-- Register through /auth/register first (registration always creates a
-- `customer`), then uncomment and set your address. Log out and back in
-- afterwards so the session carries the new role.
-- UPDATE public.users SET role = 'admin' WHERE email = 'you@example.com';

-- ========== VERIFY ==========
SELECT 'services' AS table_name, count(*) FROM public.services
UNION ALL SELECT 'barbers', count(*) FROM public.barbers
UNION ALL SELECT 'barber_schedules', count(*) FROM public.barber_schedules
UNION ALL SELECT 'shop_settings', count(*) FROM public.shop_settings;

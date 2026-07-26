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

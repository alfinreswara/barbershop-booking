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

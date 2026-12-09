-- UP: Create bill-images storage bucket with policies
-- Note: Run via Supabase Dashboard SQL Editor or supabase CLI

-- Create the storage bucket (public read, authenticated upload)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bill-images',
  'bill-images',
  true,
  5242880, -- 5MB max per file
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Policy: authenticated users can upload
CREATE POLICY "authenticated_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bill-images');

-- Policy: anyone can view (public bucket)
CREATE POLICY "public_read" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'bill-images');

-- Policy: chu_tiem and le_tan can delete any image
CREATE POLICY "owner_receptionist_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'bill-images'
    AND EXISTS (
      SELECT 1 FROM nguoi_dung
      WHERE nguoi_dung.id = auth.uid()
      AND nguoi_dung.vai_tro IN ('chu_tiem', 'le_tan')
    )
  );

-- Policy: KTV can delete their own uploads
CREATE POLICY "ktv_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'bill-images'
    AND owner = auth.uid()::text
  );

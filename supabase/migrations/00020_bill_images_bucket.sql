-- ================================================
-- Migration: 00020_bill_images_bucket.sql
-- Description: Create bill-images storage bucket & security RLS policies
-- ================================================

-- 1. Create storage bucket if not exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bill-images',
  'bill-images',
  true,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- 2. Enable Public Read Access
CREATE POLICY "Public Read Access for Bill Images"
ON storage.objects FOR SELECT
USING (bucket_id = 'bill-images');

-- 3. Enable Authenticated Upload Access
CREATE POLICY "Authenticated Upload Access for Bill Images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'bill-images');

-- 4. Enable Authenticated Delete Access
CREATE POLICY "Authenticated Delete Access for Bill Images"
ON storage.objects FOR DELETE
USING (bucket_id = 'bill-images');

-- DOWN: Remove bill-images storage bucket and policies

DROP POLICY IF EXISTS "ktv_delete_own" ON storage.objects;
DROP POLICY IF EXISTS "owner_receptionist_delete" ON storage.objects;
DROP POLICY IF EXISTS "public_read" ON storage.objects;
DROP POLICY IF EXISTS "authenticated_upload" ON storage.objects;

DELETE FROM storage.buckets WHERE id = 'bill-images';

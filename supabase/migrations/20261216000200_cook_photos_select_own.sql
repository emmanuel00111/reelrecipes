-- Storage's remove() looks the object up before deleting it, so owners need
-- SELECT on their own folder or deleting a cook post leaves its photo behind.
-- Scoped to the owner's folder: the bucket is public for reads by URL, but
-- nobody can list other people's uploads.
drop policy if exists "cook-photos: select own folder" on storage.objects;
create policy "cook-photos: select own folder" on storage.objects for select
  to authenticated
  using (bucket_id = 'cook-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

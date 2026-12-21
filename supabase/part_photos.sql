-- Run once. A public bucket for part photos; only shop staff can add or replace them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('part-photos', 'part-photos', true, 40960, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists part_photos_read on storage.objects;
create policy part_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'part-photos');
drop policy if exists part_photos_add on storage.objects;
create policy part_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'part-photos' and exists (select 1 from public.user_shops where user_id = auth.uid()));
drop policy if exists part_photos_replace on storage.objects;
create policy part_photos_replace on storage.objects for update to authenticated
  using (bucket_id = 'part-photos' and exists (select 1 from public.user_shops where user_id = auth.uid()));

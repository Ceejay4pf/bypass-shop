-- ============================================================
-- BYPASS SHOP — WorkChat direct messages
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to re-run. Run AFTER supabase/staff_profiles.sql (it uses public.shares_shop)
-- and after multishop/09_shared_staff_feed.sql.
--
-- WHAT THIS ADDS
-- A message can now be for one person. A row with to_user set is a direct message;
-- a row without one is the shared room, exactly as before. Every message already in
-- the table has no to_user, so it stays in the shared room.
--
-- WHAT IT CHANGES ON PURPOSE
--   * READING: the shared room is still read by staff at any shop. A direct message
--     is read only by the person who sent it and the person it was sent to — not by
--     admins, and not by staff at the other shop.
--   * WRITING: still only as yourself, still only stamped with a shop you work at,
--     and a direct message can only go to somebody who works at one of your shops.
--   * DELETING: your own messages. An admin may still clear the shared room of their
--     own shop, but may not delete somebody else's direct message.
-- Until this file is run the app keeps working: the shared room is unchanged and
-- sending a direct message says this file has not been run.
-- ============================================================

begin;

alter table public.messages
  add column if not exists to_user uuid references auth.users (id) on delete cascade;

create index if not exists messages_to_user_idx on public.messages (to_user, created_at);

drop policy if exists "messages_read" on public.messages;
create policy "messages_read" on public.messages
  for select to authenticated
  using (
    exists (select 1 from public.my_shop_ids())
    and (to_user is null or to_user = auth.uid() or user_id = auth.uid())
  );

drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and shop_id in (select public.my_shop_ids())
    and (to_user is null or public.shares_shop(to_user))
  );

drop policy if exists "messages_delete" on public.messages;
create policy "messages_delete" on public.messages
  for delete to authenticated
  using (
    auth.uid() = user_id
    or (to_user is null and public.is_shop_admin_of(shop_id))
  );

commit;

-- Check it worked, signed in as one person: send a direct message to a second person,
-- then as a third person run
--   select count(*) from public.messages where to_user is not null;
-- and it should be 0.

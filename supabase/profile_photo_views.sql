-- PROFILE PHOTO + "SEEN BY" COUNTS ON UPDATES. Run once in Supabase SQL Editor. Safe to re-run.
-- Needs staff_profiles.sql and staff_updates.sql to have been run first.
begin;

alter table public.staff_profiles add column if not exists photo text
  check (photo is null or (photo like 'data:image/%' and length(photo) < 120000));

create table if not exists public.staff_post_views (
  post_id bigint not null references public.staff_posts (id) on delete cascade,
  user_id uuid   not null references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.staff_post_views enable row level security;   -- no policies: functions only

-- Called when updates are shown on screen. Your own posts and posts you may not see never count.
create or replace function public.record_post_views(p_ids bigint[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.staff_post_views (post_id, user_id)
  select p.id, auth.uid() from public.staff_posts p
   where p.id = any(p_ids) and p.user_id <> auth.uid() and public.shares_shop(p.user_id)
  on conflict do nothing;
end $$;

-- Only the author sees the numbers: { total, posts: { "12": 5, ... } }
create or replace function public.my_post_views()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', coalesce((select count(*) from public.staff_post_views v join public.staff_posts p on p.id = v.post_id where p.user_id = auth.uid()), 0),
    'posts', coalesce((select jsonb_object_agg(post_id::text, n) from (
        select v.post_id, count(*) n from public.staff_post_views v join public.staff_posts p on p.id = v.post_id
         where p.user_id = auth.uid() group by v.post_id) x), '{}'::jsonb));
$$;

revoke all on function public.record_post_views(bigint[]), public.my_post_views() from public, anon;
grant execute on function public.record_post_views(bigint[]), public.my_post_views() to authenticated;
commit;

notify pgrst, 'reload schema';

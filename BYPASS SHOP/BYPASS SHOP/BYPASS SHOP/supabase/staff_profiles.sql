-- Run once in the Supabase SQL editor (needs the multishop user_shops table).
create table if not exists public.staff_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  full_name text, job_title text, about text, skills text, experience text, education text, phone text
);
create table if not exists public.attendance (
  user_id uuid references auth.users on delete cascade,
  day date default (now() at time zone 'Africa/Nairobi')::date,
  primary key (user_id, day)
);
create or replace function public.shares_shop(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or exists (select 1 from user_shops
    where user_id = p_user and shop_id in (select public.my_shop_ids()));
$$;
alter table public.staff_profiles enable row level security;
alter table public.attendance enable row level security;
create policy sp_read on public.staff_profiles for select to authenticated using (public.shares_shop(user_id));
create policy sp_add on public.staff_profiles for insert to authenticated with check (user_id = auth.uid());
create policy sp_edit on public.staff_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy att_read on public.attendance for select to authenticated using (public.shares_shop(user_id));
create policy att_add on public.attendance for insert to authenticated
  with check (user_id = auth.uid() and day = (now() at time zone 'Africa/Nairobi')::date);

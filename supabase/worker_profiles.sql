-- WORKER PROFILES (for the people in the payroll list, who may have no login).
-- Run once in Supabase SQL Editor AFTER payroll.sql. Safe to re-run.
begin;

create table if not exists public.worker_profiles (
  staff_id   uuid primary key references public.staff_pay(id) on delete cascade,
  phone text, about text, skills text, experience text, education text,
  updated_at timestamptz not null default now()
);
alter table public.worker_profiles enable row level security;   -- no policies: functions only

-- Which shop (by its address) a payroll shop name means. Same mapping run_payroll uses.
create or replace function public.pay_shop_id(p_shop text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.shops where slug = case p_shop
    when 'Motomate' then 'jaspare-auto' when 'Jeyden' then 'jeyden-autospares'
    when 'Sure Fit' then 'surefit-autoparts' when 'Quick Jet' then 'quickjet-autospares'
    else 'jaspare-main' end;
$$;

-- Everyone signed in sees the profile and attendance. Only the pay admin also gets the salary.
create or replace function public.worker_directory()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_admin boolean := public.is_pay_admin();
  v_today date := public.pay_today();
  v_mon   date := date_trunc('week', public.pay_today())::date;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((select jsonb_agg(x.w order by x.w->>'shop', x.w->>'name') from (
    select jsonb_build_object(
      'id', p.id, 'name', p.name, 'shop', p.shop, 'job', p.job,
      'phone', wp.phone, 'about', wp.about, 'skills', wp.skills,
      'experience', wp.experience, 'education', wp.education,
      'inToday', exists (select 1 from public.staff_days d where d.staff_id = p.id and d.day = v_today and d.present),
      'weekDays', (select count(*) from public.staff_days d
                    where d.staff_id = p.id and d.present and d.day between v_mon and v_mon + 5),
      'days30',   (select count(*) from public.staff_days d
                    where d.staff_id = p.id and d.present and d.day > v_today - 30),
      'sales30',  (select jsonb_build_object('count', count(*), 'total', coalesce(sum(s.total), 0))
                     from public.sales s
                    where s.shop_id = public.pay_shop_id(p.shop) and s.returned_at is null
                      and s.ts > now() - interval '30 days'
                      and (lower(btrim(s.by_name)) = lower(p.name)
                           or (lower(btrim(s.by_name)) = lower(split_part(p.name, ' ', 1))
                               and (select count(*) from public.staff_pay q
                                     where q.shop = p.shop and q.active
                                       and lower(split_part(q.name, ' ', 1)) = lower(split_part(p.name, ' ', 1))) = 1))),
      'weekly',    case when v_admin then p.weekly end,
      'transport', case when v_admin then p.transport end
    ) as w
    from public.staff_pay p left join public.worker_profiles wp on wp.staff_id = p.id
   where p.active) x), '[]'::jsonb);
end $$;

create or replace function public.save_worker_profile(
  p_staff uuid, p_job text, p_phone text, p_about text, p_skills text, p_experience text, p_education text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  if length(coalesce(p_about,'')) > 2000 or length(coalesce(p_experience,'')) > 2000
     or length(coalesce(p_education,'')) > 2000 or length(coalesce(p_skills,'')) > 500 then
    raise exception 'That is too long.';
  end if;
  update public.staff_pay set job = nullif(btrim(coalesce(p_job,'')), '') where id = p_staff;
  insert into public.worker_profiles (staff_id, phone, about, skills, experience, education, updated_at)
  values (p_staff, nullif(btrim(coalesce(p_phone,'')),''), nullif(btrim(coalesce(p_about,'')),''),
          nullif(btrim(coalesce(p_skills,'')),''), nullif(btrim(coalesce(p_experience,'')),''),
          nullif(btrim(coalesce(p_education,'')),''), now())
  on conflict (staff_id) do update set phone = excluded.phone, about = excluded.about, skills = excluded.skills,
    experience = excluded.experience, education = excluded.education, updated_at = now();
end $$;

create or replace function public.set_pay(p_staff uuid, p_weekly numeric, p_transport numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  if p_weekly is null or p_weekly < 0 or p_transport is null or p_transport < 0 then
    raise exception 'Amounts must be zero or more.';
  end if;
  update public.staff_pay set weekly = p_weekly, transport = p_transport where id = p_staff;
end $$;

create or replace function public.add_worker(
  p_shop text, p_name text, p_job text, p_weekly numeric, p_transport numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  if p_shop not in ('Motomate','Jeyden','Sure Fit','Quick Jet','Jaspare Main') then
    raise exception 'Choose one of the five shops.';
  end if;
  if length(btrim(coalesce(p_name,''))) = 0 then raise exception 'Name is needed.'; end if;
  if p_weekly is null or p_weekly < 0 or coalesce(p_transport,0) < 0 then raise exception 'Amounts must be zero or more.'; end if;
  insert into public.staff_pay (shop, name, job, weekly, transport, transport_weekly)
  values (p_shop, btrim(p_name), nullif(btrim(coalesce(p_job,'')),''), p_weekly, coalesce(p_transport,0), false)
  on conflict (shop, name) do update set active = true, weekly = excluded.weekly,
    transport = excluded.transport, job = excluded.job;
end $$;

revoke all on function public.pay_shop_id(text), public.worker_directory(),
  public.save_worker_profile(uuid,text,text,text,text,text,text),
  public.set_pay(uuid,numeric,numeric), public.add_worker(text,text,text,numeric,numeric) from public, anon;
grant execute on function public.worker_directory(),
  public.save_worker_profile(uuid,text,text,text,text,text,text),
  public.set_pay(uuid,numeric,numeric), public.add_worker(text,text,text,numeric,numeric) to authenticated;
commit;

notify pgrst, 'reload schema';

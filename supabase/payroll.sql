-- Run once in Supabase SQL Editor. Safe to re-run (does not overwrite edited pay).
begin;
create table if not exists public.staff_pay (
  id uuid primary key default gen_random_uuid(),
  shop text not null, name text not null, job text,
  weekly numeric not null, transport numeric not null default 0,
  transport_weekly boolean not null default false,
  email text, pin text, active boolean not null default true,
  unique (shop, name));
create table if not exists public.staff_days (
  staff_id uuid not null references public.staff_pay(id) on delete cascade,
  day date not null, present boolean not null,
  primary key (staff_id, day));
alter table public.staff_pay enable row level security;   -- no policies: functions only
alter table public.staff_days enable row level security;

insert into public.staff_pay (shop,name,job,weekly,transport,transport_weekly,email) values
 ('Motomate','Josephat Mbugua Kagiri','Admin',5000,300,false,'addamsjmk@gmail.com'),
 ('Motomate','Mugo',null,4200,300,false,null),
 ('Jeyden','Eunice Wangari',null,6000,1000,true,null),
 ('Sure Fit','Kezia Kavata',null,5000,100,false,null),
 ('Sure Fit','Paul Nganga',null,5500,300,false,null),
 ('Sure Fit','Gregory Ondiko',null,4200,200,false,null),
 ('Quick Jet','Virginia Mwangi',null,5000,100,false,null),
 ('Jaspare Main','Chef','Kitchen',4500,0,false,null),
 ('Jaspare Main','Dawa',null,4800,200,false,null),
 ('Jaspare Main','Livingstone',null,4500,100,false,null),
 ('Jaspare Main','Morito','Shocks department',5000,300,false,null),
 ('Jaspare Main','Kennedy Kioko','Parts and stock, assistant to manager',6000,0,false,null),
 ('Jaspare Main','Kufai','Motorbike deliveries',4800,100,true,null),
 ('Jaspare Main','Githina','Staff transport, KCP 396G',6000,200,false,null),
 ('Jaspare Main','Kemani Wamboi',null,6000,0,false,null),
 ('Jaspare Main','Kidole Mwangi',null,8000,0,false,null),
 ('Jaspare Main','Chege','Sales manager',12000,0,false,null),
 ('Jaspare Main','Phyllis Wanjiro',null,8000,300,false,null),
 ('Jaspare Main','Jane Joki',null,5000,0,false,null),
 ('Jaspare Main','Felista Wanjiro',null,12000,0,false,null)
on conflict (shop,name) do nothing;

create or replace function public.pay_today() returns date language sql stable as
  $$ select (now() at time zone 'Africa/Nairobi')::date $$;

create or replace function public.is_pay_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select lower(coalesce(auth.jwt()->>'email','')) = 'addamsjmk@gmail.com'
      or exists (select 1 from public.user_shops u join public.shops s on s.id = u.shop_id
                  where u.user_id = auth.uid() and s.slug = 'jaspare-main' and u.role = 'admin');
$$;

create or replace function public.clock_list()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'shop',p.shop,
           'in', coalesce(d.present,false)) order by p.shop, p.name), '[]')
    from public.staff_pay p
    left join public.staff_days d on d.staff_id = p.id and d.day = public.pay_today()
   where p.active and auth.uid() is not null;
$$;

-- A worker's own PIN, or (no PIN) the worker's own email login. Never undoes an admin's "-1 day".
create or replace function public.clock_in(p_staff uuid default null, p_pin text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_staff is null then
    select id into v from public.staff_pay where active and lower(email) = lower(auth.jwt()->>'email');
  else
    select id into v from public.staff_pay where active and id = p_staff and pin = p_pin;
    if v is null then raise exception 'Wrong PIN, or no PIN set yet.'; end if;
  end if;
  if v is null or extract(isodow from public.pay_today()) = 7 then return false; end if;
  insert into public.staff_days values (v, public.pay_today(), true) on conflict do nothing;
  return true;
end $$;

create or replace function public.payroll_week(p_monday date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  return (select coalesce(jsonb_agg((to_jsonb(p) - 'pin') || jsonb_build_object('days',
     (select jsonb_agg(coalesce(d.present,false) order by g)
        from generate_series(0,5) g
        left join public.staff_days d on d.staff_id = p.id and d.day = p_monday + g))
     order by p.shop, p.name), '[]') from public.staff_pay p where p.active);
end $$;

create or replace function public.set_day(p_staff uuid, p_day date, p_present boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  insert into public.staff_days values (p_staff, p_day, p_present)
  on conflict (staff_id, day) do update set present = excluded.present;
end $$;

create or replace function public.set_pin(p_staff uuid, p_pin text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  if p_pin !~ '^[0-9]{4}$' then raise exception 'PIN must be 4 digits.'; end if;
  update public.staff_pay set pin = p_pin where id = p_staff;
end $$;
commit;

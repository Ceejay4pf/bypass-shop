-- Run once after payroll.sql. Safe to re-run.
begin;
update public.staff_pay set transport = 100, transport_weekly = false where name = 'Kufai' and transport_weekly;
update public.staff_pay set transport = 200, transport_weekly = false where name = 'Eunice Wangari' and transport_weekly;

create table if not exists public.staff_pay_runs (
  shop text not null, week date not null,
  salary numeric not null, transport numeric not null,
  primary key (shop, week));
alter table public.staff_pay_runs enable row level security;

-- Work out one week (p_week is a Monday) and write it into each shop's expenses.
create or replace function public.run_payroll(p_week date)
returns void language plpgsql security definer set search_path = public as $$
declare r record; v_shop uuid; v_ref text := 'PAYROLL-' || p_week; k record;
begin
  for r in
    select shop, sum(round(weekly * came / 6)) salary, sum(transport * weekdays) transport
      from (select p.shop, p.weekly, p.transport,
                   count(d.day) came,
                   count(d.day) filter (where extract(isodow from d.day) <= 5) weekdays
              from public.staff_pay p
              left join public.staff_days d on d.staff_id = p.id and d.present
                    and d.day between p_week and p_week + 5
             where p.active group by p.id) x
     group by shop
  loop
    select id into v_shop from public.shops where slug = case r.shop
      when 'Motomate' then 'jaspare-auto' when 'Jeyden' then 'jeyden-autospares'
      when 'Sure Fit' then 'surefit-autoparts' when 'Quick Jet' then 'quickjet-autospares'
      else 'jaspare-main' end;
    if v_shop is null then raise exception 'Shop not found for %', r.shop; end if;
    insert into public.staff_pay_runs values (r.shop, p_week, r.salary, r.transport)
      on conflict (shop, week) do update set salary = excluded.salary, transport = excluded.transport;
    for k in select * from (values ('Salaries', r.salary), ('Transport', r.transport)) v(cat, amt) loop
      update public.expenses set amount = k.amt, voided_at = null
       where shop_id = v_shop and reference = v_ref and category = k.cat and k.amt > 0;
      if not found and k.amt > 0 then
        insert into public.expenses (shop_id, spent_on, category, description, amount, method, reference, by_name)
        values (v_shop, p_week + 5, k.cat, 'Staff ' || lower(k.cat) || ', week of ' || p_week,
                k.amt, 'Cash', v_ref, 'Auto payroll');
      elsif k.amt = 0 then
        update public.expenses set voided_at = now(), voided_by = 'Auto payroll', void_reason = 'No days worked'
         where shop_id = v_shop and reference = v_ref and category = k.cat;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function public.run_payroll(date) from public, anon, authenticated;

create or replace function public.set_day(p_staff uuid, p_day date, p_present boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_week date := date_trunc('week', p_day)::date;
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  insert into public.staff_days values (p_staff, p_day, p_present)
  on conflict (staff_id, day) do update set present = excluded.present;
  if exists (select 1 from public.staff_pay_runs where week = v_week) then
    perform public.run_payroll(v_week);
  end if;
end $$;

create or replace function public.pay_report(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_pay_admin() then raise exception 'Admin only.'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
    select shop, sum(salary) salary, sum(transport) transport from public.staff_pay_runs
     where week + 5 between p_from and p_to group by shop order by shop) x);
end $$;

-- History from November: everyone counted present 2 Nov to 19 Dec 2026.
insert into public.staff_days
  select p.id, g::date, true from public.staff_pay p,
         generate_series(date '2026-11-02', date '2026-12-19', interval '1 day') g
   where p.active and extract(isodow from g) < 7
on conflict do nothing;
select public.run_payroll(g::date)
  from generate_series(date '2026-11-02', date '2026-12-14', interval '7 days') g;

-- Every Saturday 9 pm Nairobi (18:00 UTC), with nobody opening the site.
create extension if not exists pg_cron;
select cron.schedule('weekly-payroll', '0 18 * * 6',
  $c$select public.run_payroll(date_trunc('week', (now() at time zone 'Africa/Nairobi'))::date)$c$);
commit;

-- ============================================================
-- 16 — JASPARE AUTO (MAIN SHOP) WITH ITS TWO STORES
--
-- Run after steps 01–14 (15 is superseded by this file: it created the main shop
-- under a misspelled name, "Just Spare Auto"). Safe to re-run.
--
--   Jaspare Auto — Main Shop     slug jaspare-main      its OWN stock
--     ├─ City Beans — Store 1    slug jaspare-city-beans   its own stock
--     └─ Go Down — Store 2       slug jaspare-go-down      its own stock
--
-- HOW IT WORKS
-- Every store is a real shop in public.shops, so each keeps its own stock, sales,
-- receipts, numbering and books exactly as the other shops do. That is what makes
-- "stock of each store individually" safe: nothing is shared and nothing is
-- merged. The stores point at the main shop through shops.parent_shop_id.
--
-- Admins and managers of the main shop AND of Motomate (jaspare-auto) are given the same role in each store, so
-- one account can open the main shelf, City Beans and Go Down separately.
-- Staff of the main shop stay in the main shop only.
--
-- public.group_overview(...) is the comparison: stock, sales and sales-by-person
-- for the main shop and every store, readable only by admins/managers of the
-- main shop or Motomate. No stock is moved, copied or re-assigned by this file.
--
-- If you already ran step 15, its row (just-spare-auto-main) is renamed and kept,
-- with whatever it holds.
-- ============================================================

alter table public.shops add column if not exists parent_shop_id uuid references public.shops(id) on delete restrict;
alter table public.shops add column if not exists store_no       int;
-- Oversight shops can open every shelf and see every shop's performance. Set below.
alter table public.shops add column if not exists oversight      boolean not null default false;
create index if not exists shops_parent_idx on public.shops (parent_shop_id);

-- 1) The main shop. Rename the step-15 row if it exists; otherwise create it.
update public.shops
   set slug = 'jaspare-main', name = 'Jaspare Auto — Main Shop'
 where slug = 'just-spare-auto-main'
   and not exists (select 1 from public.shops where slug = 'jaspare-main');

select public.add_shop('jaspare-main',        'Jaspare Auto — Main Shop',  null, 'Main shop · stock of its own, plus City Beans and Go Down', null, null);
select public.add_shop('jaspare-city-beans',  'City Beans — Store 1',      null, 'Jaspare Auto · Store 1',                                   null, null);
select public.add_shop('jaspare-go-down',     'Go Down — Store 2',         null, 'Jaspare Auto · Store 2',                                   null, null);

-- 1b) The two owner accounts that already see every shop in the Owner's Console
--     (see supabase/owner_console.sql) become admins of the main shop, so the
--     comparison has someone allowed to open it. Add anyone else with
--     public.add_shop(..., p_admin => 'email') or from Staff Approvals.
insert into public.user_shops (user_id, shop_id, role)
select u.id, m.id, 'admin'
  from auth.users u
  join public.shops m on m.slug = 'jaspare-main'
 where lower(u.email) in ('ceejay@bypassshop.co', 'addamsjmk@gmail.com')
on conflict (user_id, shop_id) do update set role = 'admin';

-- 2) Link the stores to the main shop.
update public.shops c
   set parent_shop_id = m.id,
       store_no = case c.slug when 'jaspare-city-beans' then 1 when 'jaspare-go-down' then 2 end
  from public.shops m
 where m.slug = 'jaspare-main'
   and c.slug in ('jaspare-city-beans', 'jaspare-go-down');

-- 2b) The two oversight shops: Jaspare Auto (main) and Motomate Auto Spares
--     (slug jaspare-auto). What one can open, the other can open.
update public.shops set oversight = true where slug in ('jaspare-main', 'jaspare-auto');

-- 3) Admins and managers of either oversight shop get the same role in BOTH oversight
--    shops and in every store, so one account opens each shelf separately.
--    Re-run this function any time somebody is added to the main shop.
create or replace function public.sync_group_members(p_parent_slug text default 'jaspare-main')
returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  insert into public.user_shops (user_id, shop_id, role)
  select distinct on (us.user_id, t.id) us.user_id, t.id, us.role
    from public.shops o
    join public.user_shops us on us.shop_id = o.id and us.role in ('admin', 'manager')
    join public.shops t on t.is_active and t.id <> o.id
                       and (t.oversight or t.parent_shop_id in (select id from public.shops where oversight))
   where o.oversight and o.is_active
   order by us.user_id, t.id, (us.role = 'admin') desc
  on conflict (user_id, shop_id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.sync_group_members(text) from public, anon, authenticated;

select public.sync_group_members('jaspare-main') as memberships_added;

-- 4) The comparison. One call, one jsonb: where, how much, who.
--    Includes the main shop, its stores AND the other shops. Callable only by an
--    admin/manager of an oversight shop (Jaspare Auto main, Motomate).
--    p_from inclusive, p_to exclusive. Returned (undone) sales are left out.
create or replace function public.group_overview(p_slug text, p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_parent uuid;
  v_out jsonb;
begin
  select id into v_parent from public.shops where slug = p_slug and is_active;
  if v_parent is null then raise exception 'No such shop.'; end if;
  if not exists (select 1 from public.user_shops us join public.shops o on o.id = us.shop_id
                  where us.user_id = auth.uid() and us.shop_id = v_parent and us.role in ('admin', 'manager')
                    and o.oversight) then
    raise exception 'Not your screen.';
  end if;

  with locs as (
    select id, slug, name, store_no,
           case when slug = 'jaspare-main' then 'main'
                when parent_shop_id is not null then 'store'
                else 'other' end as kind
      from public.shops
     where is_active
  ),
  stock as (
    select l.slug, count(i.code)::int parts,
           coalesce(sum(coalesce(i.qty, 0)), 0)::bigint units,
           coalesce(sum(coalesce(i.qty, 0) * coalesce(i.price, 0)), 0)::numeric value,
           count(*) filter (where i.code is not null and coalesce(i.qty, 0) = 0)::int out_of_stock
      from locs l
      left join public.inventory i on i.shop_id = l.id and coalesce(i.status, 'Active') = 'Active'
     group by l.slug
  ),
  sold as (
    select l.slug, count(s.id)::int sales, coalesce(sum(s.qty), 0)::bigint units,
           coalesce(sum(s.total), 0)::numeric revenue
      from locs l
      left join public.sales s on s.shop_id = l.id and s.returned_at is null
                              and s.ts >= p_from and s.ts < p_to
     group by l.slug
  ),
  people as (
    select l.slug, coalesce(nullif(btrim(s.by_name), ''), 'Unknown') who,
           count(*)::int sales, coalesce(sum(s.qty), 0)::bigint units,
           coalesce(sum(s.total), 0)::numeric revenue
      from locs l
      join public.sales s on s.shop_id = l.id and s.returned_at is null
                         and s.ts >= p_from and s.ts < p_to
     group by l.slug, 2
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', l.slug, 'name', l.name, 'storeNo', l.store_no, 'kind', l.kind,
               'parts', st.parts, 'stockUnits', st.units, 'stockValue', st.value, 'outOfStock', st.out_of_stock,
               'sales', so.sales, 'unitsSold', so.units, 'revenue', so.revenue)
             order by (l.kind = 'main') desc, (l.kind = 'store') desc, l.store_no, l.name)
        from locs l join stock st using (slug) join sold so using (slug)), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('slug', slug, 'who', who, 'sales', sales, 'unitsSold', units, 'revenue', revenue)
             order by revenue desc)
        from people), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
revoke all on function public.group_overview(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.group_overview(text, timestamptz, timestamptz) to authenticated;

-- 5) Check it worked.
select s.slug, s.name, s.store_no, p.slug as parent
  from public.shops s left join public.shops p on p.id = s.parent_shop_id
 where s.slug like 'jaspare-%' order by s.parent_shop_id nulls first, s.store_no;

select s.slug, us.role, count(*) as members
  from public.user_shops us join public.shops s on s.id = us.shop_id
 where s.slug in ('jaspare-main','jaspare-city-beans','jaspare-go-down')
 group by 1, 2 order by 1, 2;

-- The three stores should each start with 0 parts. Do not copy stock between them.

-- ============================================================
-- BYPASS SHOP — move stock from the main shop, and sell a part that is at the main shop
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run. Safe to re-run.
-- Run AFTER supabase/multishop/16_jaspare_main_with_two_stores.sql and
-- supabase/sale_collection_offline.sql.
--
-- WHAT THIS ADDS
--   1. A real stock transfer, with a date. Until now Branch Transfers was a note that
--      changed nothing. transfer_stock() takes the pieces off one shop's shelf and puts
--      them on another's, writes the movement on BOTH shelves' ledgers, and writes a
--      transfer record on both shops with the date you give it.
--   2. Selling at one shop a part that is at the main shop. pull_from_main() moves the
--      pieces from the main shop to the selling shop (logged exactly like a transfer),
--      and the app then records an ordinary sale of them at the selling shop. So the
--      sale, its receipt, Undo, M-Pesa and the books all work as they always have.
--   3. A read-only look at the main shop's stock for the shops in its group.
--
-- WHO MAY DO WHAT
--   "The group" is the main shop (jaspare-main), the stores that point at it
--   (City Beans, Go Down) and the oversight shops (Motomate). Other businesses are not
--   in it, cannot see the main shop's stock and cannot move stock to or from it.
--   * transfer_stock: an ADMIN or MANAGER of the shop the stock is leaving, to any shop
--     in the group.
--   * pull_from_main: any member of the receiving shop, and only FROM the main shop.
--     It is for a sale in progress, it is capped at what the main shop has, and it is
--     recorded with the person's name and the date.
--   * main_stock_search: any member of a group shop. Shows part, price and quantity
--     only; not suppliers, notes or shelf locations.
--
-- THE SAME PART AT TWO SHOPS
--   Each shop numbers its own parts, so the same code can mean two different parts at
--   two shops. The receiving shelf is matched on what the part IS (category, brand,
--   model, side, variant, year, colour, name), never on the code alone. A part that is
--   already there gets the pieces added; a part that is not there is created, keeping
--   its code if that code is free and taking the shop's next number if it is not.
-- ============================================================

begin;

alter table public.transfers add column if not exists ref uuid;
create index if not exists transfers_ref_idx on public.transfers (ref) where ref is not null;

-- ---- the group ------------------------------------------------------------
create or replace function public.stock_group_main()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.shops where slug = 'jaspare-main' and is_active limit 1;
$$;

create or replace function public.in_stock_group(p_shop uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shops s
     where s.id = p_shop and s.is_active
       and (s.id = public.stock_group_main() or s.parent_shop_id = public.stock_group_main() or s.oversight)
  );
$$;

create or replace function public.caller_in_stock_group()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_shops us
                  where us.user_id = auth.uid() and public.in_stock_group(us.shop_id));
$$;

-- The shops stock can move between, for the screen's pickers.
create or replace function public.stock_group_shops()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.caller_in_stock_group() then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', s.id, 'slug', s.slug, 'name', s.name,
             'isMain', s.id = public.stock_group_main(), 'storeNo', s.store_no,
             'mine', exists (select 1 from public.user_shops u where u.user_id = auth.uid() and u.shop_id = s.id),
             'canMoveOut', exists (select 1 from public.user_shops u where u.user_id = auth.uid()
                                    and u.shop_id = s.id and u.role in ('admin', 'manager')))
           order by (s.id = public.stock_group_main()) desc, s.store_no nulls last, s.name)
      from public.shops s where public.in_stock_group(s.id)), '[]'::jsonb) end;
$$;

-- ---- read-only look at the main shop's shelf ---------------------------------
create or replace function public.main_stock_search(p_query text, p_limit int default 20)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_main uuid := public.stock_group_main();
begin
  if v_main is null or not public.caller_in_stock_group() then
    raise exception 'The main shop''s stock is not available to this account.';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x)) from (
      select i.code, i.cat, i.brand, i.model, i.series, i.year_from, i.year_to, i.condition,
             i.side, i.variant, i.color, i.name, i.price, i.qty, i.images, i.status
        from public.inventory i
       where i.shop_id = v_main and coalesce(i.status, 'Active') = 'Active' and coalesce(i.qty, 0) > 0
         and not exists (
           select 1 from unnest(string_to_array(btrim(coalesce(p_query, '')), ' ')) w
            where w <> '' and concat_ws(' ', i.code, i.cat, i.brand, i.model, i.series, i.name, i.side,
                                        i.variant, i.color, i.year_from::text, i.year_to::text)
                              not ilike '%' || w || '%')
       order by i.brand, i.model, i.name
       limit greatest(1, least(coalesce(p_limit, 20), 50))
    ) x), '[]'::jsonb);
end $$;

-- ---- the one place stock actually moves ----------------------------------
-- Not granted to anybody: the two functions below check who is asking first.
create or replace function public._move_stock(
  p_from uuid, p_to uuid, p_code text, p_qty int, p_ts timestamptz, p_note text, p_by text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  src      public.inventory%rowtype;
  dst      public.inventory%rowtype;
  v_ts     timestamptz := coalesce(p_ts, now());
  v_ref    uuid := gen_random_uuid();
  v_fname  text;  v_tname text;  v_item text;
  v_code   text;  v_left int;    v_after int;
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_try    int := 0;
begin
  if p_from is null or p_to is null or p_from = p_to then
    raise exception 'Choose a different shop to move the stock to.';
  end if;
  if coalesce(p_qty, 0) < 1 then raise exception 'Move at least 1 piece.'; end if;
  if v_ts > now() + interval '1 day' then raise exception 'A transfer cannot be dated in the future.'; end if;

  select * into src from public.inventory where shop_id = p_from and code = p_code for update;
  if not found then raise exception 'That part is not on the shelf it is being moved from.'; end if;
  if coalesce(src.qty, 0) < p_qty then
    raise exception 'Only % of this part are in stock there.', coalesce(src.qty, 0);
  end if;

  select name into v_fname from public.shops where id = p_from;
  select name into v_tname from public.shops where id = p_to;
  v_item := coalesce(nullif(btrim(coalesce(src.name, '')), ''),
                     nullif(btrim(concat_ws(' ', src.brand, src.model, src.side, src.variant)), ''), src.code);

  -- The receiving shelf: the same part under the same code, else the same part under
  -- any code, else a new row.
  select * into dst from public.inventory d
   where d.shop_id = p_to and d.code = src.code
     and row(d.cat, d.brand, d.model, d.series, d.year_from, d.year_to, d.condition, d.side, d.variant, d.color, d.name)
         is not distinct from
         row(src.cat, src.brand, src.model, src.series, src.year_from, src.year_to, src.condition, src.side, src.variant, src.color, src.name)
   for update;
  if not found then
    select * into dst from public.inventory d
     where d.shop_id = p_to
       and row(d.cat, d.brand, d.model, d.series, d.year_from, d.year_to, d.condition, d.side, d.variant, d.color, d.name)
           is not distinct from
           row(src.cat, src.brand, src.model, src.series, src.year_from, src.year_to, src.condition, src.side, src.variant, src.color, src.name)
     order by d.code limit 1 for update;
  end if;

  if found then
    update public.inventory set qty = coalesce(qty, 0) + p_qty, updated_at = now()
     where shop_id = p_to and code = dst.code returning qty, code into v_after, v_code;
  else
    v_code := src.code;
    while exists (select 1 from public.inventory where shop_id = p_to and code = v_code) loop
      v_try := v_try + 1;
      if v_try > 50 then raise exception 'Could not find a free part code at the receiving shop.'; end if;
      v_code := regexp_replace(src.code, '\d+$', '') || lpad(public.next_inventory_serial(p_to)::text, 4, '0');
    end loop;
    -- Copy the whole row so a column added later travels with it, then override the few
    -- that belong to the new shelf.
    insert into public.inventory
    select (jsonb_populate_record(null::public.inventory,
             to_jsonb(src) || jsonb_build_object('shop_id', p_to, 'code', v_code, 'qty', p_qty,
                                                 'created_by', p_by, 'created_at', now(), 'updated_at', now()))).*;
    v_after := p_qty;
  end if;

  update public.inventory set qty = qty - p_qty, updated_at = now()
   where shop_id = p_from and code = p_code returning qty into v_left;

  insert into public.stock_movements (shop_id, ts, code, type, qty, by_name, reason, remaining)
  values (p_from, v_ts, p_code, 'adjust', p_qty, p_by,
          'Moved to ' || v_tname || coalesce(' — ' || v_note, ''), v_left);
  insert into public.stock_movements (shop_id, ts, code, type, qty, by_name, supplier, reason, remaining)
  values (p_to, v_ts, v_code, 'stock', p_qty, p_by, v_fname,
          'Moved in from ' || v_fname || coalesce(' — ' || v_note, ''), v_after);

  insert into public.transfers (shop_id, ts, direction, other_branch, code, item, qty, note, by_name, ref)
  values (p_from, v_ts, 'out', v_tname, p_code, v_item, p_qty, v_note, p_by, v_ref),
         (p_to,   v_ts, 'in',  v_fname, v_code,  v_item, p_qty, v_note, p_by, v_ref);

  return jsonb_build_object('ref', v_ref, 'toCode', v_code, 'fromLeft', v_left, 'toQty', v_after,
                            'fromName', v_fname, 'toName', v_tname, 'item', v_item);
end $$;
revoke all on function public._move_stock(uuid, uuid, text, int, timestamptz, text, text) from public, anon, authenticated;

-- ---- 1) an admin or manager moves stock between group shops -----------------------
create or replace function public.transfer_stock(
  p_from uuid, p_to uuid, p_code text, p_qty int,
  p_when timestamptz default null, p_note text default null, p_by text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_shops where user_id = auth.uid() and shop_id = p_from
                    and role in ('admin', 'manager')) then
    raise exception 'Only an admin or manager of the shop the stock is leaving can move it.';
  end if;
  if not (public.in_stock_group(p_from) and public.in_stock_group(p_to)) then
    raise exception 'Stock can only be moved between the main shop, its stores and Motomate.';
  end if;
  return public._move_stock(p_from, p_to, p_code, p_qty, p_when, p_note, p_by);
end $$;

-- ---- 2) the selling shop takes a part from the main shop, for a sale ---------------
create or replace function public.pull_from_main(
  p_to uuid, p_code text, p_qty int,
  p_when timestamptz default null, p_note text default null, p_by text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_main uuid := public.stock_group_main();
begin
  if v_main is null then raise exception 'There is no main shop set up.'; end if;
  if p_to is null or p_to = v_main
     or not exists (select 1 from public.user_shops where user_id = auth.uid() and shop_id = p_to) then
    raise exception 'You are not signed in to a shop that can take stock from the main shop.';
  end if;
  if not public.in_stock_group(p_to) then
    raise exception 'This shop cannot take stock from the main shop.';
  end if;
  return public._move_stock(v_main, p_to, p_code, p_qty, p_when,
                            coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Taken for a sale'), p_by);
end $$;

revoke all on function public.stock_group_main(), public.in_stock_group(uuid), public.caller_in_stock_group(),
  public.stock_group_shops(), public.main_stock_search(text, int),
  public.transfer_stock(uuid, uuid, text, int, timestamptz, text, text),
  public.pull_from_main(uuid, text, int, timestamptz, text, text) from public, anon;
grant execute on function public.stock_group_shops(), public.main_stock_search(text, int),
  public.transfer_stock(uuid, uuid, text, int, timestamptz, text, text),
  public.pull_from_main(uuid, text, int, timestamptz, text, text) to authenticated;

commit;

-- Check it worked, signed in as a main-shop admin:
--   select public.stock_group_shops();
--   select public.main_stock_search('headlight', 5);

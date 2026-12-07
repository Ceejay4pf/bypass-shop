-- =====================================================================
-- SALES: "TO BE COLLECTED" + COLLECTION DETAILS + OFFLINE SYNC
-- ---------------------------------------------------------------------
-- Paste once in the Supabase SQL editor. Safe to run twice.
-- Run AFTER multishop/01-06 and edit_sale.sql.
--
-- What it adds
--   sales.fulfilment        'collected' (default, so every old sale stays
--                           exactly as it was) or 'pending' = sold, paid or
--                           not, but the customer has not taken the goods yet
--   sales.collector_name    who is collecting / who collected   (optional)
--   sales.collector_phone   their number                        (optional)
--   sales.collector_id_no   their ID number                     (optional)
--   sales.collect_on        the day they are due to collect     (optional)
--   sales.collected_at      when it was actually handed over
--   sales.handed_over_by    which member of staff handed it over
--   sales.client_ref        a random id made on the phone when the sale was
--                           typed. It is what makes sending a sale TWICE safe:
--                           a phone that lost signal half way retries, and the
--                           second try is recognised and ignored instead of
--                           deducting the stock a second time.
--
--   record_sale_synced(...) one transaction: save the sale (with the date it
--                           REALLY happened), take the stock off, log the
--                           movement. Used for normal sales and for sales that
--                           waited on a phone with no signal.
--   set_sale_collection(...) any staff member of the shop can mark goods
--                           collected / not yet collected and fill in who. It
--                           does not touch money or stock, and every change is
--                           written to sale_edits so it can be traced.
--
-- Nothing here changes an existing sale's money, date or stock.
-- =====================================================================

alter table public.sales
  add column if not exists client_ref      text,
  add column if not exists fulfilment      text not null default 'collected',
  add column if not exists collector_name  text,
  add column if not exists collector_phone text,
  add column if not exists collector_id_no text,
  add column if not exists collect_on      date,
  add column if not exists collected_at    timestamptz,
  add column if not exists handed_over_by  text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sales_fulfilment_chk') then
    alter table public.sales
      add constraint sales_fulfilment_chk check (fulfilment in ('collected', 'pending'));
  end if;
end $$;

-- A sale sent twice is one sale. Partial, so the millions of old rows with no
-- ref are not affected.
create unique index if not exists sales_shop_client_ref_uidx
  on public.sales (shop_id, client_ref) where client_ref is not null;

-- "Which sales are still waiting to be collected" is asked often.
create index if not exists sales_pending_idx
  on public.sales (shop_id, ts desc) where fulfilment = 'pending';


-- ---------------------------------------------------------------------
-- record_sale_synced
-- ---------------------------------------------------------------------
create or replace function public.record_sale_synced(
  p_shop       uuid,
  p_ref        text,
  p_code       text,
  p_name       text,
  p_qty        int,
  p_buyer      text,
  p_phone      text,
  p_paid       boolean,
  p_total      numeric,
  p_by         text,
  p_method     text,
  p_ts         timestamptz,
  p_deduct     boolean,
  p_collection jsonb default null,
  p_reason     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id        uuid;
  v_before    int;
  v_after     int;
  v_short     boolean := false;
  v_ts        timestamptz := coalesce(p_ts, now());
  v_stock     boolean := coalesce(p_deduct, false) and p_code is not null and p_code <> 'MANUAL';
  v_fulfil    text := 'collected';
  v_cname     text;  v_cphone text;  v_cid text;
  v_con       date;  v_cat    timestamptz;
  v_reason    text;
begin
  if p_shop is null or not exists (select 1 from public.user_shops
                                    where user_id = auth.uid() and shop_id = p_shop) then
    raise exception 'You are not signed in to that shop.';
  end if;
  if coalesce(p_qty, 0) < 1 then
    raise exception 'A sale needs a quantity of at least 1.';
  end if;
  if v_ts > now() + interval '1 day' then
    raise exception 'A sale cannot be dated in the future.';
  end if;

  if p_collection is not null then
    v_fulfil := case when p_collection->>'fulfilment' = 'pending' then 'pending' else 'collected' end;
    v_cname  := nullif(btrim(coalesce(p_collection->>'collector_name',  '')), '');
    v_cphone := nullif(btrim(coalesce(p_collection->>'collector_phone', '')), '');
    v_cid    := nullif(btrim(coalesce(p_collection->>'collector_id_no', '')), '');
    v_con    := nullif(p_collection->>'collect_on', '')::date;
    v_cat    := nullif(p_collection->>'collected_at', '')::timestamptz;
  end if;
  if v_fulfil = 'collected' and v_cat is null then v_cat := v_ts; end if;
  if v_fulfil = 'pending' then v_cat := null; end if;

  -- Insert first. If this ref has been seen, nothing below runs, so stock can
  -- never be deducted twice by a retry.
  insert into public.sales
    (shop_id, ts, code, name, qty, buyer, phone, paid, total, by_name, method,
     client_ref, fulfilment, collector_name, collector_phone, collector_id_no,
     collect_on, collected_at, handed_over_by)
  values
    (p_shop, v_ts, coalesce(nullif(p_code, ''), 'MANUAL'), p_name, p_qty,
     coalesce(p_buyer, ''), coalesce(p_phone, ''), coalesce(p_paid, true),
     coalesce(p_total, 0), p_by, coalesce(nullif(p_method, ''), 'Cash'),
     nullif(p_ref, ''), v_fulfil, v_cname, v_cphone, v_cid, v_con, v_cat,
     case when v_fulfil = 'collected' and v_cat is not null then p_by end)
  on conflict (shop_id, client_ref) where client_ref is not null do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.sales where shop_id = p_shop and client_ref = p_ref;
    select qty into v_after from public.inventory where shop_id = p_shop and code = p_code;
    return jsonb_build_object('sale_id', v_id, 'duplicate', true, 'remaining', v_after, 'short', false);
  end if;

  if v_stock then
    select qty into v_before from public.inventory
     where shop_id = p_shop and code = p_code for update;
    if found then
      v_short := coalesce(v_before, 0) < p_qty;
      update public.inventory set qty = greatest(qty - p_qty, 0)
       where shop_id = p_shop and code = p_code
      returning qty into v_after;
    end if;
  else
    select qty into v_after from public.inventory where shop_id = p_shop and code = p_code;
  end if;

  v_reason := coalesce(nullif(btrim(coalesce(p_reason, '')), ''), case
    when v_short then 'Sold with fewer in stock than the sale — check the count'
    when v_ts < now() - interval '24 hours' then
      'Entered later for an earlier date' || case when v_stock then '' else ' — stock not changed' end
    when not coalesce(p_deduct, false) and p_code is not null and p_code <> 'MANUAL'
         then 'Not deducted here'
  end);

  if p_code is not null and p_code <> 'MANUAL' then
    insert into public.stock_movements
      (shop_id, ts, code, type, qty, by_name, buyer, paid, remaining, reason)
    values
      (p_shop, v_ts, p_code, 'sale', p_qty, p_by, coalesce(p_buyer, ''), coalesce(p_paid, true), v_after, v_reason);
  end if;

  return jsonb_build_object('sale_id', v_id, 'duplicate', false, 'remaining', v_after, 'short', v_short);
end $$;

revoke all on function public.record_sale_synced(uuid, text, text, text, int, text, text, boolean, numeric, text, text, timestamptz, boolean, jsonb, text) from public, anon;
grant execute on function public.record_sale_synced(uuid, text, text, text, int, text, text, boolean, numeric, text, text, timestamptz, boolean, jsonb, text) to authenticated;


-- ---------------------------------------------------------------------
-- set_sale_collection — any staff member of the sale's shop
-- ---------------------------------------------------------------------
create or replace function public.set_sale_collection(
  p_sale_id uuid,
  p_by      text,
  p_patch   jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old     public.sales%rowtype;
  v_new_f   text;  v_name text;  v_phone text;  v_id text;
  v_on      date;  v_at timestamptz;  v_who text;
  v_changes jsonb := '{}'::jsonb;
begin
  select * into v_old from public.sales where id = p_sale_id for update;
  if not found then raise exception 'That sale no longer exists.'; end if;
  if not exists (select 1 from public.user_shops
                  where user_id = auth.uid() and shop_id = v_old.shop_id) then
    raise exception 'You are not signed in to that shop.';
  end if;
  if v_old.returned_at is not null then
    raise exception 'That sale was returned, so there is nothing to collect.';
  end if;

  v_new_f := case when p_patch ? 'fulfilment'
                  then (case when p_patch->>'fulfilment' = 'pending' then 'pending' else 'collected' end)
                  else v_old.fulfilment end;
  v_name  := case when p_patch ? 'collector_name'  then nullif(btrim(coalesce(p_patch->>'collector_name',  '')), '') else v_old.collector_name  end;
  v_phone := case when p_patch ? 'collector_phone' then nullif(btrim(coalesce(p_patch->>'collector_phone', '')), '') else v_old.collector_phone end;
  v_id    := case when p_patch ? 'collector_id_no' then nullif(btrim(coalesce(p_patch->>'collector_id_no', '')), '') else v_old.collector_id_no end;
  v_on    := case when p_patch ? 'collect_on'      then nullif(p_patch->>'collect_on', '')::date else v_old.collect_on end;

  if v_new_f = 'collected' then
    v_at  := case when p_patch ? 'collected_at' and nullif(p_patch->>'collected_at','') is not null
                  then (p_patch->>'collected_at')::timestamptz
                  else coalesce(v_old.collected_at, now()) end;
    if v_at > now() + interval '1 day' then raise exception 'The collection date cannot be in the future.'; end if;
    v_who := coalesce(v_old.handed_over_by, p_by);
  else
    v_at  := null;
    v_who := null;
  end if;

  if v_new_f is distinct from v_old.fulfilment       then v_changes := v_changes || jsonb_build_object('fulfilment',      jsonb_build_object('from', v_old.fulfilment,      'to', v_new_f)); end if;
  if v_name  is distinct from v_old.collector_name   then v_changes := v_changes || jsonb_build_object('collector_name',  jsonb_build_object('from', v_old.collector_name,  'to', v_name));  end if;
  if v_phone is distinct from v_old.collector_phone  then v_changes := v_changes || jsonb_build_object('collector_phone', jsonb_build_object('from', v_old.collector_phone, 'to', v_phone)); end if;
  if v_id    is distinct from v_old.collector_id_no  then v_changes := v_changes || jsonb_build_object('collector_id_no', jsonb_build_object('from', v_old.collector_id_no, 'to', v_id));    end if;
  if v_on    is distinct from v_old.collect_on       then v_changes := v_changes || jsonb_build_object('collect_on',      jsonb_build_object('from', v_old.collect_on,      'to', v_on));    end if;
  if v_at    is distinct from v_old.collected_at     then v_changes := v_changes || jsonb_build_object('collected_at',    jsonb_build_object('from', v_old.collected_at,    'to', v_at));    end if;

  if v_changes = '{}'::jsonb then raise exception 'Nothing was changed.'; end if;

  update public.sales
     set fulfilment = v_new_f, collector_name = v_name, collector_phone = v_phone,
         collector_id_no = v_id, collect_on = v_on, collected_at = v_at,
         handed_over_by = v_who
   where id = p_sale_id;

  -- Same trail as a money correction, but it does NOT set edited_at, so the
  -- sale is not labelled "Edited" just because somebody collected it.
  insert into public.sale_edits (shop_id, sale_id, edited_by, changes, reason)
  values (v_old.shop_id, p_sale_id, p_by, v_changes, 'Collection');

  return v_changes;
end $$;

revoke all on function public.set_sale_collection(uuid, text, jsonb) from public, anon;
grant execute on function public.set_sale_collection(uuid, text, jsonb) to authenticated;

select 'sale collection + offline sync installed' as result;

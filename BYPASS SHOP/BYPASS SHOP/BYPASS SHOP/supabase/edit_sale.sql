-- =====================================================================
-- EDIT A SALE (admin only) — with a record of who changed what
-- ---------------------------------------------------------------------
-- Paste once in the Supabase SQL editor. Safe to run twice.
--
-- What it adds
--   * sales.edited_at / edited_by   — shows "Edited" on the sale
--   * sale_edits                    — one row per correction: who, when,
--                                     which fields, old value -> new value
--   * edit_sale(...)                — the ONLY way to change a sale. It checks
--                                     the caller is an admin of the sale's shop
--                                     itself, so a hidden button is not what
--                                     protects the books.
--
-- Stock is NOT changed by an edit. If the quantity was wrong, correct the
-- count in Edit Parts, where it is recorded as its own movement.
-- =====================================================================

alter table public.sales
  add column if not exists edited_at timestamptz,
  add column if not exists edited_by text;

create table if not exists public.sale_edits (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid,
  sale_id    uuid not null,
  edited_at  timestamptz not null default now(),
  edited_by  text,
  changes    jsonb not null,      -- { "field": { "from": old, "to": new }, ... }
  reason     text
);
create index if not exists sale_edits_sale_idx on public.sale_edits (sale_id, edited_at desc);

alter table public.sale_edits enable row level security;
drop policy if exists "sale_edits_read" on public.sale_edits;
-- Readable by the shop's admins only; written only by edit_sale() below.
create policy "sale_edits_read" on public.sale_edits
  for select to authenticated using (public.is_shop_admin_of(shop_id));

create or replace function public.edit_sale(
  p_sale_id uuid,
  p_by      text,
  p_patch   jsonb,
  p_reason  text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old     public.sales%rowtype;
  v_changes jsonb := '{}'::jsonb;
  v_name    text;  v_buyer text;  v_phone text;  v_method text;
  v_qty     int;   v_total numeric;
  v_paid    boolean;
  v_ts      timestamptz;
begin
  select * into v_old from public.sales where id = p_sale_id for update;
  if not found then
    raise exception 'That sale no longer exists.';
  end if;

  if not public.is_shop_admin_of(v_old.shop_id) then
    raise exception 'Only an admin can edit a sale.';
  end if;

  if v_old.returned_at is not null then
    raise exception 'That sale was returned, so it no longer counts. Edit is not allowed on it.';
  end if;

  v_name   := coalesce(nullif(btrim(p_patch->>'name'), ''), v_old.name);
  v_buyer  := case when p_patch ? 'buyer'  then coalesce(p_patch->>'buyer',  '') else v_old.buyer  end;
  v_phone  := case when p_patch ? 'phone'  then coalesce(p_patch->>'phone',  '') else v_old.phone  end;
  v_method := case when p_patch ? 'method' then coalesce(nullif(p_patch->>'method',''), v_old.method) else v_old.method end;
  v_qty    := case when p_patch ? 'qty'    then greatest(1, (p_patch->>'qty')::int)      else v_old.qty   end;
  v_total  := case when p_patch ? 'total'  then greatest(0, (p_patch->>'total')::numeric) else v_old.total end;
  v_paid   := case when p_patch ? 'paid'   then (p_patch->>'paid')::boolean              else v_old.paid  end;
  v_ts     := case when p_patch ? 'ts'     then (p_patch->>'ts')::timestamptz            else v_old.ts    end;

  if v_name   is distinct from v_old.name   then v_changes := v_changes || jsonb_build_object('name',   jsonb_build_object('from', v_old.name,   'to', v_name));   end if;
  if v_buyer  is distinct from v_old.buyer  then v_changes := v_changes || jsonb_build_object('buyer',  jsonb_build_object('from', v_old.buyer,  'to', v_buyer));  end if;
  if v_phone  is distinct from v_old.phone  then v_changes := v_changes || jsonb_build_object('phone',  jsonb_build_object('from', v_old.phone,  'to', v_phone));  end if;
  if v_method is distinct from v_old.method then v_changes := v_changes || jsonb_build_object('method', jsonb_build_object('from', v_old.method, 'to', v_method)); end if;
  if v_qty    is distinct from v_old.qty    then v_changes := v_changes || jsonb_build_object('qty',    jsonb_build_object('from', v_old.qty,    'to', v_qty));    end if;
  if v_total  is distinct from v_old.total  then v_changes := v_changes || jsonb_build_object('total',  jsonb_build_object('from', v_old.total,  'to', v_total));  end if;
  if v_paid   is distinct from v_old.paid   then v_changes := v_changes || jsonb_build_object('paid',   jsonb_build_object('from', v_old.paid,   'to', v_paid));   end if;
  if v_ts     is distinct from v_old.ts     then v_changes := v_changes || jsonb_build_object('ts',     jsonb_build_object('from', v_old.ts,     'to', v_ts));     end if;

  if v_changes = '{}'::jsonb then
    raise exception 'Nothing was changed.';
  end if;

  update public.sales
     set name = v_name, buyer = v_buyer, phone = v_phone, method = v_method,
         qty = v_qty, total = v_total, paid = v_paid, ts = v_ts,
         edited_at = now(), edited_by = p_by
   where id = p_sale_id;

  insert into public.sale_edits (shop_id, sale_id, edited_by, changes, reason)
  values (v_old.shop_id, p_sale_id, p_by, v_changes, nullif(btrim(coalesce(p_reason, '')), ''));

  return v_changes;
end $$;

revoke all on function public.edit_sale(uuid, text, jsonb, text) from public, anon;
grant execute on function public.edit_sale(uuid, text, jsonb, text) to authenticated;

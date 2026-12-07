-- ============================================================
-- DELETED PARTS (with undo) + DELETING A SALE
--
-- Run once in: Supabase Dashboard > SQL Editor > New query > Run.
-- Safe to run again. Run AFTER the multishop files.
--
-- 1. DELETED PARTS
--    Deleting a part used to remove the row and keep only a one-line trail
--    (code, name, qty). That is enough to say "it was deleted" but not enough
--    to bring it back. Now, before a part is removed, a complete copy of its
--    row is filed here. The Inventory screen lists everything ever deleted -
--    however long ago - and one tap puts a part back exactly as it was
--    (details, photos, price, quantity).
--
--    Nothing here is ever purged by the app. A restored part is not erased
--    from this list either: it stays, marked restored, so the history of
--    what was deleted and brought back is complete.
--
-- 2. DELETING A SALE
--    An admin can delete any sale, including one that was marked returned.
--    The sale row goes from the sales register (so it leaves the lists and the
--    reports) but a complete copy is filed in deleted_sales first, so the
--    owner can always see what was removed, when and by whom.
--    Stock is NOT changed by deleting a sale - use "Returned" first if the
--    goods came back.
-- ============================================================

-- ---------- DELETED PARTS ----------
create table if not exists public.deleted_parts (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null,
  code         text not null,
  name         text,
  qty          int,
  snapshot     jsonb not null,            -- the whole inventory row, as it was
  deleted_at   timestamptz not null default now(),
  deleted_by   text,
  disposal     text,                      -- optional: where it went (may be blank)
  taken_by     text,
  logistics    text,
  reason       text,
  restored_at  timestamptz,
  restored_by  text
);

create index if not exists deleted_parts_shop_ts_idx
  on public.deleted_parts (shop_id, deleted_at desc);
create index if not exists deleted_parts_shop_code_idx
  on public.deleted_parts (shop_id, code);

alter table public.deleted_parts enable row level security;
drop policy if exists "shop_staff_all" on public.deleted_parts;
create policy "shop_staff_all" on public.deleted_parts
  for all to authenticated
  using (shop_id in (select public.my_shop_ids()))
  with check (shop_id in (select public.my_shop_ids()));

-- ---------- DELETED SALES ----------
create table if not exists public.deleted_sales (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null,
  sale_id       uuid,
  snapshot      jsonb not null,           -- the whole sales row, as it was
  was_returned  boolean not null default false,
  deleted_at    timestamptz not null default now(),
  deleted_by    text
);

create index if not exists deleted_sales_shop_ts_idx
  on public.deleted_sales (shop_id, deleted_at desc);

alter table public.deleted_sales enable row level security;
drop policy if exists "deleted_sales_read" on public.deleted_sales;
-- Readable by the shop's admins only. Written only by delete_sale() below.
create policy "deleted_sales_read" on public.deleted_sales
  for select to authenticated using (public.is_shop_admin_of(shop_id));

-- ---------- delete_sale() ----------
-- The ONLY way to delete a sale. The admin check is made here, in the database,
-- so a hidden button is not what protects the books.
create or replace function public.delete_sale(
  p_sale_id uuid,
  p_by      text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale public.sales%rowtype;
begin
  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then
    raise exception 'That sale no longer exists.';
  end if;

  if not public.is_shop_admin_of(v_sale.shop_id) then
    raise exception 'Only an admin can delete a sale.';
  end if;

  -- Keep a full copy first.
  insert into public.deleted_sales (shop_id, sale_id, snapshot, was_returned, deleted_by)
  values (v_sale.shop_id, v_sale.id, to_jsonb(v_sale), v_sale.returned_at is not null, p_by);

  delete from public.sales where id = p_sale_id;

  -- The matching line in the activity feed, so the sale does not live on there.
  delete from public.notifications
   where shop_id = v_sale.shop_id
     and type = 'sale'
     and code is not distinct from v_sale.code
     and abs(extract(epoch from (ts - v_sale.ts))) < 120;

  return jsonb_build_object(
    'name', v_sale.name,
    'qty', v_sale.qty,
    'total', v_sale.total,
    'was_returned', v_sale.returned_at is not null
  );
end $$;

revoke all on function public.delete_sale(uuid, text) from public, anon;
grant execute on function public.delete_sale(uuid, text) to authenticated;

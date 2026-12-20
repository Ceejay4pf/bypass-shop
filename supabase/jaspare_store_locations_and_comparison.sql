-- JASPARE AUTO: store-level stock, atomic transfers and cross-shop sales comparison.
-- Prerequisite: run supabase/multishop/01..06, supabase/owner_console.sql,
-- and the existing inventory, transfers and undo_and_activity setup so shops,
-- shop_id, owner security and returned_at exist.
-- Safe to re-run. Existing inventory quantities are preserved and seeded into their
-- recorded location (or Main Shop when no location was recorded).

create table if not exists public.inventory_location_stock (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  location_name text not null,
  qty integer not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  unique (shop_id, code, location_name),
  foreign key (shop_id, code) references public.inventory(shop_id, code) on delete cascade
);
create index if not exists inventory_location_stock_lookup
  on public.inventory_location_stock(shop_id, location_name, code);

alter table public.transfers add column if not exists from_location text;
alter table public.transfers add column if not exists to_location text;
alter table public.transfers add column if not exists received_by text;
alter table public.transfers add column if not exists transfer_ref text;

alter table public.inventory_location_stock enable row level security;
drop policy if exists inventory_location_stock_member_read on public.inventory_location_stock;
create policy inventory_location_stock_member_read on public.inventory_location_stock
  for select to authenticated using (shop_id in (select public.my_shop_ids()));
drop policy if exists inventory_location_stock_member_write on public.inventory_location_stock;
create policy inventory_location_stock_member_write on public.inventory_location_stock
  for all to authenticated using (public.is_shop_admin_of(shop_id))
  with check (public.is_shop_admin_of(shop_id));

-- One-time opening balance. Conflict means the operator has already allocated a
-- shelf balance manually, so re-running this migration never overwrites it.
insert into public.inventory_location_stock(shop_id, code, location_name, qty)
select i.shop_id, i.code,
       case
         when lower(trim(coalesce(i.location,''))) in ('city beans','city bins') then 'City Beans'
         when lower(trim(coalesce(i.location,''))) = 'godown' then 'Godown'
         else 'Main Shop' end,
       greatest(coalesce(i.qty,0),0)
  from public.inventory i
on conflict (shop_id, code, location_name) do nothing;

-- New stock added through the existing stock API lands in Main Shop. Transfers
-- move quantities between location rows and deliberately leave inventory.qty as
-- the total across all locations.
create or replace function public.seed_main_location_balance()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.inventory_location_stock(shop_id,code,location_name,qty)
    values(new.shop_id,new.code,'Main Shop',greatest(coalesce(new.qty,0),0))
    on conflict(shop_id,code,location_name) do nothing;
  elsif new.qty is distinct from old.qty then
    insert into public.inventory_location_stock(shop_id,code,location_name,qty)
    values(new.shop_id,new.code,'Main Shop',greatest(coalesce(new.qty,0)-coalesce(old.qty,0),0))
    on conflict(shop_id,code,location_name) do update
      set qty = greatest(inventory_location_stock.qty + (coalesce(new.qty,0)-coalesce(old.qty,0)),0), updated_at=now();
  end if;
  return new;
end; $$;
drop trigger if exists inventory_seed_main_location on public.inventory;
create trigger inventory_seed_main_location after insert or update of qty on public.inventory
for each row execute function public.seed_main_location_balance();

create or replace function public.transfer_store_stock(
  p_shop uuid, p_code text, p_from text, p_to text, p_qty integer, p_by text, p_note text default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_shop uuid; v_item public.inventory%rowtype; v_available integer; v_ref text;
begin
  v_shop := p_shop;
  if v_shop is null or v_shop not in (select public.my_shop_ids()) then
    raise exception 'Your active shop could not be verified.';
  end if;
  -- Any signed-in member of this shop may hand over stock; the RPC itself
  -- enforces membership and performs both balance updates atomically.
  if p_qty is null or p_qty < 1 then raise exception 'Enter a quantity greater than zero.'; end if;
  if nullif(trim(p_from),'') is null or nullif(trim(p_to),'') is null or p_from = p_to then
    raise exception 'Choose two different stock locations.';
  end if;
  select * into v_item from public.inventory where shop_id=v_shop and code=p_code for update;
  if not found then raise exception 'This part is not in the active shop inventory.'; end if;
  select qty into v_available from public.inventory_location_stock
   where shop_id=v_shop and code=p_code and location_name=p_from for update;
  v_available := coalesce(v_available,0);
  if v_available < p_qty then
    raise exception 'Only % unit(s) are available at %.', v_available, p_from;
  end if;
  update public.inventory_location_stock set qty=qty-p_qty,updated_at=now()
   where shop_id=v_shop and code=p_code and location_name=p_from;
  insert into public.inventory_location_stock(shop_id,code,location_name,qty)
   values(v_shop,p_code,p_to,p_qty)
   on conflict(shop_id,code,location_name) do update
     set qty=inventory_location_stock.qty+p_qty,updated_at=now();
  v_ref := 'TR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.transfers(shop_id,ts,direction,other_branch,code,item,qty,note,by_name,from_location,to_location,received_by,transfer_ref)
   values(v_shop,now(),'out',p_to,p_code,coalesce(v_item.name,concat_ws(' ',v_item.brand,v_item.model)),p_qty,p_note,p_by,p_from,p_to,p_by,v_ref);
  insert into public.stock_movements(shop_id,ts,code,type,qty,by_name,reason)
   values(v_shop,now(),p_code,'transfer',p_qty,p_by,'Moved from '||p_from||' to '||p_to||' ('||v_ref||')');
  return jsonb_build_object('reference',v_ref,'code',p_code,'qty',p_qty,'from',p_from,'to',p_to,
    'from_balance',(select qty from public.inventory_location_stock where shop_id=v_shop and code=p_code and location_name=p_from),
    'to_balance',(select qty from public.inventory_location_stock where shop_id=v_shop and code=p_code and location_name=p_to));
end; $$;
revoke all on function public.transfer_store_stock(uuid,text,text,text,integer,text,text) from public, anon;
grant execute on function public.transfer_store_stock(uuid,text,text,text,integer,text,text) to authenticated;

create or replace function public.get_shop_sales_comparison(p_from timestamptz, p_to timestamptz)
returns table(shop_id uuid, shop_name text, sales_count bigint, units_sold bigint, sales_total numeric)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_cross_shop_owner() then raise exception 'Cross-shop owner access is required.'; end if;
  return query
  select sh.id, sh.name, count(sa.id) filter (where sa.returned_at is null),
         coalesce(sum(sa.qty) filter (where sa.returned_at is null),0)::bigint,
         coalesce(sum(sa.total) filter (where sa.returned_at is null),0)::numeric
    from public.shops sh
    left join public.sales sa on sa.shop_id=sh.id and sa.ts >= p_from and sa.ts < p_to
   where sh.is_active=true
   group by sh.id,sh.name
   order by coalesce(sum(case when sa.returned_at is null then sa.total else 0 end),0) desc, sh.name;
end; $$;
revoke all on function public.get_shop_sales_comparison(timestamptz,timestamptz) from public, anon;
grant execute on function public.get_shop_sales_comparison(timestamptz,timestamptz) to authenticated;

-- The transfer ledger is read-only for staff; only the RPC can create a balanced move.
drop policy if exists transfers_all on public.transfers;
drop policy if exists shop_staff_all on public.transfers;
drop policy if exists transfers_member_read on public.transfers;
create policy transfers_member_read on public.transfers for select to authenticated
  using (shop_id in (select public.my_shop_ids()));

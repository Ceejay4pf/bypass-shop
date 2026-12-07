-- ============================================================
-- MOTORMATE / BYPASS SHOP — Customer Requests
-- Run once in: Supabase Dashboard → SQL Editor → New query → paste → Run.
-- SAFE TO RE-RUN. Every statement is "if not exists" or guarded.
--
-- WHAT THIS IS FOR
-- A notebook of what people ask for at the counter: what they wanted, whether the
-- shop had it, who asked. The screen ranks the most-asked things and pulls out the
-- ones the shop did NOT have — the sales that walked away.
--
-- IT DOES NOT TOUCH STOCK. Nothing here changes a quantity, a price or an account.
--
-- IT WORKS EITHER SIDE OF THE MULTI-SHOP MIGRATION, like SETUP_REMAINING.sql: if
-- public.shops exists, the table is born with shop_id and per-shop policies, so one
-- shop never reads another's requests. If it does not, it is a plain staff table.
-- ============================================================

create table if not exists public.customer_requests (
  id        uuid primary key default gen_random_uuid(),
  ts        timestamptz not null default now(),
  text      text not null,                 -- what the customer asked for, as typed
  key       text not null,                 -- the same ask in a standard form, for counting
  outcome   text not null default 'none'
              check (outcome in ('sold', 'had', 'none')),  -- sold | had it, no sale | didn't have it
  car       text,
  phone     text,
  note      text,
  by_name   text
);

-- shop_id: from birth when the database has shops; the table is new and empty, so
-- NOT NULL is safe here.
do $$
begin
  if to_regclass('public.shops') is not null then
    alter table public.customer_requests
      add column if not exists shop_id uuid references public.shops(id) on delete restrict;
    if not exists (select 1 from public.customer_requests where shop_id is null) then
      alter table public.customer_requests alter column shop_id set not null;
    end if;
  else
    alter table public.customer_requests add column if not exists shop_id uuid;
  end if;
end $$;

create index if not exists customer_requests_ts_idx   on public.customer_requests (ts desc);
create index if not exists customer_requests_key_idx  on public.customer_requests (key);
create index if not exists customer_requests_shop_idx on public.customer_requests (shop_id);

-- ---------- ROW LEVEL SECURITY ----------
alter table public.customer_requests enable row level security;

do $$
begin
  execute 'drop policy if exists "customer_requests_all" on public.customer_requests';
  execute 'drop policy if exists "shop_staff_all" on public.customer_requests';

  if to_regprocedure('public.my_shop_ids()') is not null then
    -- Multi-shop: any member of the shop, and nothing at all of another shop's.
    -- `with check` matters as much as `using`: without it a member could write a
    -- row stamped with a shop they do not belong to.
    execute 'create policy "shop_staff_all" on public.customer_requests for all to authenticated
               using (shop_id in (select public.my_shop_ids()))
               with check (shop_id in (select public.my_shop_ids()))';
  else
    execute 'create policy "customer_requests_all" on public.customer_requests
               for all to authenticated using (true) with check (true)';
  end if;
end $$;

-- ---------- REALTIME (a request recorded on one phone shows on the others) ----------
do $$ begin
  execute 'alter publication supabase_realtime add table public.customer_requests';
exception when others then null; end $$;

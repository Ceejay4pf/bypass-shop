-- Run once in Supabase SQL Editor (after stock_from_main.sql). Safe to re-run.
-- Admins/managers of jaspare-main only: see every shop's stock and credit debts,
-- and record a debt payment against accounts held in any shop.
begin;

create or replace function public.is_main_boss()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_shops u join public.shops s on s.id = u.shop_id
                  where u.user_id = auth.uid() and s.slug = 'jaspare-main'
                    and u.role in ('admin','manager'));
$$;

create or replace function public.all_shop_stock(p_query text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_main_boss() then raise exception 'Main shop admins and managers only.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select s.id shop_id, s.name shop, i.code, i.brand, i.model, i.name, i.cat, i.side,
           i.color, i.price, i.qty
      from public.inventory i join public.shops s on s.id = i.shop_id and s.is_active
     where coalesce(i.status,'Active') = 'Active' and coalesce(i.qty,0) > 0
       and not exists (select 1 from unnest(string_to_array(btrim(coalesce(p_query,'')),' ')) w
             where w <> '' and concat_ws(' ', s.name, i.code, i.cat, i.brand, i.model, i.series,
                   i.name, i.side, i.variant, i.color) not ilike '%'||w||'%')
     order by i.brand, i.model, i.name, s.name
     limit 100) x), '[]'::jsonb);
end $$;

create or replace function public.all_shop_debts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_main_boss() then raise exception 'Main shop admins and managers only.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select a.id, a.name, a.phone, a.balance, s.name shop
      from public.credit_accounts a join public.shops s on s.id = a.shop_id
     where a.balance > 0 order by a.created_at) x), '[]'::jsonb);
end $$;

-- One payment from a garage, spread over its accounts (oldest account first). Each
-- part is posted in the books of the shop that holds that account.
create or replace function public.collect_debt(
  p_accounts uuid[], p_amount numeric, p_method text, p_reference text, p_by text
) returns numeric language plpgsql security definer set search_path = public as $$
declare a record; v_left numeric := p_amount; v_pay numeric; v_owed numeric;
begin
  if not public.is_main_boss() then raise exception 'Main shop admins and managers only.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero.'; end if;
  perform 1 from public.credit_accounts where id = any(p_accounts) for update;
  select coalesce(sum(balance),0) into v_owed from public.credit_accounts where id = any(p_accounts);
  if p_amount > v_owed then raise exception 'That is more than is owed (KSh %).', v_owed; end if;
  for a in select id, shop_id, balance from public.credit_accounts
            where id = any(p_accounts) and balance > 0 order by created_at loop
    exit when v_left <= 0;
    v_pay := least(a.balance, v_left);
    update public.credit_accounts set balance = balance - v_pay where id = a.id;
    insert into public.credit_txns
      (shop_id, account_id, kind, amount, method, reference, description, balance_after, by_name)
    values (a.shop_id, a.id, 'payment', v_pay, p_method, p_reference,
            'Received at Jaspare Auto main shop', a.balance - v_pay, p_by);
    v_left := v_left - v_pay;
  end loop;
  return v_owed - p_amount;
end $$;

revoke all on function public.all_shop_stock(text), public.all_shop_debts(),
  public.collect_debt(uuid[],numeric,text,text,text) from public, anon;
grant execute on function public.all_shop_stock(text), public.all_shop_debts(),
  public.collect_debt(uuid[],numeric,text,text,text) to authenticated;
commit;

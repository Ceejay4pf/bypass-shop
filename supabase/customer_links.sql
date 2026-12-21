-- Run once. Online copies of receipts/quotations, and customer enquiries.
begin;
create table if not exists public.shared_docs (
  token text primary key check (length(token) = 32), html text not null check (length(html) < 300000),
  created_at timestamptz not null default now());
create table if not exists public.customer_inbox (
  id uuid primary key default gen_random_uuid(), ts timestamptz not null default now(),
  shop_id uuid not null references public.shops(id), name text not null, phone text not null,
  message text not null, channel text not null, ref text, answered_at timestamptz);
alter table public.shared_docs enable row level security;
alter table public.customer_inbox enable row level security;

drop policy if exists docs_add on public.shared_docs;
create policy docs_add on public.shared_docs for insert to authenticated
  with check (exists (select 1 from public.user_shops where user_id = auth.uid()));
drop policy if exists inbox_staff on public.customer_inbox;
create policy inbox_staff on public.customer_inbox for all to authenticated
  using (exists (select 1 from public.user_shops u join public.shops s on s.id = u.shop_id
    where u.user_id = auth.uid() and (u.shop_id = customer_inbox.shop_id or s.slug = 'jaspare-main')));

-- A customer can open one document only with its long random token.
create or replace function public.get_shared_doc(p_token text)
returns text language sql stable security definer set search_path = public as
  $$ select html from public.shared_docs where token = p_token $$;

create or replace function public.send_enquiry(
  p_shop text, p_name text, p_phone text, p_message text, p_channel text, p_ref text)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from public.shops where slug = p_shop;
  if v is null then raise exception 'Shop not found.'; end if;
  if length(btrim(p_name)) = 0 or length(btrim(p_message)) = 0 or p_phone !~ '^\+?[0-9 ]{9,15}$'
     or length(p_name) > 80 or length(p_message) > 1000 or length(coalesce(p_ref,'')) > 40
    then raise exception 'Check your name, phone number and message.'; end if;
  if (select count(*) from public.customer_inbox
       where phone = p_phone and ts > now() - interval '1 day') >= 10
    then raise exception 'Too many messages today. Please call the shop.'; end if;
  insert into public.customer_inbox (shop_id, name, phone, message, channel, ref)
  values (v, p_name, p_phone, p_message, p_channel, p_ref);
end $$;
grant execute on function public.get_shared_doc(text),
  public.send_enquiry(text,text,text,text,text,text) to anon, authenticated;
commit;

-- PHONE ALERTS. Run once in Supabase SQL Editor. Safe to re-run.
-- BEFORE RUNNING: change the two values marked  <<< CHANGE  in the push_config insert below.
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_sub_own on public.push_subscriptions;
create policy push_sub_own on public.push_subscriptions for select to authenticated using (user_id = auth.uid());

-- Where the sending function lives, and the password the database uses to wake it.
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  url text not null,
  secret text not null
);
alter table public.push_config enable row level security;   -- no policies: the database only
insert into public.push_config (id, url, secret) values (
  1,
  'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-push',   -- <<< CHANGE (your project address)
  'CHANGE-ME-LONG-RANDOM-PASSWORD'                                 -- <<< CHANGE (any long random text; same one goes in the function)
) on conflict (id) do nothing;

create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'Incomplete subscription.';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.drop_push_sub(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;
grant execute on function public.save_push_sub(text, text, text), public.drop_push_sub(text) to authenticated;

-- The database taps the sending function whenever something worth a pop-up is saved.
-- A failure here must NEVER stop a sale or a message from saving, so it swallows errors.
create or replace function public.push_notify()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  select url, secret into c from public.push_config where id = 1;
  if c.url is null or c.url like '%YOUR-PROJECT-REF%' or c.secret like 'CHANGE-ME%' then return new; end if;
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('table', TG_TABLE_NAME, 'record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret));
  return new;
exception when others then
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['notifications', 'messages', 'customer_inbox', 'customer_requests'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists push_alert on public.%I', t);
      execute format('create trigger push_alert after insert on public.%I for each row execute function public.push_notify()', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

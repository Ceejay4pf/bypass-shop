-- Run once in Supabase SQL Editor (after customer_requests.sql). Safe to re-run.
-- Posts every customer request to the staff feed as "Customer Assistant",
-- plus a daily round-up at 6:00 pm Nairobi time (15:00 UTC).

create or replace function public.post_request_to_feed()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_shop uuid := nullif(to_jsonb(new)->>'shop_id','')::uuid; v_name text;
begin
  select name into v_name from public.shops where id = v_shop;
  insert into public.messages (user_id, author, body, shop_id, shop_name)
  values (null, 'Customer Assistant',
    'Hey team! A customer' || coalesce(' at ' || v_name, '') || ' just asked for: ' || new.text
    || coalesce(' (car: ' || nullif(new.car,'') || ')', '')
    || case new.outcome when 'none' then E'.\nWe did not have it. Who can source it?'
                        when 'had' then E'.\nWe had it, but no sale was made.'
                        else E'.\nSold. Nice one!' end
    || coalesce(E'\nNote: ' || nullif(new.note,''), '')
    || coalesce(E'\nAsked by staff: ' || nullif(new.by_name,''), ''),
    v_shop, v_name);
  return new;
exception when others then
  raise warning 'request feed post failed: %', sqlerrm;
  return new;  -- the request itself must still save
end $$;

drop trigger if exists customer_request_to_feed on public.customer_requests;
create trigger customer_request_to_feed after insert on public.customer_requests
  for each row execute function public.post_request_to_feed();

create or replace function public.post_daily_requests()
returns void language sql security definer set search_path = public as $$
  insert into public.messages (author, body, shop_id, shop_name)
  select 'Customer Assistant',
         'Today''s round-up' || coalesce(' for ' || s.name, '') || ': ' || count(*) || E' request(s).\n'
         || string_agg('- ' || r.text || coalesce(' (' || nullif(r.car,'') || ')', '')
              || case r.outcome when 'none' then ': not in stock' when 'had' then ': no sale' else ': sold' end,
              E'\n' order by r.ts),
         s.id, s.name
    from public.customer_requests r left join public.shops s on s.id = r.shop_id
   where (r.ts at time zone 'Africa/Nairobi')::date = (now() at time zone 'Africa/Nairobi')::date
   group by s.id, s.name;
$$;
revoke all on function public.post_daily_requests() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('daily-customer-requests', '0 15 * * *', 'select public.post_daily_requests()');

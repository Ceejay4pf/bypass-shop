-- 1) Supabase > Authentication > Users > Add user:  jasparembugua@bypassshop.co  (tick Auto Confirm)
-- 2) Run this. It makes that account an admin of every shop. Safe to re-run.
insert into public.profiles (id, full_name, email_verified, approved)
select id, 'Jaspare Mbugua', true, true from auth.users where email = 'jasparembugua@bypassshop.co'
on conflict (id) do update set approved = true, email_verified = true;

insert into public.user_shops (user_id, shop_id, role)
select u.id, s.id, 'admin' from auth.users u cross join public.shops s
where u.email = 'jasparembugua@bypassshop.co'
  and not exists (select 1 from public.user_shops x where x.user_id = u.id and x.shop_id = s.id);

update public.user_shops set role = 'admin'
where user_id = (select id from auth.users where email = 'jasparembugua@bypassshop.co');

-- Run once. Records the KSh 2,000 workers' car fuel in main shop expenses, Monday to
-- Saturday at 8 pm Nairobi, starting from the day this is run (nothing backdated).
create extension if not exists pg_cron;
select cron.schedule('daily-car-fuel', '0 17 * * 1-6', $c$
  insert into public.expenses (shop_id, spent_on, category, description, amount, method, reference, by_name)
  select s.id, (now() at time zone 'Africa/Nairobi')::date, 'Transport', 'Workers'' car fuel, Kiambu',
         2000, 'Cash', 'CARFUEL', 'Auto'
    from public.shops s where s.slug = 'jaspare-main'
$c$);

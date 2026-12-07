-- =====================================================================
-- RENAME: Jaspare shop  ->  'Motormate Auto Spares Shop'
-- ---------------------------------------------------------------------
-- The name printed on every receipt, quotation and header comes from the
-- database row, so changing the app code alone is not enough: paste this
-- once in the Supabase SQL editor. Safe to run twice.
--
-- Matched on SLUG. The slug 'jaspare-auto' deliberately stays: it is in
-- every link already shared, and login emails (@bypassshop.co) are
-- account identities, not wording, so they are left alone too.
-- =====================================================================
update public.shops
   set name = 'Motormate Auto Spares Shop'
 where slug = 'jaspare-auto'
   and name is distinct from 'Motormate Auto Spares Shop';

-- Letterhead, if the multishop letterhead step (08) was run.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema='public' and table_name='shops' and column_name='tagline') then
    -- nothing to rewrite: tagline/phone/location are not the old name
    null;
  end if;
  if exists (select 1 from information_schema.columns
              where table_schema='public' and table_name='messages' and column_name='shop_name') then
    update public.messages
       set shop_name = 'Motormate Auto Spares Shop'
     where shop_name in ('Bypass Shop Jaspare Branch','Jaspare Auto','Jaspare Auto Bypass Shop');
  end if;
end $$;

select slug, name from public.shops order by name;

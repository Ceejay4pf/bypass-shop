select
  (select count(*) from public.inventory)                                            as rows_all,
  (select count(*) from public.inventory where coalesce(status,'Active') = 'Active')  as rows_active,
  (select string_agg(distinct coalesce(status,'<null>'), ' | ') from public.inventory) as statuses,
  (select count(*) from public.inventory where coalesce(qty,0) < 0)                   as negative_qty,
  (select count(*) from public.inventory where qty is null)                           as null_qty,
  (select max(coalesce(qty,0)) from public.inventory)                                 as max_qty,
  (select coalesce(sum(coalesce(qty,0)),0) from public.inventory)                     as units_all,
  (select coalesce(sum(coalesce(qty,0)),0) from public.inventory
     where coalesce(status,'Active') = 'Active')                                      as units_active,
  (select count(*) from public.shops)                                                 as shops_all,
  (select count(*) from public.shops where is_active)                                 as shops_active,
  (select count(*) from public.inventory i
     left join public.shops s on s.id = i.shop_id where s.id is null)                 as orphan_rows,
  (select count(*) from public.inventory i
     join public.shops s on s.id = i.shop_id where not s.is_active)                    as rows_inactive_shop,
  (select count(*) from public.inventory where shop_id is null)                        as null_shop_id,
  (select count(*) from public.part_categories)                                        as cats_all,
  (select count(*) from public.inventory i where not exists (
     select 1 from public.part_categories c
      where c.shop_id = i.shop_id and c.key = i.cat))                                  as parts_with_no_section;

select s.slug,
       (select count(*) from public.inventory i where i.shop_id = s.id)                    as parts,
       (select coalesce(sum(coalesce(i.qty,0)),0) from public.inventory i
          where i.shop_id = s.id)                                                          as units,
       (select count(*) from public.inventory i where i.shop_id = s.id and coalesce(i.qty,0) = 0) as zero_qty,
       (select count(*) from public.part_categories c where c.shop_id = s.id)              as sections_named,
       (select count(distinct i.cat) from public.inventory i where i.shop_id = s.id)        as sections_used,
       (select count(*) from public.inventory i where i.shop_id = s.id and not exists (
          select 1 from public.part_categories c
           where c.shop_id = i.shop_id and c.key = i.cat))                                 as parts_no_section,
       (select string_agg(x.cat, ',' order by x.cat) from (
          select distinct i.cat from public.inventory i
           where i.shop_id = s.id and not exists (
             select 1 from public.part_categories c
              where c.shop_id = i.shop_id and c.key = i.cat)) x)                            as orphan_keys
  from public.shops s
 where s.is_active
 order by s.slug;

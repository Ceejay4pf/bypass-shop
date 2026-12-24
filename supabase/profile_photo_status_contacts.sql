-- Run once in the Supabase SQL Editor, after staff_profiles.sql, staff_directory.sql and profile_photo_views.sql. Safe to re-run.
alter table public.staff_profiles add column if not exists status text;

insert into public.staff_contacts (shop_id, dept, name, role, phone)
select s.id, v.dept, v.name, v.role, v.phone
from public.shops s, (values
  ('Management','Jaspare Auto','Owner / management','0729695400'),
  ('Management','Jaspare Auto','Owner / management','0724450852'),
  ('Management','Jaspare Auto','Owner / management','0718223756'),
  ('Staff','Kmwangi','Staff','0798403460'),
  ('Staff','Blighton Ndegwa','Staff','+254756009446'),
  ('Staff','Dan','Staff','0723848062'),
  ('Staff','Kim','Staff','0101203043'),
  ('Staff','Kym','Staff','+254714192239'),
  ('Staff','Mugo','Staff','+254755075308'),
  ('Staff','Brayo','Staff','+254740099739')
) as v(dept, name, role, phone)
where s.slug = 'jaspare-main'
  and not exists (select 1 from public.staff_contacts c where c.shop_id = s.id and c.phone = v.phone);

notify pgrst, 'reload schema';

alter table public.receipts add column if not exists buyer_pin text;
alter table public.receipts add column if not exists buyer_name text;
notify pgrst, 'reload schema';

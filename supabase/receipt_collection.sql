-- Jaspare Auto: optional customer collection acknowledgement and separate delivery charges.
-- Safe to re-run. Existing receipts remain valid; all new fields are nullable/defaulted.
alter table public.receipts add column if not exists delivery_fee numeric not null default 0;
alter table public.receipts add column if not exists delivery_fee_payer text;
alter table public.receipts add column if not exists collection_status text not null default 'not_requested';
alter table public.receipts add column if not exists collection_method text;
alter table public.receipts add column if not exists recipient_name text;
alter table public.receipts add column if not exists recipient_phone text;
alter table public.receipts add column if not exists collection_at timestamptz;
alter table public.receipts add column if not exists collection_signature text;
alter table public.receipts add column if not exists collection_signature_source text;
alter table public.receipts add column if not exists collection_note text;

-- Keep acknowledgement states constrained to the four agreed optional states.
do $$ begin
  alter table public.receipts add constraint receipts_collection_status_check
    check (collection_status in ('signed','declined','not_requested','pending'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.receipts add constraint receipts_delivery_fee_payer_check
    check (delivery_fee_payer is null or delivery_fee_payer in ('customer','shop','shared'));
exception when duplicate_object then null; end $$;

-- Tell the API layer about the new columns. Without this, Supabase can keep
-- answering "column ... not found in the schema cache" for a minute or more
-- after the ALTER TABLE, and receipts that use the new fields fail to save.
notify pgrst, 'reload schema';

-- Check it worked: this should list all ten columns.
select column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'receipts'
  and column_name in ('delivery_fee','delivery_fee_payer','collection_status','collection_method',
                      'recipient_name','recipient_phone','collection_at','collection_signature',
                      'collection_signature_source','collection_note')
order by column_name;

# More than one shop in one database

Five independent shops share one Supabase project while keeping their operational
inventory, sales, receipts and finances separated: Motomate Auto Spares Shop, Sure Fit
Auto Spares Ltd, Jeyden Auto Spares, Quick Jet Auto Spares and Just Spare Auto — Main
Shop (Link 5).

Steps 1–11 establish the multi-shop foundation. Step 12 creates the reusable
`public.add_shop(...)` function; steps 12–15 add Jeyden, Quick Jet and Just Spare Auto
Main Shop. The app reads `public.shops`, so a shop becomes available when its database
row exists; the Vercel deploy and the Supabase migration are separate operations.

The plan these files came from, with the reasoning and the alternatives that were
rejected, is `../MULTI_SHOP_PLAN.md`. This file is just how to run them.

---

## Where to paste this

Supabase Dashboard → **SQL Editor** → **New query** → paste one file → **Run**.
One file at a time, in order, reading the `NOTICE` output as it goes.

### Which account

**Project `loliaseckqpqjoqiwyiq`, named "BYPASS JASPRE SHOP", in organisation
`rrpyekscovkwkolooovw`** — all three read straight out of
`supabase/.temp/linked-project.json`, written by the CLI when the project was linked.

That organisation is **not** the one the app is being developed from. The
`addamsjmk-cmyk` login is told *"You do not have access to this project"*, and its
own org lists only `addamsjmk-cmyk's Project` and `mevril auto part`. The management
token in this repo returns `401 Unauthorized`, so the owner's email cannot be read
back from the API.

To find the right login, open **https://supabase.com/dashboard/org/rrpyekscovkwkolooovw**
in each candidate account: the one that owns it sees the org and a project called
"BYPASS JASPRE SHOP", and every other account gets a no-access page. The likeliest
candidate is whoever holds `Ceejay4pf` on GitHub, since that account owns the repo
Vercel deploys from. `charles.mbuguajmk@gmail.com` appears in this codebase only as
the **Resend** account owner (`OWNER_EMAIL` in `supabase/functions/notify-admin/`) —
that is a mail account, not evidence about Supabase.

Until they are run, nothing changes: the app keeps working exactly as it does today,
the shop picker still appears, Jaspare works fully, and Surefit is listed but says
it is not open yet. That is not a workaround — it is the design. The frontend never
assumes the migration has happened.

## The order, and why it is this order

| | File | What it guarantees |
|---|---|---|
| 1 | `01_shops_branches_members.sql` | `shops`, `branches`, `user_shops`, the three helper functions, and every existing account placed in Jaspare so nobody is locked out. **Touches no existing table.** |
| 2 | `02_shop_id_columns.sql` | `shop_id` on 16 tables, backfilled to Jaspare, NOT NULL, indexed — plus a temporary default so the currently-deployed app keeps writing. |
| 3 | `03_keys_and_uniqueness.sql` | The keys that assumed one business: `inventory.code`, `part_categories.key`, `expense_categories.name`, one-row `finance_opening`, and globally-unique quote / receipt / order numbers. |
| 4 | `04_functions_and_views.sql` | The functions that would have been *wrong* rather than broken — `add_stock`, `sell_item`, `set_qty`, `undo_sale`, the numbering, the public catalogue views, `place_customer_order`, `order_lookup`. |
| 5 | `05_policies.sql` | The database itself refusing to show one shop's rows to the other. |
| 6 | `06_drop_temp_defaults.sql` | A forgotten `shop_id` becomes a loud error instead of a silent write into Jaspare. |
| — | `07_surefit_first_admin.sql` | Separate, hand-edited: Surefit's first admin. |
| 8 | `08_shop_letterhead.sql` | The letterhead in the database instead of the code: name, tagline, address, P.O. box, phones, footer. Both shops print their own details — before this, one of them printed the other's. |
| 9 | `09_shared_staff_feed.sql` | **Deliberately gives up privacy on one table.** The staff feed becomes one room both shops read, so a counter can ask the other shop about a part instead of ringing. Writing stays truthful. Re-run 05 to reverse it. |
| 10 | `10_shop_names.sql` | What each shop is called, on every receipt and quotation. Jaspare becomes **Bypass Shop Jaspare Branch**; Sure Fit gets the word 08 left out and becomes **Sure Fit Auto Spares Ltd**. Also corrects the names 09 stamped onto messages already sent. The seven branches are untouched. |
| 11 | `11_per_shop_activity.sql` | Staff Activity for **one** shop. The old no-argument form read every notification the signed-in person is an admin of, which for an admin of two shops is both shops' work added together under one name. |
| 12 | `12_jeyden_third_shop.sql` | **Paste and run, nothing to edit.** Builds `public.add_shop(...)` — the machine every shop after this one is added with — then calls it once for **Jeyden Auto Spares**: its own numbering from 1, its own eleven expense categories, no branches, no stock. Jaspare's `JEY` branch row is left exactly where it is. It returns one row of plain English saying what exists, who can sign in, and that Jaspare's branches still read 7. |

Every file is safe to re-run. If one stops half way, fix the cause and run it again
from the top.

**4 before 5 on purpose.** A policy body is checked when it is created, and the
policies lean on helpers and columns that steps 1–4 put there. Locking the doors
before the keys are cut fails with an error message that mentions receipts and says
nothing about the missing function.

## Steps 1 to 6 belong in one sitting

Step 2 makes `shop_id` NOT NULL. Between that moment and the new frontend going
live, the running app is inserting rows with no shop on them — which is why step 2
adds a temporary default of Jaspare's id, and why step 6 takes it away again.

So: paste 1 → 6, then confirm the app is live and a sale goes through. If the deploy
is going to be delayed, stop after 5 and run 6 later — the default is harmless while
only Jaspare has data. It stops being harmless the day Surefit has its first part.

## What Surefit is on day one

An admin, no other staff, no branches, no stock, eleven expense categories, and its
own numbering starting at 0001. Its customer page shows an empty shelf, which is the
truth. Nothing of Jaspare's leaks into it.

Its address is `/surefit-autoparts` for customers and
`/surefit-autoparts/login` for staff. Jaspare's old links — the bare address,
`/shop`, `/parts`, `/login` — all keep working and all still mean Jaspare, because
they are already printed on things and already sent to people.

## Adding shop number four

After step 12 there is no file to write and nothing to hand-edit. One line:

```sql
select public.add_shop('jaspare-auto-main', 'Jaspare Auto',
                       'Kirinyaga Road', 'The main shop',
                       '+254700000000', '+254 700 000 000');
```

It creates the row, seeds the numbering at 1, seeds the eleven expense categories,
makes the right people admins, and returns a paragraph telling you what it did. Safe
to re-run: a second call changes nothing except fields you corrected. `add_shop` is
revoked from `anon` and `authenticated`, so it exists only for whoever is holding the
database — a browser cannot reach it.

### Who becomes the first admin, and why it is worked out rather than typed

`07_surefit_first_admin.sql` had a blank to fill in, and a shop created with that
blank empty is a shop with **no members**: it appears in the picker, nobody can sign
in, and the only explanation is a `NOTICE` nobody reads.

So step 12 decides instead: **whoever is already an admin of every other shop becomes
an admin of the new one.** That set is the owner, and it is the only answer that can
be computed rather than guessed. If the set is empty nothing is invented — the shop is
still created, and the returned paragraph says `NOBODY CAN SIGN IN YET`, lists every
admin that exists, and gives the exact line to run with an email in it:

```sql
select public.add_shop('their-slug','Their Name',null,null,null,null,null,null,
                       'them@example.com');
```

That last argument always wins over the rule above, for the case where somebody has
actually said who it should be.

**This still cannot be done from inside the app, on purpose.** Step 05's policy on
`user_shops` checks `is_shop_admin_of(shop_id)` against the row being written, so an
admin of one shop cannot add anybody to another. A shop that can grant itself
membership of another shop is not three shops — it is one with three names. Handing
out the first membership is the one act that has to happen at the database, and after
it the new admin adds their own staff from inside the app and never opens this folder
again.

## The three things worth checking afterwards

Signed in as ordinary **Jaspare** staff:

```sql
select count(*) from public.inventory;   -- ~604
select count(*) from public.inventory
 where shop_id = (select id from public.shops where slug = 'surefit-autoparts');
-- must be 0, now and forever
```

Then the numbering, which is the one that bites quietly:

```sql
select public.next_receipt_number((select id from public.shops where slug='jaspare-auto'));
-- must be HIGHER than the highest number already in public.receipts
```

And step 6's whole purpose — this should **fail**:

```sql
insert into public.part_categories (key, label, sort) values ('ZZZ','test',1);
-- expect: null value in column "shop_id" violates not-null constraint
```

## Two things these files do not do

**No `branch_id` on any data table.** `shops → branches` is real after step 1.
`branches → data` is not, because stamping a branch onto 604 parts and every past
sale would mean guessing — and a month later the guess would be indistinguishable
from a count somebody actually took. It is a second, smaller migration for the day
somebody knows which branch holds what.

**Five of the seven branches are not seeded.** Only the two the live app names as
real places (`MAIN`, `JEY`) are created. The other five exist as a hardcoded array
in one prototype file with no stock behind them; each is one `insert` whenever it
becomes real.


## Jaspare Auto — the main shop with two stores (step 16)

Run `16_jaspare_main_with_two_stores.sql` after steps 01–14. Step 15 is superseded and must not be run.

- **Jaspare Auto — Main Shop** (`jaspare-main`): its own stock.
- **City Beans — Store 1** (`jaspare-city-beans`) and **Go Down — Store 2** (`jaspare-go-down`): each a real shop with its own stock, sales, receipts and books, linked to the main shop by `shops.parent_shop_id`.
- Admins and managers of the main shop get the same role in both stores, so one account opens each shelf separately. Re-run `select public.sync_group_members('jaspare-main');` after adding someone to the main shop.
- `/jaspare-main` opens a hub (main shelf, City Beans, Go Down) instead of the ordinary door. Admins see **Compare Stores** inside the main shop: stock, sales and ranking by person, by period.
- No stock is moved or copied. Existing stock stays where it is. If the step-15 row was already created it is renamed, not duplicated.

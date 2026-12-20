# Merge and receipt-collection completion (20 December 2026)

## Merge
Both archives (`corrected-2026-12-19` and `updated-2026-12-20`) were compared file by file.
The 12-20 project contained every 12-19 correction plus Link 5 (Just Spare Auto — Main Shop),
so it is the base. Nothing from the 12-19 project was lost. The only file that existed only in
the older archive was a real `.env`; it is deliberately not carried over (keys belong in
Vercel → Environment Variables, and `.env.example` documents the names).

## What was found when the receipt-collection work was checked
- `supabase/receipt_collection.sql` was correct and matches the SQL supplied, but it is only
  storage. `api.js` could read and write the fields, yet **no screen used them**: there was no
  delivery-fee box, no signature control, and nothing printed. That is why nothing was visible
  on the live system.
- Even after running the SQL, Supabase can keep rejecting the new columns until its schema cache
  reloads. The SQL now ends with `notify pgrst, 'reload schema';` and a check query.

## Added
- `src/lib/receiptCollection.js` — rules, validation, and the printed block (tested).
- `src/CollectionPanel.jsx` — delivery charge + payer; signature status (not requested / pending /
  signed / declined); touch signature pad; upload of a customer-supplied image; "from WhatsApp" image,
  labelled as an image and not a verified digital signature.
- Receipt screen: panel wired in; delivery charge on its own line and "Amount payable" when the customer
  pays it; printed collection confirmation linked to the receipt number; WhatsApp text includes the charge.
- Past receipts: Signed / Declined / Pending and Delivery badges; duplicate copies reprint the same blocks.
- `api.saveReceipt`: if the database has not had the SQL, the error now says which file to run.
- `tests/receipt-collection.test.js` (8 tests). `npm test`: 37 passing.
- `public/sw.js` cache bumped to v80 so phones fetch the new screens.

## Rules kept
- A signature is optional. Only "Signed" with no signature stops a save, since that would print a false claim.
- `receipts.total` stays the price of the goods. Delivery is separate, so the Z-report and sales figures do not include it.
- Delivery paid by the **shop** or **shared** is recorded and printed but not added to the customer's bill
  (no split is recorded anywhere, so none is assumed).
- VAT is not applied to the delivery charge.
- Signatures are stored as small PNGs (about 150 KB maximum) in the receipt row.

## Verification
- `npm test`: 37 passed. Every changed file compiles, and the whole app bundles with all imports resolving.
- `npm run build` itself was not run (no registry access here). Run `npm ci && npm test && npm run build` first.

## To go live (two separate steps)
1. Supabase SQL Editor, in this order: `supabase/receipt_collection.sql`, then (if Link 5 is wanted)
   `supabase/multishop/15_just_spare_auto_main_shop.sql`.
2. Push to GitHub so Vercel deploys. Supabase SQL is never deployed by Vercel.

## Jaspare Auto main shop with City Beans (Store 1) and Go Down (Store 2)
- Replaces the standalone "Link 5 — Just Spare Auto". Migration `16_jaspare_main_with_two_stores.sql`; step 15 is now a do-not-run notice.
- Each store is a real shop (own stock, sales, receipts, books); main-shop admins/managers are members of both, so each shelf opens separately.
- `/jaspare-main` opens a hub instead of the ordinary door; the picker nests the stores under the main shop.
- **Compare Shops** (admins/managers of Jaspare Auto main OR Motomate): stock and sales for the main shop, both stores AND the other shops plus ranking by person, for today / week / month / last month / year. Served by `group_overview`, which the database restricts to the main shop's admins and managers.
- 45 tests pass; app bundles. Not run against a live database.
- Assumptions to confirm: store names spelled as dictated ("City Beans", "Go Down"); existing `jaspare-auto` shop is unchanged; main-shop staff who are not admin/manager see the main shelf only.
- Motomate Auto Spares (`jaspare-auto`) has the same reach as the main shop: its admins/managers are added to the main shop and both stores by `sync_group_members`, and get Compare Shops. Sure Fit, Jeyden and Quick Jet admins do NOT get this; their performance is visible to the two oversight shops only.

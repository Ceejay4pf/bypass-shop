# Moving stock from the main shop, and selling a part that is at the main shop (20 December 2026)

Run `supabase/stock_from_main.sql` once in the Supabase SQL editor (after multishop step 16 and
`sale_collection_offline.sql`). Until then nothing below appears and everything else works as before.

## 1. Move stock, with a date (Branch Transfers → Move stock)
- Pick a part on this shelf, the shop it goes to, the quantity and the date it moved (today or earlier).
- The pieces come off this shop's shelf and go onto the other shop's shelf. Both shops' Inventory Ledger
  show it, and both shops get a transfer record with that date, marked "Stock moved".
- Who: an admin or manager of the shop the stock is leaving. Where: the main shop, its stores
  (City Beans, Go Down) and Motomate. Other businesses are not part of this.
- A moved record cannot be deleted from the list (two shelves changed); move the pieces back instead.
- "Record transfer" is unchanged: still a note that changes no counts.

## 2. Selling a part that is at the main shop (Sales)
- On the Sales screen at a store, "Not on our shelf? Look in the main shop" searches the main shop's
  in-stock parts (name, price, quantity only).
- Confirming moves the pieces to the selling shop and records an ordinary sale there in one step: the
  sale is the selling shop's, the main shop's count goes down, and the ledger and transfer records on
  both sides show where the part came from. Receipt, Undo, M-Pesa and the books work as for any sale.
- Needs a connection (the main shop's count is checked at that moment). Any member of the selling
  shop can do this, only from the main shop, only for what the main shop has, and it is logged with
  their name and the date.

## Same part, different codes
Each shop numbers its own parts. The receiving shelf is matched on what the part is (category, brand,
model, side, variant, year, colour, name), not the code alone. If it is there, the pieces are added; if
not, it is created with the same code when free, or the shop's next number when not.

## Files
New: `supabase/stock_from_main.sql`. Edited: `src/tabs.jsx` (TransfersTab, SellTab), `src/lib/api.js`,
`src/App.jsx` (sale message). Tests: `node --test` 60 passed; the SQL could not be run here and has
not been tried against a database, so try it on one move before relying on it.

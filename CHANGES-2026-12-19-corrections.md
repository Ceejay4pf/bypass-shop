# Corrections to the 19 Dec 2026 upgrade

The upgrade's features were kept. These are the things in it that were wrong, and what each now does.
Run `npm ci && npm test && npm run build`, then deploy. All 26 tests pass (the upgrade's 5 plus 21 new).

## 1. Receipts would have stopped saving  (src/lib/api.js)
`addReceipt` sent ten new columns (delivery fee, collection status, signature...) on EVERY receipt.
Those columns do not exist until `supabase/receipt_collection.sql` is run, so on a database that has not
had it, every receipt save would fail. They are now sent only when a receipt actually uses one.
Receipts save today; the new fields start being written once the migration is run.

## 2. "sell Toyota Fielder front left headlight" did not work on the real shelf
(src/lib/quickSale.js, ask.js, tabs.jsx Sales search)
A headlight's side in the stock list is just Left or Right, so the word "front" matched nothing and the
assistant answered "I couldn't identify that part". The upgrade's tests passed only because they used invented
stock (section `HL`, headlights with side "Front Left"). The words front/rear/back are now only required for
parts where the end of the car matters (doors, hinges, glass, interior, front and rear bumpers).
The Sales search box uses the same matcher and is never made stricter than before.

## 3. Customer Request selectors  (src/lib/requestPicks.js, tabs.jsx RequestsTab)
- Stock was checked against the words typed BEFORE a side was tapped, so tapping "Rear" still said "in stock"
  and pre-selected Sold. It now checks each line as it will be saved.
- Headlight "Front Left/Right", tail-light "Rear Left/Right" and door "(FL)" never matched stock. They now use the
  words the shelf uses: Left / Right, and Front Left, Front Right, Rear Left, Rear Right.
- "Both" was saved as one odd line ("bumper - Both"). Several choices can now be ticked and each becomes its own
  request ("Front" and "Rear"), so the Most-asked board counts them properly. Door gets "All four".
- A choice made for one part stayed ticked and was saved onto the next part typed. Choices now reset.
- Tapping a choice again un-ticks it. "Other..." takes a typed label and will not save empty.

## 4. Bulk description editor  (src/lib/bulkDescriptions.js, tabs.jsx EditPartsTab)
- If a phone turned the tab after the stock code into spaces, the code was saved INTO the description and the
  safety check was skipped. A leading stock code is now recognised with any separator and removed.
- A line that starts with a different part's code stops everything before any change is made.
- Parts are matched in stock-list order, not the order the boxes were ticked, so Copy and Paste agree.
- Live count while pasting ("12 lines pasted / 12 selected / 9 will change, 3 already the same");
  lines identical to now are not rewritten (no pointless ledger entries); the button only enables when valid.
- Restored explanatory comments the upgrade had deleted from this screen.

## Housekeeping
- `public/sw.js` cache bumped to v78 so phones load the corrected screens.
- Not changed: weekly comparison and vehicle ranking (correct and tested). Vehicle names recovered from a sale's
  text only recognise one-word models ("Land Cruiser" reads as "Land").

# 20 Dec 2026 (second update) — staff feed, staff profiles, receipt formats

## Staff feed (src/tabs.jsx, src/lib/api.js)
- A new post now defaults to a normal **Message**. It used to default to "Daily status", so every ordinary
  message was labelled Daily status unless staff remembered to switch. Daily status is still one tap away.
- The delete (bin) button was hover-only, so it never showed on a phone. It is now visible on touch screens.
- Photos: every photo link is now fetched in ONE request instead of one request per message on every refresh.
  Deleting a post also deletes its photo (your own uploads).
- The same photo can be picked again after removing it. Screen height uses the phone-safe unit (dvh).

## Staff profiles (src/ProfileTab.jsx)
- Saving your profile no longer throws you back to the Overview tab (the tab only resets when you switch person).
- A colleague with no name on file no longer causes a sales-lookup error; it shows zeros instead.
- Activity-timeline photos load in one request.

## Receipts (src/lib/receiptFormats.js — new, tests/receipt-formats.test.js — new)
Eight genuinely different formats (not colour tweaks), chosen in the Receipt screen:
1. Classic (A4, table)               5. Narrow 80mm roll (no table)
2. Formal invoice (A4, bordered table, amount in words, signatures)   6. Slim 58mm roll (no table)
3. Modern cards (A4, no table)       7. Black & white (typewriter text, no table)
4. Easy to read (A4, very large, no table)   8. Half page A5 slip (compact table)
All eight handle: Receipt / Invoice / Tax Invoice / Delivery Note (delivery notes show NO money), VAT lines,
credit balance, change, M-PESA reference, custom stamp wording, HTML-safe customer names.
Formats saved on a phone before ("Modern", "Narrow (80mm roll)", "Black & white") still work.

## Database (re-run is safe)
Run `supabase/staff_social_and_direct_messages.sql` again. It now limits who can view staff-feed photos to people
who work at a shop (before: any signed-in account, including a customer who signed up on the storefront).

## Housekeeping
- `public/sw.js` cache bumped to v79 so phones load the new screens.
- Tests: 34 pass (26 existing + 8 new). Edited files parse cleanly.
- NOT done here: `npm ci` / `vite build` (no internet in this environment). Run `npm ci && npm test && npm run build` before pushing.

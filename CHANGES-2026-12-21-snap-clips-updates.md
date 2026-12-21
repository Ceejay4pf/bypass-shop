# Added to the 21 Dec project (Snap, Clips, receipt WhatsApp, Staff Updates)

Nothing already in this project was removed or rewritten. Profiles in pages, WorkChat direct messages,
the City Beans / Go Down stores, Compare Shops and stock-from-main are unchanged.

## 1. Snap to WhatsApp + Clips (no SQL)
Two round buttons on every staff screen (right side). Green camera: photograph the screen, number filled
from the last customer number keyed in, "Copy picture + open WhatsApp" (press and hold > Paste in the chat),
or "Share picture". Dark clipboard: your own keyboard of everything copied in the app, with pins; tap a clip
to type it into the box you were in. Stored on that phone only.
Files: src/SnapShare.jsx, src/lib/snapShare.js, tests/snap-share.test.js, App.jsx (mounts it).

## 2. Receipt / quotation WhatsApp button opens the customer's chat
It used to open WhatsApp with nobody selected. Now it uses the customer number last keyed in. DocViewer.jsx.

## 3. Staff Updates (needs SQL)
Staff Feed has a new "Updates" pill: a status board with text and one photo, for everyone who shares a shop.
Delete your own; admins delete any. Photos are shrunk on the phone and kept in a private bucket.
Run once: supabase/staff_updates.sql (re-runnable). Files: src/StaffUpdates.jsx, src/lib/staffUpdates.js,
src/lib/staffUpdatesCore.js, tests/staff-updates.test.js, tabs.jsx (pill).

sw.js cache is v83 so phones fetch the new screens. 78 tests pass; the whole app bundles with all imports
resolving. npm run build itself was not run here (no registry access): run npm ci && npm test && npm run build.

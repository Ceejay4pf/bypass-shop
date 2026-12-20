# Staff Profiles and WorkChat redesign (20 December 2026)

## Staff Profiles — now a profile in pages
- Header: photo circle, name, "In today" badge, job title, Call / Message / Edit buttons, skill tags.
- Five pages under the header: **Overview**, **Details**, **Performance**, **Changes**, **Team**.
  - Overview: attendance ring (last 30 days), month calendar with signed-in days, sales bars for the
    last 7 days, and a dark "Today" card (signed in, first and latest action, latest activity).
  - Details: basic information, skills, about, work experience, education.
  - Performance: 7/14/30-day range, attendance ring, contributions, working-days chart.
  - Changes: filter by kind, grouped by day. Visible to the person themselves only, as before.
  - Team: everyone who has saved a profile, who is in today, open their profile or message them.
- Editing opens as a sheet over the profile (backdrop, X or Escape closes it).
- Nothing new is stored for profiles. It reads staff_profiles, attendance, sales and the activity feed.

## Staff Feed — Team pane is now WorkChat
- Chat list: the shared "All shops" room, then a chat per colleague, an "In today" strip, search,
  unread counts. Open a chat for the conversation; back arrow returns to the list.
- The shared room behaves exactly as before (same table, same shop names, same delete rules).
- Direct messages need `supabase/staff_dm.sql` run once in the Supabase SQL editor (after
  `staff_profiles.sql`). Until then the shared room works and a direct message says the file
  has not been run. Direct messages can be read only by the two people in them.
- "Ask the system" pane is untouched.

## Files
- New: `src/WorkChat.jsx`, `src/lib/staffProfile.js`, `src/lib/workchat.js`, `supabase/staff_dm.sql`,
  `tests/staff-profile-and-workchat.test.js`
- Rewritten: `src/ProfileTab.jsx`, `src/StaffProfileCard.jsx`
- Edited: `src/tabs.jsx` (StaffFeedTab uses WorkChat), `src/App.jsx` (Message button), `src/lib/api.js` (to_user)

## Verification
- `node --test`: 60 passed. Files parse cleanly.
- `npm run build` and a look on a real phone were not possible here (dependencies could not be installed).
  Run `npm ci && npm run build` before pushing.

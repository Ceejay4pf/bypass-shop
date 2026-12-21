# 21 Dec 2026 — Phone alerts (pop-up notifications)
- Menu > "Turn on phone alerts" (each person turns it on for their own phone).
- Pops up for: sales and stock changes (admins/managers of that shop), Staff Feed messages and direct messages, customer enquiries, customer requests.
- Needs: supabase/push_alerts.sql, the send-push function, VAPID keys, VITE_VAPID_PUBLIC_KEY in Vercel. See the steps in the chat.
- iPhone: Add to Home Screen first (iOS 16.4+), open from the icon, then turn on.
- sw.js cache v85. Tests 82 pass.

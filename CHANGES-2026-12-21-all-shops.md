# All shops from the main shop, and simpler sign-in (21 December 2026)

Run `supabase/main_shop_all_shops.sql` once in the Supabase SQL editor, after `stock_from_main.sql`.

- Jaspare Auto main (admin/manager) > "All Shops: Stock & Debts": every shop's stock, "Bring to main shop",
  and every credit account balance grouped by phone (or name), with payments recorded from the main shop.
- Payments are booked in the shop that holds the account, oldest account first. No overpayment.
- Landing page: "Staff sign in" plus a customer parts-list dropdown. Store switcher is a dropdown.
- Signing in from the landing page opens your own shop. Shared role logins stay on each shop's own link.

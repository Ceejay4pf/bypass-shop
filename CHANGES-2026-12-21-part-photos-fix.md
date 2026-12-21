# 21 Dec 2026 — Part Photos fix + SQL list
- Part Photos failed with "column inventory.id does not exist": parts are keyed by shop + code, not id. The search now reads shop_id and code, and the photo file is named shop_code.jpg. src/lib/api.js only.
- The other two screen errors were SQL never run: customer_inbox (Customer Enquiries) and clock_list (Clock In & Payroll).
  Run RUN-THIS-21-DEC-FEATURES.sql once in the Supabase SQL Editor.

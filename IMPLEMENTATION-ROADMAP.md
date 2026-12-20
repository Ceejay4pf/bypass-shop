# Jaspare Auto ERP — implementation plan

This project is an extension of the existing Bypass Shop application, not a replacement. The 19 Dec 2026 upgrade already includes calendar-week sales comparison, vehicle demand ranking, guided customer request selectors, safe bulk description editing, and AI-assisted quick-sale matching. The current phase keeps those features and adds a database foundation for optional collection acknowledgements and separately tracked delivery charges.

## Decisions locked in from the owner

- Customer signatures are optional. Staff can request one, the customer can decline, or staff can leave it unrequested. A missing signature never blocks a sale or collection.
- Supported acknowledgement channels: touch signature on staff device, secure WhatsApp signing link, and upload of a customer-supplied signature image. Each channel must be labelled accurately in the audit record.
- A sales receipt and a Proof of Delivery / Collection Confirmation are separate but linked documents.
- Delivery/transport charges are shown separately from item prices and never silently added to inventory cost or product revenue.
- AI can answer only from records the signed-in user is authorised to see. AI-generated actions are drafts until a permitted staff member confirms them.
- Bulk edits match by immutable stock code, validate row counts, preview changes and preserve quantity, prices, images, branch, movements and sales history unless those fields were explicitly selected for change.

## Existing features retained from the first upgrade

1. Monthly sales split into Monday–Sunday week buckets with highest week highlighted.
2. Vehicle make/model demand report, using structured inventory fields first and conservative description fallback.
3. Smart customer-request selectors for filters, bumpers, headlights, tail lights, mirrors and doors.
4. Bulk description editor with stock-code validation and preview.
5. Natural-language quick-sale matching with ambiguity review and explicit staff confirmation.
6. Partial inventory patch updates to avoid overwriting fields that were not edited.

## New database foundation in this phase

Run `supabase/receipt_collection.sql` in Supabase SQL Editor. It adds optional collection status, method, recipient, timestamp, signature metadata and delivery-fee fields to the existing receipts table. Existing records are preserved and default to `not_requested`.

## Next implementation modules

### Receipt and handover
- Formal A4 branded sales receipt with customer, branch, cashier, receipt number, item lines, payment status, amount paid, balance, and delivery charge on a separate line.
- Separate printable Proof of Delivery / Collection Confirmation linked to the receipt.
- Touch signature pad; optional WhatsApp signing URL; optional upload of an externally supplied signature.
- Signature metadata, signing method, timestamp, recipient name and staff audit record.
- Explicit declined / not requested / pending / signed states; no false claim of signature.

### Inventory and branch operations
- Search result actions: Sell, Edit, Details, Transfer, Adjust, History and Supplier/Purchase History.
- Full Edit Part panel with product identity, make/model/year, side/position, condition, photos, compatible vehicles, supplier and location.
- Branch-aware transfer workflow with dispatch, transport, rider/vehicle, arrival, receiving staff and optional delivery fee.
- Bulk description editor remains stock-code keyed; extend preview/rollback and audit export.

### Reporting and business intelligence
- Daily, weekly, monthly, yearly and custom date ranges; sales register is the source of truth.
- Product/category/model/branch/staff performance, gross margin where cost data is available, and slow/fast movers.
- Ask Bypass AI uses a read-only allowlisted reporting layer, not arbitrary model-written SQL.
- Answers show date range, branch scope, filters and source record counts; follow-up questions preserve the prior filters.

### Governance and resilience
- Permission checks on every action and every branch-scoped query.
- Immutable audit events for price edits, stock adjustments, transfers, receipt corrections and user actions.
- Explicit confirmation for financial/stock mutations; preview before bulk operations.
- Backups, restore drills, stale/offline queue visibility and failure alerts.

## Safety notes

- Never expose service-role keys or privileged database credentials in browser code.
- Never trust a client-side role check as the only security boundary; enforce access with Supabase RLS and server-side/Edge Function checks.
- Never run arbitrary AI-generated SQL. Use typed, allowlisted report functions and parameter validation.
- Never delete or rewrite historical sale lines when an inventory description changes.
- A WhatsApp signature image is stored as an uploaded image, not represented as a cryptographically verified digital signature.

/* ---------------------------------------------------------
   CLOSING — the end-of-day Z-report, the return / refund slip and the overdue
   WhatsApp reminder.

   All three are built here as plain strings from plain data, so they can be
   checked with node and the screens only have to call them.

   Honest limits, printed on the papers themselves where they matter:
   - The Z-report adds up RECEIPT TOTALS. A receipt records what was sold and
     how it was paid, not the cash handed over or the change given, so the
     "cash counted" line is for a person to write in.
   - The refund slip is a printed record. It does not put the goods back on the
     shelf or change a receipt; stock is put back the usual way.
--------------------------------------------------------- */
import { paperCss, docCss, shopBlock, mainLine, amountInWords, kes, longDate, longDateTime } from "./docKit.js";
import { collectionHtml, COLLECTION_CSS, feeAmount, PAYER_LABEL } from "./receiptCollection.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------------- Z-report ---------------- */

/* yyyy-mm-dd on the shop's own clock — what <input type="date"> speaks. */
export const dayKey = (ts) => new Date(ts).toLocaleDateString("en-CA");

/* The money papers of one day, oldest first. Delivery notes carry no money. */
export const receiptsOfDay = (receipts = [], day) =>
  receipts
    .filter((r) => r.docType !== "Delivery Note" && dayKey(r.ts) === day)
    .sort((a, b) => new Date(a.ts) - new Date(b.ts));

const METHOD_ORDER = ["Cash", "M-PESA", "Card", "Bank transfer", "Credit (unpaid)"];

export function zSummary(list = []) {
  const byMethod = new Map();
  let total = 0, credit = 0, discounted = 0;
  for (const r of list) {
    const m = String(r.method || "Not recorded");
    const e = byMethod.get(m) || { method: m, count: 0, amount: 0 };
    e.count += 1;
    e.amount += Number(r.total) || 0;
    byMethod.set(m, e);
    total += Number(r.total) || 0;
    if (r.stamp === "ON CREDIT") credit += Number(r.total) || 0;
    if (r.stamp === "DISCOUNTED") discounted += 1;
  }
  const rows = [...byMethod.values()].sort((a, b) => {
    const ia = METHOD_ORDER.indexOf(a.method), ib = METHOD_ORDER.indexOf(b.method);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.amount - a.amount;
  });
  const cash = byMethod.get("Cash")?.amount || 0;
  const mpesa = byMethod.get("M-PESA")?.amount || 0;
  return { rows, total, credit, discounted, cash, mpesa, count: list.length };
}

export function zReportHtml({ info, accent = "#2563EB", receipts = [], day, user = "" }) {
  const list = receiptsOfDay(receipts, day);
  const z = zSummary(list);
  const dayLabel = longDate(day + "T12:00:00");
  const pct = (n) => (z.total > 0 ? `${Math.round((n / z.total) * 100)}%` : "—");
  const methodRows = z.rows
    .map((r) => `<tr><td>${esc(r.method)}</td><td class="c">${r.count}</td><td class="r b">${r.amount.toLocaleString()}</td><td class="r">${pct(r.amount)}</td></tr>`)
    .join("");
  const rows = list
    .map((r, i) => `<tr>
        <td class="c n">${i + 1}</td>
        <td class="nw">${esc(new Date(r.ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" }))}</td>
        <td class="nw">${esc(r.number || "")}</td>
        <td>${esc(r.customer || "Walk-in")}</td>
        <td>${esc(r.method || "—")}</td>
        <td>${r.stamp ? esc(r.stamp) : ""}</td>
        <td class="r b">${(Number(r.total) || 0).toLocaleString()}</td>
      </tr>`)
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Z-Report ${esc(day)}</title>
<style>
  ${paperCss(accent)}
  ${docCss(accent)}
  .chips { margin:0 0 14px; } .chip { flex:1; min-width:110px; }
  table.plain { border:1px solid #CBD3DC; margin-top:6px; }
  table.plain th { background:#EEF2F6; text-align:left; padding:7px 10px; font-size:10.5px; text-transform:uppercase; letter-spacing:1px; color:#5A6472; }
  table.plain td { padding:7px 10px; border-bottom:1px solid #EEF2F6; }
  table.plain th.c, table.plain td.c { text-align:center; } table.plain th.r, table.plain td.r { text-align:right; white-space:nowrap; }
  table.plain tfoot td { border-top:2px solid #1B2430; font-weight:800; }
  h3 { font-size:11px; text-transform:uppercase; letter-spacing:1px; color:#5A6472; margin:18px 0 0; }
  .drawer td { padding:9px 10px; font-size:13px; } .drawer .fill { border-bottom:1px solid #1B2430; width:55%; }
</style></head>
<body><div class="wrap">
  <table class="top"><tr>
    <td>${shopBlock(info)}</td>
    <td class="docbox"><div class="doct">Z-Report</div><div class="docno">End of day</div><div class="small">${esc(dayLabel)}</div></td>
  </tr></table>

  <table class="info"><tbody><tr>
    <td><table class="box">
      <tr><th colspan="2">Day closed</th></tr>
      <tr><td>Date</td><td class="b">${esc(dayLabel)}</td></tr>
      <tr><td>Receipts</td><td>${z.count}</td></tr>
    </table></td>
    <td><table class="box">
      <tr><th colspan="2">Report details</th></tr>
      <tr><td>Printed</td><td>${esc(longDateTime(new Date()))}</td></tr>
      <tr><td>Prepared by</td><td>${esc(user || "Staff")}</td></tr>
    </table></td>
  </tr></tbody></table>

  <div class="chips">
    <div class="chip"><div class="k">Total sales</div><div class="v">${kes(z.total)}</div></div>
    <div class="chip good"><div class="k">Cash</div><div class="v">${kes(z.cash)}</div></div>
    <div class="chip good"><div class="k">M-PESA</div><div class="v">${kes(z.mpesa)}</div></div>
    <div class="chip bad"><div class="k">On credit</div><div class="v" style="color:#DC3B2E">${kes(z.credit)}</div></div>
  </div>

  <h3>Takings by payment method</h3>
  <table class="plain"><thead><tr><th>Method</th><th class="c">Receipts</th><th class="r">Amount (KES)</th><th class="r">Share</th></tr></thead>
    <tbody>${methodRows || `<tr><td colspan="4" style="text-align:center;color:#5A6472;padding:18px">No receipts were issued on this day.</td></tr>`}</tbody>
    ${z.rows.length ? `<tfoot><tr><td>Total</td><td class="c">${z.count}</td><td class="r">${z.total.toLocaleString()}</td><td></td></tr></tfoot>` : ""}
  </table>
  ${z.discounted ? `<div class="small">${z.discounted} receipt(s) carried a discount.</div>` : ""}

  <h3>Cash drawer</h3>
  <table class="box drawer">
    <tr><td>Cash sales per receipts</td><td class="b">${kes(z.cash)}</td></tr>
    <tr><td>Cash counted in the drawer</td><td class="fill"></td></tr>
    <tr><td>Difference (counted − receipts)</td><td class="fill"></td></tr>
  </table>

  ${list.length ? `<h3>Every receipt</h3>
  <table class="plain"><thead><tr><th class="c">#</th><th>Time</th><th>Receipt</th><th>Customer</th><th>Method</th><th>Status</th><th class="r">Amount (KES)</th></tr></thead>
    <tbody>${rows}</tbody></table>` : ""}

  <div class="words"><b>Total in words</b>${esc(amountInWords(z.total))}</div>
  <table class="sig3"><tr>
    <td><div class="line"></div>Prepared by: ${esc(user || "Staff")}</td>
    <td><div class="line"></div>Cash counted by</td>
    <td><div class="line"></div>Approved by &amp; date</td>
  </tr></table>
  <div class="terms">Figures are the totals of the receipts issued on this day. A receipt records what was sold and how it was paid, not the cash handed over or the change given, so the cash count is written in by hand. “On credit” is the total of receipts stamped ON CREDIT.</div>
  <div class="foot">${esc(info?.footer || "")}</div>
  <div class="mainshop">${mainLine(info)}</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
}

/* ---------------- Return / refund slip ---------------- */

export function refundSlipHtml({ info, accent = "#2563EB", receipt, items = [], amount = 0, reason = "", method = "Cash", user = "" }) {
  const r = receipt || {};
  const rows = items
    .map((l, i) => `<tr><td class="c n">${i + 1}</td><td>${esc(l.desc)}</td><td class="c">${l.qty}</td><td class="r">${Number(l.price).toLocaleString()}</td><td class="r b">${(Number(l.qty) * Number(l.price)).toLocaleString()}</td></tr>`)
    .join("");
  const worth = items.reduce((n, l) => n + Number(l.qty) * Number(l.price), 0);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Return Slip ${esc(r.number || "")}</title>
<style>
  ${paperCss("#B45309")}
  ${docCss("#B45309")}
</style></head>
<body><div class="wrap">
  <table class="top"><tr>
    <td>${shopBlock(info)}</td>
    <td class="docbox"><div class="doct">Return Slip</div><div class="docno">Refund / credit</div></td>
  </tr></table>

  <table class="info"><tbody><tr>
    <td><table class="box">
      <tr><th colspan="2">Returned by</th></tr>
      <tr><td>Name</td><td class="b">${esc(r.customer || "Walk-in customer")}</td></tr>
      ${r.phone ? `<tr><td>Phone</td><td>${esc(r.phone)}</td></tr>` : ""}
    </table></td>
    <td><table class="box">
      <tr><th colspan="2">Return details</th></tr>
      <tr><td>Date</td><td>${esc(longDateTime(new Date()))}</td></tr>
      <tr><td>Against receipt</td><td class="b">${esc(r.number || "—")}</td></tr>
      ${r.ts ? `<tr><td>Sold on</td><td>${esc(longDate(r.ts))}</td></tr>` : ""}
      <tr><td>Refund as</td><td>${esc(method)}</td></tr>
      <tr><td>Processed by</td><td>${esc(user || "Staff")}</td></tr>
    </table></td>
  </tr></tbody></table>

  <table class="items">
    <thead><tr><th class="c">#</th><th>Item returned</th><th class="c">Qty</th><th class="r">Unit (KES)</th><th class="r">Value (KES)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <table class="under"><tbody><tr>
    <td></td>
    <td><table class="box sums">
      ${Math.round(worth) !== Math.round(amount) ? `<tr><td>Value at receipt prices</td><td class="r">${kes(worth)}</td></tr>` : ""}
      <tr class="grand"><td>Refund</td><td class="r">${kes(amount)}</td></tr>
    </table></td>
  </tr></tbody></table>

  <div class="words"><b>Amount in words</b>${esc(amountInWords(amount))}</div>
  <table class="box" style="margin-top:12px"><tr><th>Reason for return</th></tr><tr><td style="min-height:34px;padding:8px 10px">${esc(reason) || "&nbsp;"}</td></tr></table>

  <table class="sig3"><tr>
    <td><div class="line"></div>Customer signature</td>
    <td><div class="line"></div>Authorised by (manager)</td>
    <td><div class="line"></div>Processed by: ${esc(user || "Staff")}</td>
  </tr></table>
  <div class="foot">Keep this slip with the original receipt.</div>
  <div class="mainshop">${mainLine(info)}</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
}

/* ---------------- Overdue reminder (WhatsApp) ---------------- */

/* A Kenyan number in the form wa.me wants: 0722…, 722…, +254722… -> 254722… */
export function waNumber(phone) {
  let p = String(phone || "").replace(/[^\d]/g, "");
  if (!p) return "";
  if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (/^[17]\d{8}$/.test(p)) p = "254" + p;
  return p;
}

/* The age, in days, of the oldest bucket that still holds money: 90, 60, 30 or 0. */
export const oldestBucket = (a) => (!a ? 0 : a.d90 > 0 ? 90 : a.d60 > 0 ? 60 : a.d30 > 0 ? 30 : 0);

export function reminderMessage({ shop, name, contact, balance, older = 0 }) {
  const who = String(contact || "").trim() || String(name || "").trim() || "there";
  return (
    `Hello ${who}, this is a friendly reminder from ${shop}.\n\n` +
    `The balance on the ${name} account is *KES ${Math.round(Number(balance) || 0).toLocaleString("en-KE")}*` +
    (older ? `, part of it more than ${older} days old` : "") +
    `.\n\nKindly settle it at your earliest convenience. If you have already paid, please send us the reference and ignore this message.\n\nThank you.`
  );
}

export const reminderLink = (phone, text) => {
  const n = waNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
};

/* ---------------- Reprint of a saved receipt ---------------- */

/* A receipt printed again from its saved record, marked DUPLICATE COPY so the
   copy cannot be passed off as the original. A saved receipt keeps its lines,
   total, method and stamp; the amount handed over and the change are not kept,
   so a reprint shows the total and how it was settled, not the tendered cash. */
export function duplicateReceiptHtml({ info, accent = "#2563EB", receipt, user = "" }) {
  const r = receipt || {};
  const lines = r.lines || [];
  const rows = lines
    .map((l, i) => `<tr><td class="c n">${i + 1}</td><td>${esc(l.desc)}</td><td class="c">${l.qty}</td><td class="r">${Number(l.price).toLocaleString()}</td><td class="r b">${(Number(l.qty) * Number(l.price)).toLocaleString()}</td></tr>`)
    .join("");
  const units = lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
  const title = r.docType && r.docType !== "Receipt" ? r.docType : "Receipt";
  const tone = r.stamp === "ON CREDIT" ? "#DC3B2E" : r.stamp === "DISCOUNTED" ? "#B45309" : "#15926A";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} ${esc(r.number || "")} (copy)</title>
<style>
  ${paperCss(accent)}
  ${docCss(accent)}
  ${COLLECTION_CSS}
  .dup { display:inline-block; margin-top:8px; border:3px solid #5A6472; color:#5A6472; font-weight:800; font-size:14px; letter-spacing:3px; padding:3px 12px; border-radius:8px; text-transform:uppercase; }
  .stamp { display:inline-block; margin:8px 0 0 6px; border:3px solid ${tone}; color:${tone}; font-weight:800; font-size:14px; letter-spacing:3px; padding:3px 12px; border-radius:8px; text-transform:uppercase; }
</style></head>
<body><div class="wrap">
  <table class="top"><tr>
    <td>${shopBlock(info)}</td>
    <td class="docbox"><div class="doct">${esc(title)}</div>${r.number ? `<div class="docno">No. ${esc(r.number)}</div>` : ""}<div class="dup">Duplicate copy</div>${r.stamp ? `<div class="stamp">${esc(r.stamp)}</div>` : ""}</td>
  </tr></table>

  <table class="info"><tbody><tr>
    <td><table class="box">
      <tr><th colspan="2">${r.docType === "Delivery Note" ? "Delivered to" : "Received from"}</th></tr>
      <tr><td>Name</td><td class="b">${esc(r.customer || "Walk-in customer")}</td></tr>
      ${r.phone ? `<tr><td>Phone</td><td>${esc(r.phone)}</td></tr>` : ""}
      ${r.customerType ? `<tr><td>Customer type</td><td>${esc(r.customerType)}</td></tr>` : ""}
    </table></td>
    <td><table class="box">
      <tr><th colspan="2">Document details</th></tr>
      <tr><td>Issued</td><td>${r.ts ? esc(longDateTime(r.ts)) : "—"}</td></tr>
      <tr><td>Reprinted</td><td>${esc(longDateTime(new Date()))}</td></tr>
      <tr><td>Reprinted by</td><td>${esc(user || "Staff")}</td></tr>
      <tr><td>Items</td><td>${lines.length} line(s) · ${units} unit(s)</td></tr>
    </table></td>
  </tr></tbody></table>

  <table class="items">
    <thead><tr><th class="c">#</th><th>Item / Description</th><th class="c">Qty</th><th class="r">Unit (KES)</th><th class="r">Amount (KES)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <table class="under"><tbody><tr>
    <td><table class="box"><tr><th colspan="2">Payment</th></tr><tr><td>Method</td><td class="r b">${esc(r.method || "—")}</td></tr></table></td>
    <td><table class="box sums"><tr class="grand"><td>Total</td><td class="r">${kes(r.total)}</td></tr>${
      feeAmount({ deliveryFee: r.deliveryFee })
        ? `<tr><td>Delivery charge (${esc((PAYER_LABEL[r.deliveryFeePayer] || "").toLowerCase())})</td><td class="r">${kes(r.deliveryFee)}</td></tr>${r.deliveryFeePayer === "customer" ? `<tr class="grand"><td>Amount payable</td><td class="r">${kes(Number(r.total) + Number(r.deliveryFee))}</td></tr>` : ""}`
        : ""
    }</table></td>
  </tr></tbody></table>

  <div class="words"><b>Amount in words</b>${esc(amountInWords(r.total))}</div>
  ${collectionHtml(r, { receiptNumber: r.number, escape: esc })}
  <div class="terms">This is a reprint of a receipt already issued. It is not a second sale and cannot be used to claim twice.</div>
  <div class="foot">${esc(info?.footer || "")}</div>
  <div class="mainshop">${mainLine(info)}</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
}

/* Proof of Delivery: a separate paper linked to a saved receipt. It lists what
   was handed over, with no item prices, and never implies a signature that was
   not given. No React or database, so it can be tested directly. */
import { collectionHtml, COLLECTION_CSS, feeAmount, PAYER_LABEL } from "./receiptCollection.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function proofOfDeliveryHtml({ info, receipt: r, user = "" }) {
  const b = info?.branch || {};
  const lines = r.lines || [];
  const total = lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
  const date = (ts) => new Date(ts).toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
  const fee = feeAmount(r);
  const status = r.collectionStatus || "not_requested";
  /* "signed" already carries the image, "pending" its own line, "declined" says so. */
  const needsLine = status === "not_requested";
  const rows = lines
    .map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.desc)}</td><td class="c">${esc(l.qty)}</td></tr>`)
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Proof of Delivery ${esc(r.number)}</title>
<style>
  body { font-family: system-ui, sans-serif; color:#1B2430; margin:0; padding:30px; }
  .wrap { max-width:720px; margin:0 auto; }
  h1 { margin:0; font-size:26px; text-transform:uppercase; }
  h2 { font-size:19px; margin:18px 0 8px; text-transform:uppercase; }
  .muted { color:#5A6472; font-size:14px; }
  table { width:100%; border-collapse:collapse; }
  .items th, .items td { text-align:left; padding:9px; border-bottom:1px solid #DEE3E9; }
  .items .c { text-align:center; width:60px; }
  .sign td { width:50%; padding:44px 14px 0 0; font-size:14px; }
  .line { border-bottom:1px solid #1B2430; height:30px; margin-bottom:4px; }
  ${COLLECTION_CSS}
</style></head><body><div class="wrap">
  <h1>${esc(b.name)}</h1>
  <div class="muted">${[b.location, b.phone && `Tel ${b.phone}`].filter(Boolean).map(esc).join(" · ")}</div>
  <h2>Proof of Delivery</h2>
  <div>Receipt <b>${esc(r.number)}</b>${r.ts ? ` · ${esc(date(r.ts))}` : ""}</div>
  <div>Customer: <b>${esc(r.customer || "Walk-in customer")}</b>${r.phone ? ` · ${esc(r.phone)}` : ""}</div>
  <table class="items" style="margin-top:14px">
    <thead><tr><th>#</th><th>Item</th><th class="c">Qty</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p><b>Total items: ${total}</b></p>
  ${fee ? `<p>Delivery charge: KES ${fee.toLocaleString()} (${esc(PAYER_LABEL[r.deliveryFeePayer] || "payer not recorded")})</p>` : ""}
  ${collectionHtml(r, { receiptNumber: r.number, escape: esc })}
  <table class="sign"><tr>
    <td><div class="line"></div>Handed over by (name &amp; sign)${user ? `<div class="muted">Printed by ${esc(user)}</div>` : ""}</td>
    <td>${needsLine ? `<div class="line"></div>Received by (name &amp; sign)` : ""}</td>
  </tr></table>
</div></body></html>`;
}

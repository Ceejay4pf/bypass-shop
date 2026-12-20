/* ---------------------------------------------------------
   BYPASS SHOP — the receipt's formats

   Eight genuinely different papers, not eight colour schemes. Each one is its
   own function that builds its own markup, because "table or no table" and
   "easy to read or compact" cannot be done by overriding CSS on one layout.

     key                    paper          built from         for
     ---------------------  -------------  -----------------  ---------------------------
     Classic                A4             table              the receipt the shop has always had
     Formal invoice         A4             table, bordered    accounts, businesses, amount in words
     Modern cards           A4             no table (grid)    a clean look for WhatsApp / PDF
     Easy to read           A4             no table, huge     customers who read at arm's length
     Narrow (80mm roll)     thermal 80mm   no table           the till printer
     Slim (58mm roll)       thermal 58mm   no table           small portable printers
     Black & white          plain text     monospace text     photocopies, old dot-matrix
     Half page (A5 slip)    A5             table, compact     save paper, counter copy

   Nothing here touches React or the database. It takes the figures the receipt
   screen has already worked out and returns one HTML string, so every format
   can be checked by reading the output (see tests/receipt-formats.test.js).

   A Delivery Note shows no money in ANY format: quantities only, plus the
   signature lines.
--------------------------------------------------------- */

export const RECEIPT_FORMATS = [
  { key: "Classic",             label: "Classic",             paper: "A4",           table: true,  easy: false, hint: "The usual receipt, A4, with a table" },
  { key: "Formal invoice",      label: "Formal invoice",      paper: "A4",           table: true,  easy: false, hint: "Bordered table, amount in words, signatures" },
  { key: "Modern cards",        label: "Modern cards",        paper: "A4",           table: false, easy: true,  hint: "Coloured header, no table, clean" },
  { key: "Easy to read",        label: "Easy to read",        paper: "A4",           table: false, easy: true,  hint: "Very large type, one item per block" },
  { key: "Narrow (80mm roll)",  label: "Narrow (80mm roll)",  paper: "80mm roll",    table: false, easy: true,  hint: "Till roll printer" },
  { key: "Slim (58mm roll)",    label: "Slim (58mm roll)",    paper: "58mm roll",    table: false, easy: false, hint: "Small portable printer" },
  { key: "Black & white",       label: "Black & white",       paper: "Plain text",   table: false, easy: false, hint: "Typewriter style, prints on any printer" },
  { key: "Half page (A5 slip)", label: "Half page (A5 slip)", paper: "A5 landscape", table: true,  easy: false, hint: "Compact slip, saves paper" },
];

/* Names the shop may already have saved in the phone from before. */
const LEGACY = { Modern: "Modern cards" };
export function resolveFormat(key) {
  const k = LEGACY[key] || key;
  return RECEIPT_FORMATS.some((f) => f.key === k) ? k : "Classic";
}

/* ------------------------------ helpers ------------------------------ */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 });
const kes = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString("en-KE")}`;
const PRINT = `<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>`;

function page(title, css, body) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; color:#1B2430; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .ink { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  ${css}
</style></head><body>${body}${PRINT}</body></html>`;
}

/* The figures under the items, one list for every format to lay out its own way. */
function sums(d) {
  if (d.isDelivery) return [{ label: "Total items", value: String(d.totalQty), grand: true }];
  const out = [];
  if (d.disc || d.vatOn) out.push({ label: "Subtotal", value: kes(d.gross) });
  if (d.disc) out.push({ label: "Discount", value: `- ${kes(d.disc)}` });
  if (d.vatOn) {
    out.push({ label: d.vatMode === "exclusive" ? "Amount (excl. VAT)" : "Taxable (excl. VAT)", value: kes(d.net) });
    out.push({ label: `VAT ${d.vatPct}%`, value: kes(d.vat) });
  }
  out.push({ label: `Total${d.vatOn ? " (incl. VAT)" : ""}`, value: kes(d.grand), grand: true });
  return out;
}
function pays(d) {
  if (d.isDelivery) return [];
  const out = [{ label: "Paid by", value: d.method || "—" }];
  if (d.payRef) out.push({ label: "Reference", value: d.payRef });
  out.push({ label: "Amount paid", value: kes(d.paid) });
  if (d.change) out.push({ label: "Change given", value: kes(d.change) });
  out.push({ label: "Balance due", value: kes(d.balance || 0), tone: d.balance ? "due" : "ok" });
  return out;
}
const contact = (b) => [b.phone ? `Tel ${b.phone}` : "", b.email || ""].filter(Boolean).join(" · ");
const status = (d) => (d.isDelivery ? "" : d.stamp);
const who = (d) => d.customer || "Walk-in customer";

const A4_PRINT = `@media print { body { padding:0 !important; } }`;

/* ============================ 1. CLASSIC ============================ */
function classic(d) {
  const a = d.accent;
  const rows = d.lines.map((l, i) => `<tr><td class="c n">${i + 1}</td><td>${esc(l.desc)}</td><td class="c">${l.qty}</td>${d.isDelivery ? "" : `<td class="r">${num(l.price)}</td><td class="r b">${num(l.total)}</td>`}</tr>`).join("");
  const sumRows = sums(d).map((s) => `<tr class="${s.grand ? "grand" : ""}"><td>${esc(s.label)}</td><td class="r">${esc(s.value)}</td></tr>`).join("");
  const payRows = pays(d).map((s) => `<tr class="${s.tone || ""}"><td>${esc(s.label)}</td><td class="r b">${esc(s.value)}</td></tr>`).join("");
  const css = `
  body { padding:34px 38px; font-size:17px; line-height:1.35; }
  .wrap { max-width:720px; margin:0 auto; }
  table { width:100%; border-collapse:collapse; }
  tr { break-inside:avoid; }
  .stripe { height:9px; border-radius:5px; margin-bottom:18px; background:linear-gradient(90deg,#1D4ED8 0 33.4%,#F5B000 33.4% 66.7%,#DC2626 66.7% 100%); }
  .tag { font-size:16px; font-weight:800; margin-top:6px; }
  table.top { border-bottom:2px solid #1B2430; margin-bottom:16px; } table.top td { vertical-align:top; padding:0 0 14px; }
  .brand { font-size:32px; font-weight:800; text-transform:uppercase; line-height:1.05; }
  .loc { font-size:15px; font-weight:700; color:${a}; margin-top:5px; } .small { color:#5A6472; font-size:15px; margin-top:3px; }
  td.docbox { text-align:right; width:240px; }
  .doct { font-size:28px; font-weight:800; color:${a}; text-transform:uppercase; letter-spacing:1.5px; line-height:1.05; }
  .docno { font-size:20px; font-weight:800; margin-top:6px; }
  .stamp { display:inline-block; margin-top:10px; border:3px solid ${d.stampColor}; color:${d.stampColor}; font-weight:800; font-size:20px; letter-spacing:3px; padding:3px 16px; border-radius:8px; transform:rotate(-4deg); text-transform:uppercase; }
  table.meta { background:#F3F6F9; border-radius:8px; margin-bottom:18px; } table.meta td { padding:12px 16px; vertical-align:top; width:33.33%; }
  .k { color:#5A6472; font-size:12.5px; text-transform:uppercase; letter-spacing:1px; font-weight:700; } .v { font-size:18px; font-weight:700; margin-top:2px; } .v2 { color:#5A6472; font-size:15px; }
  table.items thead { display:table-header-group; }
  table.items th { background:${a}; color:#fff; text-align:left; padding:12px; font-size:14px; text-transform:uppercase; letter-spacing:1px; }
  table.items td { padding:14px 12px; border-bottom:1px solid #DEE3E9; vertical-align:top; font-size:19px; }
  table.items td.n { color:#5A6472; width:38px; font-size:16px; } table.items tbody tr:nth-child(even) td { background:#F7F9FB; } table.items { border:1px solid #DEE3E9; }
  table.items th.c, table.items td.c { text-align:center; width:64px; } table.items th.r, table.items td.r { text-align:right; white-space:nowrap; width:130px; }
  .b { font-weight:800; }
  table.under { margin-top:18px; } table.under > tbody > tr > td { vertical-align:top; padding:0; } table.under > tbody > tr > td.l { width:46%; padding-right:18px; }
  table.sums td { padding:7px 0; font-size:18px; } table.sums td.r { text-align:right; white-space:nowrap; font-weight:700; }
  table.sums tr.grand td { border-top:3px solid #1B2430; padding-top:12px; font-size:30px; font-weight:800; color:${a}; }
  table.pay td { padding:5px 0; font-size:17px; color:#5A6472; } table.pay td.r { text-align:right; color:#1B2430; font-weight:700; white-space:nowrap; }
  table.pay tr.ok td.r { color:#15926A; } table.pay tr.due td, table.pay tr.due td.r { color:#DC3B2E; font-weight:800; }
  .note { margin-top:18px; color:#5A6472; font-size:14px; }
  table.sign { margin-top:34px; } table.sign td { width:50%; padding:0 10px 0 0; vertical-align:bottom; font-size:14px; color:#5A6472; } table.sign .line { border-bottom:1px solid #1B2430; height:38px; margin-bottom:4px; }
  .foot { margin-top:24px; color:#5A6472; font-size:15px; border-top:1px solid #DEE3E9; padding-top:12px; text-align:center; }
  .freestamp { width:max-content; max-width:90%; margin:24px 0 0 auto; padding:8px 18px; border:4px double #B91C1C; color:#B91C1C; font-weight:800; font-size:20px; text-transform:uppercase; transform:rotate(-8deg); }
  ${A4_PRINT} @media print { .wrap { max-width:none; } }`;
  const b = d.brand;
  const body = `<div class="wrap"><div class="stripe ink"></div>
  <table class="top"><tr><td><div class="brand">${esc(b.name)}</div>${b.tagline ? `<div class="tag">${d.taglineHtml}</div>` : ""}${b.location ? `<div class="loc">${esc(b.location)}</div>` : ""}<div class="small">${esc(contact(b))}</div>${d.vatOn && b.kraPin ? `<div class="small">PIN ${esc(b.kraPin)}</div>` : ""}</td>
  <td class="docbox"><div class="doct">${esc(d.docTitle)}</div>${d.number ? `<div class="docno">No. ${esc(d.number)}</div>` : ""}${d.isDelivery ? "" : `<div class="stamp">${esc(d.stamp)}</div>`}</td></tr></table>
  <table class="meta"><tr><td><div class="k">${d.isDelivery ? "Deliver to" : "Customer"}</div><div class="v">${esc(who(d))}</div>${d.phone ? `<div class="v2">${esc(d.phone)}</div>` : ""}</td><td><div class="k">Date</div><div class="v">${esc(d.when)}</div></td><td><div class="k">Served by</div><div class="v">${esc(d.user || "Staff")}</div></td></tr></table>
  <table class="items"><thead><tr><th class="c">#</th><th>Item</th><th class="c">Qty</th>${d.isDelivery ? "" : `<th class="r">Price</th><th class="r">Amount</th>`}</tr></thead><tbody>${rows}</tbody></table>
  <table class="under"><tbody><tr><td class="l">${payRows ? `<table class="pay">${payRows}</table>` : ""}</td><td><table class="sums">${sumRows}</table></td></tr></tbody></table>
  ${d.isDelivery ? `<div class="note">Received the above goods in good order.</div>` : d.terms ? `<div class="note">${esc(d.terms)}</div>` : ""}
  ${d.isDelivery ? `<table class="sign"><tr><td><div class="line"></div>Issued by: ${esc(d.user || "Staff")}</td><td><div class="line"></div>Received by (name &amp; sign)</td></tr></table>` : ""}
  <div class="foot">${esc(d.footer)}</div>${d.customStamp ? `<div class="freestamp">${esc(d.customStamp)}</div>` : ""}</div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}

/* ========================= 2. FORMAL INVOICE ========================= */
function formal(d) {
  const a = d.accent, b = d.brand;
  const rows = d.lines.map((l, i) => `<tr><td class="c">${i + 1}</td><td>${esc(l.desc)}</td><td class="c">${l.qty}</td>${d.isDelivery ? "" : `<td class="r">${num(l.price)}</td><td class="r">${num(l.total)}</td>`}</tr>`).join("");
  const cols = d.isDelivery ? 3 : 5;
  const sumRows = d.isDelivery
    ? `<tr><td colspan="${cols - 1}" class="r b">Total items</td><td class="c b">${d.totalQty}</td></tr>`
    : sums(d).map((s) => `<tr class="${s.grand ? "gt" : ""}"><td colspan="${cols - 1}" class="r">${esc(s.label)}</td><td class="r b">${esc(s.value)}</td></tr>`).join("");
  const payRows = pays(d).map((s) => `<tr><td>${esc(s.label)}</td><td class="r b ${s.tone || ""}">${esc(s.value)}</td></tr>`).join("");
  const css = `
  body { padding:30px 36px; font-size:13px; line-height:1.4; font-family: Georgia, "Times New Roman", serif; }
  .wrap { max-width:760px; margin:0 auto; border:2px solid #1B2430; padding:18px 20px; }
  table { width:100%; border-collapse:collapse; }
  .head td { vertical-align:top; } .brand { font-size:26px; font-weight:700; text-transform:uppercase; letter-spacing:1px; }
  .small { font-size:12px; color:#333; } .title { text-align:right; font-size:24px; font-weight:700; letter-spacing:3px; text-transform:uppercase; color:${a}; }
  .rule { border-top:3px double #1B2430; margin:10px 0 12px; }
  table.two td { width:50%; vertical-align:top; border:1px solid #1B2430; padding:7px 10px; } table.two .k { font-size:10.5px; text-transform:uppercase; letter-spacing:1px; color:#555; }
  table.grid { margin-top:12px; } table.grid th { border:1px solid #1B2430; background:#EDEDED; padding:6px 8px; font-size:11px; text-transform:uppercase; letter-spacing:1px; text-align:left; }
  table.grid td { border:1px solid #1B2430; padding:6px 8px; vertical-align:top; }
  .c { text-align:center; width:48px; } .r { text-align:right; white-space:nowrap; } .b { font-weight:700; }
  table.grid th.c, table.grid th.r { text-align:inherit; } table.grid td.r { width:110px; }
  tr.gt td { border-top:2px solid #1B2430; font-size:15px; font-weight:700; background:#F4F4F4; }
  .words { margin-top:10px; border:1px solid #1B2430; padding:7px 10px; font-style:italic; }
  table.pay { margin-top:10px; width:48%; } table.pay td { border:1px solid #999; padding:4px 8px; } .ok { color:#15803D; } .due { color:#B91C1C; }
  .stamp { display:inline-block; border:2px solid ${d.stampColor}; color:${d.stampColor}; font-weight:700; letter-spacing:2px; padding:2px 12px; text-transform:uppercase; margin-top:6px; }
  table.sig { margin-top:34px; } table.sig td { width:33%; padding-right:14px; font-size:11px; color:#444; vertical-align:bottom; } .line { border-bottom:1px solid #000; height:34px; margin-bottom:3px; }
  .terms { margin-top:14px; font-size:11px; color:#444; } .foot { margin-top:10px; text-align:center; font-size:11px; color:#444; }
  ${A4_PRINT}`;
  const words = !d.isDelivery && d.words ? `<div class="words">Amount in words: <b>${esc(d.words)}</b></div>` : "";
  const body = `<div class="wrap">
  <table class="head"><tr><td><div class="brand">${esc(b.name)}</div><div class="small">${esc(b.location || "")}</div><div class="small">${esc(contact(b))}</div>${d.vatOn && b.kraPin ? `<div class="small">KRA PIN: ${esc(b.kraPin)}</div>` : ""}</td><td><div class="title">${esc(d.docTitle)}</div><div style="text-align:right">${d.number ? `<b>No. ${esc(d.number)}</b>` : ""}${d.isDelivery ? "" : `<br><span class="stamp">${esc(d.stamp)}</span>`}</div></td></tr></table>
  <div class="rule"></div>
  <table class="two"><tr><td><div class="k">${d.isDelivery ? "Deliver to" : "Billed to"}</div><b>${esc(who(d))}</b>${d.phone ? `<br>${esc(d.phone)}` : ""}</td><td><div class="k">Details</div>Date: ${esc(d.when)}<br>Served by: ${esc(d.user || "Staff")}</td></tr></table>
  <table class="grid"><thead><tr><th class="c">No.</th><th>Description</th><th class="c">Qty</th>${d.isDelivery ? "" : `<th class="r">Unit price</th><th class="r">Amount (KES)</th>`}</tr></thead><tbody>${rows}${sumRows}</tbody></table>
  ${words}
  ${payRows ? `<table class="pay">${payRows}</table>` : ""}
  <table class="sig"><tr><td><div class="line"></div>Issued by: ${esc(d.user || "Staff")}</td><td><div class="line"></div>${d.isDelivery ? "Received by (name &amp; sign)" : "Customer signature"}</td><td><div class="line"></div>Date</td></tr></table>
  ${d.isDelivery ? `<div class="terms">Received the above goods in good order.</div>` : d.terms ? `<div class="terms">${esc(d.terms)}</div>` : ""}
  <div class="foot">${esc(d.footer)}</div>${d.customStamp ? `<div style="margin-top:8px;text-align:right"><span class="stamp" style="color:#B91C1C;border-color:#B91C1C">${esc(d.customStamp)}</span></div>` : ""}
  </div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}

/* =========================== 3. MODERN CARDS =========================== */
function modern(d) {
  const a = d.accent, b = d.brand;
  const items = d.lines.map((l) => `<div class="it"><div class="d">${esc(l.desc)}</div>${d.isDelivery ? `<div class="q">× ${l.qty}</div>` : `<div class="q">${l.qty} × ${num(l.price)}</div><div class="t">${num(l.total)}</div>`}</div>`).join("");
  const sumRows = sums(d).map((s) => `<div class="sr ${s.grand ? "g" : ""}"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const payRows = pays(d).map((s) => `<div class="sr ${s.tone || ""}"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const css = `
  body { background:#fff; padding:26px; font-size:16px; }
  .wrap { max-width:700px; margin:0 auto; }
  .hero { background:${a}; color:#fff; border-radius:18px; padding:22px 24px; display:flex; justify-content:space-between; gap:16px; align-items:flex-start; }
  .hero .n { font-size:26px; font-weight:800; line-height:1.1; text-transform:uppercase; } .hero .s { opacity:.9; font-size:13px; margin-top:6px; line-height:1.4; }
  .pill { display:inline-block; background:#fff; color:${a}; font-weight:800; letter-spacing:1px; text-transform:uppercase; border-radius:999px; padding:6px 14px; font-size:13px; } .no { font-weight:800; margin-top:8px; text-align:right; }
  .cards { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin:14px 0; }
  .card { background:#F3F6F9; border-radius:14px; padding:12px 14px; } .k { font-size:11px; text-transform:uppercase; letter-spacing:1px; color:#5A6472; font-weight:700; } .v { font-weight:700; margin-top:3px; }
  .it { display:grid; grid-template-columns:1fr auto auto; gap:12px; align-items:baseline; padding:13px 4px; border-bottom:1px dashed #C9D1DA; break-inside:avoid; }
  .it .d { font-weight:700; font-size:17px; } .it .q { color:#5A6472; white-space:nowrap; } .it .t { font-weight:800; min-width:90px; text-align:right; white-space:nowrap; }
  .totals { margin-top:14px; background:#F3F6F9; border-radius:16px; padding:10px 18px; }
  .sr { display:flex; justify-content:space-between; padding:7px 0; } .sr.g { border-top:2px solid #1B2430; margin-top:6px; padding-top:12px; font-size:24px; font-weight:800; color:${a}; }
  .sr.ok b { color:#15926A; } .sr.due { color:#DC3B2E; font-weight:800; }
  .paybox { margin-top:12px; border:2px solid #E3E8EE; border-radius:16px; padding:8px 18px; }
  .note { margin-top:16px; color:#5A6472; font-size:13px; } .foot { margin-top:16px; text-align:center; color:#5A6472; font-size:13px; }
  .sign { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-top:34px; font-size:12px; color:#5A6472; } .sign .l { border-bottom:1px solid #1B2430; height:34px; margin-bottom:4px; }
  .fs { margin-top:16px; text-align:right; } .fs span { display:inline-block; border:3px double #B91C1C; color:#B91C1C; font-weight:800; padding:6px 16px; border-radius:10px; text-transform:uppercase; }
  @media (max-width:520px){ .cards{grid-template-columns:1fr;} }
  ${A4_PRINT}`;
  const body = `<div class="wrap">
  <div class="hero ink"><div><div class="n">${esc(b.name)}</div><div class="s">${esc([b.location, contact(b)].filter(Boolean).join(" · "))}${d.vatOn && b.kraPin ? ` · PIN ${esc(b.kraPin)}` : ""}</div></div>
  <div><span class="pill">${esc(d.docTitle)}</span>${d.number ? `<div class="no">No. ${esc(d.number)}</div>` : ""}${d.isDelivery ? "" : `<div class="no">${esc(d.stamp)}</div>`}</div></div>
  <div class="cards"><div class="card"><div class="k">${d.isDelivery ? "Deliver to" : "Customer"}</div><div class="v">${esc(who(d))}</div>${d.phone ? `<div>${esc(d.phone)}</div>` : ""}</div><div class="card"><div class="k">Date</div><div class="v">${esc(d.when)}</div></div><div class="card"><div class="k">Served by</div><div class="v">${esc(d.user || "Staff")}</div></div></div>
  ${items}
  <div class="totals">${sumRows}</div>
  ${payRows ? `<div class="paybox">${payRows}</div>` : ""}
  ${d.isDelivery ? `<div class="note">Received the above goods in good order.</div><div class="sign"><div><div class="l"></div>Issued by: ${esc(d.user || "Staff")}</div><div><div class="l"></div>Received by (name &amp; sign)</div></div>` : d.terms ? `<div class="note">${esc(d.terms)}</div>` : ""}
  <div class="foot">${esc(d.footer)}</div>${d.customStamp ? `<div class="fs"><span>${esc(d.customStamp)}</span></div>` : ""}</div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}

/* =========================== 4. EASY TO READ =========================== */
function easy(d) {
  const b = d.brand;
  const items = d.lines.map((l) => `<div class="it"><div class="d">${esc(l.desc)}</div>${d.isDelivery ? `<div class="m">Quantity: <b>${l.qty}</b></div>` : `<div class="m"><span>${l.qty} × ${num(l.price)}</span><b>${kes(l.total)}</b></div>`}</div>`).join("");
  const total = d.isDelivery ? `<div class="big">Total items: ${d.totalQty}</div>` : `<div class="big" style="background:${d.stampColor}">${esc(d.stamp)} — ${kes(d.grand)}</div>`;
  const extra = d.isDelivery ? "" : sums(d).filter((s) => !s.grand).map((s) => `<div class="line"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const payRows = pays(d).map((s) => `<div class="line ${s.tone || ""}"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const css = `
  body { padding:30px 34px; font-size:24px; line-height:1.35; }
  .wrap { max-width:760px; margin:0 auto; }
  h1 { font-size:36px; margin:0; text-transform:uppercase; line-height:1.05; } .sub { color:#444; font-size:19px; margin-top:6px; }
  .doc { margin:18px 0 6px; font-size:30px; font-weight:800; color:${d.accent}; text-transform:uppercase; } .who { font-size:22px; padding-bottom:14px; border-bottom:4px solid #1B2430; }
  .it { padding:16px 0; border-bottom:2px solid #D6DCE3; break-inside:avoid; } .it .d { font-size:27px; font-weight:800; } .it .m { display:flex; justify-content:space-between; gap:16px; margin-top:6px; color:#333; font-size:23px; }
  .big { margin-top:20px; padding:18px 20px; background:#1B2430; color:#fff; font-size:32px; font-weight:800; text-align:center; border-radius:14px; }
  .line { display:flex; justify-content:space-between; gap:14px; padding:9px 0; border-bottom:1px solid #E1E6EC; font-size:22px; } .line.ok b { color:#15803D; } .line.due { color:#B91C1C; font-weight:800; }
  .terms { margin-top:20px; font-size:17px; color:#444; } .foot { margin-top:16px; text-align:center; font-size:18px; color:#444; }
  .sign { display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:44px; font-size:16px; } .sign .l { border-bottom:2px solid #000; height:44px; margin-bottom:4px; }
  .fs { margin-top:16px; text-align:center; font-size:26px; font-weight:800; color:#B91C1C; text-transform:uppercase; }
  ${A4_PRINT}`;
  const body = `<div class="wrap"><h1>${esc(b.name)}</h1><div class="sub">${esc([b.location, contact(b)].filter(Boolean).join(" · "))}${d.vatOn && b.kraPin ? ` · PIN ${esc(b.kraPin)}` : ""}</div>
  <div class="doc">${esc(d.docTitle)}${d.number ? ` · No. ${esc(d.number)}` : ""}</div>
  <div class="who">${d.isDelivery ? "Deliver to" : "For"}: <b>${esc(who(d))}</b>${d.phone ? ` · ${esc(d.phone)}` : ""}<br>${esc(d.when)} · Served by ${esc(d.user || "Staff")}</div>
  ${items}${extra}${total}${payRows ? `<div style="margin-top:14px">${payRows}</div>` : ""}
  ${d.isDelivery ? `<div class="terms">Received the above goods in good order.</div><div class="sign"><div><div class="l"></div>Issued by: ${esc(d.user || "Staff")}</div><div><div class="l"></div>Received by (name &amp; sign)</div></div>` : d.terms ? `<div class="terms">${esc(d.terms)}</div>` : ""}
  <div class="foot">${esc(d.footer)}</div>${d.customStamp ? `<div class="fs">${esc(d.customStamp)}</div>` : ""}</div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}

/* ============================ 5/6. THERMAL ROLLS ============================ */
function roll(d, { mm, fs, big }) {
  const b = d.brand;
  const dash = `<div class="dash"></div>`;
  const items = d.lines.map((l) => `<div class="it"><div class="d">${esc(l.desc)}</div>${d.isDelivery ? `<div class="r2"><span>Qty</span><b>${l.qty}</b></div>` : `<div class="r2"><span>${l.qty} × ${num(l.price)}</span><b>${num(l.total)}</b></div>`}</div>`).join("");
  const sumRows = sums(d).map((s) => `<div class="r2 ${s.grand ? "g" : ""}"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const payRows = pays(d).map((s) => `<div class="r2"><span>${esc(s.label)}</span><b>${esc(s.value)}</b></div>`).join("");
  const css = `
  @page { size:${mm}mm auto; margin:2mm; }
  body { width:${mm - 6}mm; margin:0 auto; padding:2mm 0; font-family:"Courier New", ui-monospace, monospace; font-size:${fs}px; line-height:1.3; color:#000; }
  .c { text-align:center; } .brand { font-size:${big}px; font-weight:800; text-transform:uppercase; line-height:1.1; }
  .dash { border-top:1px dashed #000; margin:6px 0; } .r2 { display:flex; justify-content:space-between; gap:6px; } .r2 b { white-space:nowrap; }
  .it { margin:4px 0; break-inside:avoid; } .it .d { font-weight:700; word-break:break-word; }
  .g { font-size:${fs + 3}px; font-weight:800; border-top:1px solid #000; margin-top:3px; padding-top:3px; }
  .doc { font-weight:800; text-transform:uppercase; letter-spacing:1px; }`;
  const body = `<div class="c"><div class="brand">${esc(b.name)}</div>${b.location ? `<div>${esc(b.location)}</div>` : ""}${b.phone ? `<div>Tel ${esc(b.phone)}</div>` : ""}${d.vatOn && b.kraPin ? `<div>PIN ${esc(b.kraPin)}</div>` : ""}</div>${dash}
  <div class="c doc">${esc(d.docTitle)}${d.number ? ` #${esc(d.number)}` : ""}</div>
  <div>${esc(d.when)}</div><div>${d.isDelivery ? "To" : "Customer"}: ${esc(who(d))}${d.phone ? ` (${esc(d.phone)})` : ""}</div><div>Served by: ${esc(d.user || "Staff")}</div>${dash}
  ${items}${dash}${sumRows}${payRows ? `${dash}${payRows}` : ""}${dash}
  ${d.isDelivery ? `<div>Received in good order</div><div style="margin-top:22px;border-top:1px solid #000">Name &amp; sign</div>` : `<div class="c doc">${esc(status(d))}</div>`}
  ${d.customStamp ? `<div class="c doc">** ${esc(d.customStamp)} **</div>` : ""}
  <div class="c" style="margin-top:6px">${esc(d.footer)}</div><div class="c">.</div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}
const roll80 = (d) => roll(d, { mm: 80, fs: 12, big: 17 });
const roll58 = (d) => roll(d, { mm: 58, fs: 10, big: 13 });

/* ========================= 7. BLACK & WHITE (TEXT) ========================= */
const W = 44;
const wrap = (text, width) => {
  const out = []; let cur = "";
  for (const w of String(text || "").split(/\s+/).filter(Boolean)) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= width) cur += " " + w;
    else { out.push(cur); cur = w; }
    while (cur.length > width) { out.push(cur.slice(0, width)); cur = cur.slice(width); }
  }
  if (cur) out.push(cur);
  return out.length ? out : [""];
};
const lr = (l, r, width = W) => { const gap = Math.max(1, width - l.length - r.length); return l + " ".repeat(gap) + r; };
const mid = (t, width = W) => " ".repeat(Math.max(0, Math.floor((width - t.length) / 2))) + t;
function plain(d) {
  const b = d.brand;
  const L = [];
  const rule = (ch = "-") => L.push(ch.repeat(W));
  wrap(b.name.toUpperCase(), W).forEach((x) => L.push(mid(x)));
  if (b.location) wrap(b.location, W).forEach((x) => L.push(mid(x)));
  const c = contact(b); if (c) wrap(c, W).forEach((x) => L.push(mid(x)));
  if (d.vatOn && b.kraPin) L.push(mid(`PIN ${b.kraPin}`));
  rule("=");
  L.push(mid(`${d.docTitle.toUpperCase()}${d.number ? "  No. " + d.number : ""}`));
  rule("=");
  L.push(lr("Date:", d.when)); L.push(lr(d.isDelivery ? "Deliver to:" : "Customer:", who(d).slice(0, 30)));
  if (d.phone) L.push(lr("Phone:", d.phone));
  L.push(lr("Served by:", String(d.user || "Staff").slice(0, 28)));
  rule();
  L.push(d.isDelivery ? lr("ITEM", "QTY") : lr("ITEM", "AMOUNT"));
  rule();
  d.lines.forEach((l, i) => {
    wrap(`${i + 1}. ${l.desc}`, W).forEach((x) => L.push(x));
    L.push(d.isDelivery ? lr("", `qty ${l.qty}`) : lr(`   ${l.qty} x ${num(l.price)}`, num(l.total)));
  });
  rule();
  sums(d).forEach((s) => L.push(s.grand ? lr(s.label.toUpperCase(), s.value) : lr(s.label, s.value)));
  const p = pays(d); if (p.length) { rule(); p.forEach((s) => L.push(lr(s.label, s.value))); }
  rule("=");
  if (d.isDelivery) { L.push("Received the above goods in good order."); L.push(""); L.push(""); L.push("______________________  ______________"); L.push("Received by (name & sign)       Date"); }
  else { L.push(mid(`*** ${d.stamp} ***`)); if (d.terms) wrap(d.terms, W).forEach((x) => L.push(x)); }
  if (d.customStamp) L.push(mid(`[ ${d.customStamp} ]`));
  if (d.footer) wrap(d.footer, W).forEach((x) => L.push(mid(x)));
  const css = `body { padding:22px; color:#000; background:#fff; } pre { margin:0 auto; width:max-content; max-width:100%; font-family:"Courier New", ui-monospace, monospace; font-size:14px; line-height:1.35; white-space:pre-wrap; } ${A4_PRINT}`;
  return page(`${d.docTitle} ${d.number || ""}`, css, `<pre>${esc(L.join("\n"))}</pre>`);
}

/* ========================= 8. HALF PAGE (A5 SLIP) ========================= */
function slip(d) {
  const a = d.accent, b = d.brand;
  const rows = d.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.desc)}</td><td class="r">${l.qty}</td>${d.isDelivery ? "" : `<td class="r">${num(l.price)}</td><td class="r">${num(l.total)}</td>`}</tr>`).join("");
  const sumRows = sums(d).map((s) => `<tr class="${s.grand ? "g" : ""}"><td>${esc(s.label)}</td><td class="r">${esc(s.value)}</td></tr>`).join("");
  const payLine = pays(d).filter((s) => s.label !== "Balance due").map((s) => `${esc(s.label)}: <b>${esc(s.value)}</b>`).join(" &nbsp;·&nbsp; ");
  const css = `
  @page { size:A5 landscape; margin:8mm; }
  body { padding:10px 14px; font-size:12px; line-height:1.3; }
  table { width:100%; border-collapse:collapse; }
  .top td { vertical-align:top; padding-bottom:6px; border-bottom:2px solid ${a}; } .brand { font-size:17px; font-weight:800; text-transform:uppercase; } .small { font-size:10.5px; color:#555; }
  .t { text-align:right; } .doc { font-size:15px; font-weight:800; color:${a}; text-transform:uppercase; }
  .meta { margin:6px 0; font-size:11px; } .meta td { padding:1px 0; }
  table.items { margin-top:4px; } table.items th { background:${a}; color:#fff; text-align:left; padding:4px 6px; font-size:10px; text-transform:uppercase; } table.items td { padding:3px 6px; border-bottom:1px solid #DDD; }
  .r { text-align:right; white-space:nowrap; } table.items th.r { text-align:right; }
  table.sums { width:46%; margin-left:auto; margin-top:6px; } table.sums td { padding:2px 6px; } table.sums tr.g td { border-top:2px solid #000; font-size:14px; font-weight:800; color:${a}; }
  .pay { margin-top:5px; font-size:11px; } .stamp { color:${d.stampColor}; font-weight:800; letter-spacing:2px; text-transform:uppercase; }
  .sign { margin-top:14px; display:flex; gap:24px; font-size:10px; color:#555; } .sign div { flex:1; border-top:1px solid #000; padding-top:2px; }
  .foot { margin-top:6px; text-align:center; font-size:10px; color:#555; }`;
  const body = `<table class="top"><tr><td><div class="brand">${esc(b.name)}</div><div class="small">${esc([b.location, contact(b)].filter(Boolean).join(" · "))}${d.vatOn && b.kraPin ? ` · PIN ${esc(b.kraPin)}` : ""}</div></td>
  <td class="t"><div class="doc">${esc(d.docTitle)}</div>${d.number ? `<b>No. ${esc(d.number)}</b>` : ""}${d.isDelivery ? "" : ` <span class="stamp">${esc(d.stamp)}</span>`}</td></tr></table>
  <table class="meta"><tr><td>${d.isDelivery ? "Deliver to" : "Customer"}: <b>${esc(who(d))}</b>${d.phone ? ` · ${esc(d.phone)}` : ""}</td><td class="t">${esc(d.when)} · Served by ${esc(d.user || "Staff")}</td></tr></table>
  <table class="items"><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th>${d.isDelivery ? "" : `<th class="r">Price</th><th class="r">Amount</th>`}</tr></thead><tbody>${rows}</tbody></table>
  <table class="sums">${sumRows}</table>
  ${payLine ? `<div class="pay">${payLine}${d.balance ? ` &nbsp;·&nbsp; <b style="color:#B91C1C">Balance due: ${kes(d.balance)}</b>` : ""}</div>` : ""}
  ${d.isDelivery ? `<div class="sign"><div>Issued by: ${esc(d.user || "Staff")}</div><div>Received by (name &amp; sign)</div></div>` : ""}
  <div class="foot">${esc(d.footer)}${d.customStamp ? ` · <b>${esc(d.customStamp)}</b>` : ""}</div>`;
  return page(`${d.docTitle} ${d.number || ""}`, css, body);
}

const RENDER = {
  "Classic": classic,
  "Formal invoice": formal,
  "Modern cards": modern,
  "Easy to read": easy,
  "Narrow (80mm roll)": roll80,
  "Slim (58mm roll)": roll58,
  "Black & white": plain,
  "Half page (A5 slip)": slip,
};

/* The one door in. `d` is described at the top of this file's callers
   (ReceiptTab.openPdf); an unknown key falls back to Classic rather than
   printing nothing. */
export function renderReceipt(formatKey, d) {
  return (RENDER[resolveFormat(formatKey)] || classic)(d);
}

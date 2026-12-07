/* ---------------------------------------------------------
   DOC KIT — the pieces every printed paper in the shop shares.

   Before this, the receipt, quotation, sales report, statement, slip and
   reorder list each carried their own copy of the header, the money format and
   the print rules, and they had drifted apart: the receipt had the shop's phone
   and both emails, the quotation had neither; only the receipt could be read
   back as a proper document. Anything common now lives here, so a fix is made
   once and every paper gets it.

   Pure (no React, no DOM), so it can be checked with node.
--------------------------------------------------------- */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* "KES 4,500" — whole shillings, thousands separated. */
export const kes = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString("en-KE")}`;

/* ---------- Amount in words ----------------------------------------------
   Printed under every total. A figure can be altered with one pen stroke
   (1,500 -> 11,500); a sentence cannot, which is why cheques and invoices
   carry it. 4500 -> "Four thousand five hundred shillings only". */
const ONES = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function belowThousand(n) {
  const out = [];
  if (n >= 100) {
    out.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
    if (n) out.push("and");
  }
  if (n >= 20) out.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ""));
  else if (n > 0) out.push(ONES[n]);
  return out.join(" ");
}

export function amountInWords(amount) {
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return "Zero shillings only";
  const parts = [];
  for (const [v, name] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]]) {
    if (n >= v) {
      parts.push(`${belowThousand(Math.floor(n / v))} ${name}`);
      n %= v;
    }
  }
  if (n > 0) parts.push(parts.length && n < 100 ? `and ${belowThousand(n)}` : belowThousand(n));
  const text = parts.join(" ");
  const whole = Math.round(Math.abs(Number(amount) || 0));
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} ${whole === 1 ? "shilling" : "shillings"} only`;
}

/* ---------- Dates --------------------------------------------------------- */
export const longDate = (d = new Date()) =>
  new Date(d).toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
export const shortDate = (d) =>
  new Date(d).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" });
export const longDateTime = (d = new Date()) =>
  new Date(d).toLocaleString("en-KE", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const addDays = (d, days) => {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
};

/* ---------- Shop identity ------------------------------------------------- */

/* The shop's name, place, phone and every email, as the block that sits top-left
   on a paper. `pin` adds the KRA PIN (tax documents only). */
export function shopBlock(info, { pin = false } = {}) {
  const b = (info && info.branch) || {};
  const m = (info && info.main) || {};
  const emails = [b.email, m.email].filter(Boolean).map(esc).join(" &nbsp;·&nbsp; ");
  /* Optional logo: set `logo` on the branch in shopInfo.js to a data: URI or a
     same-site path ("/logo.png"). A remote address may be blocked when the PDF
     is drawn, so a data URI is the safe choice. */
  return `
      ${b.logo ? `<img src="${esc(b.logo)}" alt="" style="height:46px;max-width:180px;object-fit:contain;display:block;margin-bottom:6px">` : ""}
      <div class="brand">${esc(b.name)}</div>
      ${b.location ? `<div class="loc">${esc(b.location)}</div>` : ""}
      ${b.tagline ? `<div class="tag">${esc(b.tagline)}</div>` : ""}
      <div class="small">${b.phone ? `<b>Tel:</b> ${esc(b.phone)}` : ""}${emails ? `${b.phone ? " &nbsp;·&nbsp; " : ""}${emails}` : ""}</div>
      ${pin && b.kraPin ? `<div class="small"><b>PIN:</b> ${esc(b.kraPin)}</div>` : ""}`;
}

/* "A branch reporting to <main shop> · Tel · Email" — the line at the very foot. */
export function mainLine(info) {
  const m = (info && info.main) || {};
  const bits = [
    m.name ? esc(m.name) : "",
    m.phone ? `Tel: ${esc(m.phone)}` : "",
    m.email ? `Email: ${esc(m.email)}` : "",
  ].filter(Boolean);
  return bits.length ? `A branch reporting to ${bits.join(" &nbsp;·&nbsp; ")}` : "";
}

/* ---------- Shared print rules ---------------------------------------------
   Appended to the END of each paper's own <style>, so it only adds — nothing a
   paper already looks like is overridden except where the rule below is the
   point:

   - the heading row of a long table repeats on every sheet, and the total row
     is not repeated (it used to be drawn at the top of the next sheet)
   - a row, a box or a signature block is never cut across two sheets
   - a heading is never left alone at the foot of a sheet
   - colours (the accent bands, status colours) survive "Print" and "Save as PDF" */
export const docCss = (accent = "#2563EB") => `
  @page { size: A4; margin: 12mm; }
  thead { display: table-header-group; }
  tfoot { display: table-row-group; }
  tr, .box, .sign, .words, .terms, .agebox, .totbox { break-inside: avoid; page-break-inside: avoid; }
  h3, h2 { break-after: avoid; page-break-after: avoid; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .words { margin-top:12px; padding:8px 12px; border:1px dashed #CBD3DC; border-radius:6px; font-size:12px; color:#1B2430; background:#F7F9FB; }
  .words b { color:#5A6472; font-size:10.5px; text-transform:uppercase; letter-spacing:1px; margin-right:6px; }
  .terms { margin-top:12px; font-size:11px; color:#5A6472; line-height:1.45; }
  .terms b { color:#1B2430; }
  .kv { width:100%; border-collapse:collapse; }
  .kv td { padding:4px 0; font-size:12.5px; vertical-align:top; }
  .kv td:first-child { color:#5A6472; width:38%; }
  .chips { display:flex; gap:8px; flex-wrap:wrap; margin:12px 0 4px; }
  .chip { border:1px solid #DEE3E9; border-top:3px solid ${accent}; border-radius:6px; padding:8px 12px; min-width:118px; background:#fff; }
  .chip .k { font-size:10px; text-transform:uppercase; letter-spacing:.6px; color:#5A6472; font-weight:700; }
  .chip .v { font-size:15px; font-weight:800; margin-top:2px; }
  .chip.good { border-top-color:#15926A; } .chip.bad { border-top-color:#DC3B2E; }
  .agebox { margin-top:14px; border:1px solid #CBD3DC; border-radius:6px; overflow:hidden; }
  .agebox .t { background:#EEF2F6; padding:6px 10px; font-size:10.5px; text-transform:uppercase; letter-spacing:1px; color:#5A6472; font-weight:700; }
  .agebox table { margin:0; }
  .agebox th, .agebox td { text-align:right; padding:7px 12px; font-size:12px; }
  .agebox th { color:#5A6472; font-size:10.5px; text-transform:uppercase; letter-spacing:.5px; border-bottom:1px solid #EEF2F6; }
  .sig3 { width:100%; border-collapse:collapse; margin-top:28px; }
  .sig3 td { width:33%; padding:0 8px; vertical-align:bottom; font-size:11px; color:#5A6472; }
  .sig3 .line { border-bottom:1px solid #1B2430; height:28px; margin-bottom:4px; }
  .mainshop { margin-top:6px; color:#5A6472; font-size:10.5px; text-align:center; }
`;

/* ---------- Account ageing ------------------------------------------------
   How old is the money a customer still owes? Payments are set against the
   OLDEST charges first (the way a shopkeeper reads a ledger), and what is left
   of each charge is filed by how long ago the goods went out.

     { current, d30, d60, d90, total }
     current = 0-30 days   d30 = 31-60   d60 = 61-90   d90 = over 90

   Returns null when the ledger cannot be trusted to explain the balance — the
   ageing total must equal the balance the account shows, otherwise there is an
   opening balance or an edit the transactions do not describe, and printing a
   confident-looking table that disagrees with the balance would be worse than
   printing none. */
export function agingOf(txns = [], balance = 0, now = Date.now()) {
  const list = txns
    .map((t) => ({ kind: t.kind, amount: Number(t.amount) || 0, ts: new Date(t.ts).getTime() }))
    .filter((t) => Number.isFinite(t.ts))
    .sort((a, b) => a.ts - b.ts);
  let credit = list.filter((t) => t.kind === "payment").reduce((n, t) => n + t.amount, 0);
  const out = { current: 0, d30: 0, d60: 0, d90: 0, total: 0 };
  for (const t of list) {
    if (t.kind !== "charge") continue;
    const used = Math.min(credit, t.amount);
    credit -= used;
    const left = t.amount - used;
    if (left <= 0) continue;
    const days = Math.floor((now - t.ts) / 86400000);
    const key = days <= 30 ? "current" : days <= 60 ? "d30" : days <= 90 ? "d60" : "d90";
    out[key] += left;
    out.total += left;
  }
  if (Math.abs(out.total - (Number(balance) || 0)) > 1) return null;
  return out;
}

export function ageingHtml(a) {
  if (!a || a.total <= 0) return "";
  const cell = (n) => (n ? kes(n) : "—");
  return `<div class="agebox"><div class="t">How old is the balance</div>
    <table><thead><tr><th>0–30 days</th><th>31–60 days</th><th>61–90 days</th><th>Over 90 days</th></tr></thead>
    <tbody><tr><td>${cell(a.current)}</td><td>${cell(a.d30)}</td><td>${cell(a.d60)}</td><td style="${a.d90 ? "color:#DC3B2E;font-weight:800" : ""}">${cell(a.d90)}</td></tr></tbody></table></div>`;
}

/* First and last day a ledger covers, for "Statement period". */
export function periodOf(txns = []) {
  const ts = txns.map((t) => new Date(t.ts).getTime()).filter(Number.isFinite);
  if (!ts.length) return "";
  const lo = Math.min(...ts), hi = Math.max(...ts);
  return shortDate(lo) === shortDate(hi) ? shortDate(lo) : `${shortDate(lo)} – ${shortDate(hi)}`;
}

/* ---------- The receipt's page layout, for the papers that share it ---------
   Top band (shop left, paper right), two boxes (who / details), ruled items,
   payment + sums underneath, signatures. This is the layout the receipt has
   always had; the quotation and the account statement now use the same one so
   the three look like they came from the same shop. */
export const paperCss = (accent = "#2563EB") => `
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#1B2430; margin:0; padding:28px; font-size:13px; }
  .wrap { max-width: 740px; margin:0 auto; }
  table { width:100%; border-collapse:collapse; }
  table.top { border-bottom:3px solid ${accent}; margin-bottom:12px; }
  table.top td { vertical-align:top; padding:0 0 12px; }
  .brand { font-size:24px; font-weight:800; text-transform:uppercase; letter-spacing:1px; line-height:1.1; }
  .loc { font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1px; color:${accent}; margin-top:3px; }
  .small { color:#5A6472; font-size:11px; margin-top:3px; line-height:1.35; }
  .tag { font-size:12px; font-weight:600; margin-top:4px; }
  td.docbox { width:230px; text-align:right; }
  .doct { font-size:22px; font-weight:800; color:${accent}; text-transform:uppercase; letter-spacing:2px; line-height:1.1; }
  .docno { font-size:15px; font-weight:800; margin-top:4px; }
  table.info { border-spacing:0; margin-bottom:14px; }
  table.info > tbody > tr > td { width:50%; vertical-align:top; padding:0; }
  table.info > tbody > tr > td:first-child { padding-right:6px; }
  table.info > tbody > tr > td:last-child { padding-left:6px; }
  table.box { border:1px solid #CBD3DC; border-radius:6px; overflow:hidden; }
  table.box th { background:#EEF2F6; text-align:left; padding:6px 10px; font-size:10.5px; text-transform:uppercase; letter-spacing:1px; color:#5A6472; border-bottom:1px solid #CBD3DC; }
  table.box td { padding:5px 10px; border-bottom:1px solid #EEF2F6; }
  table.box tr:last-child td { border-bottom:none; }
  table.box td:first-child { color:#5A6472; width:38%; }
  .b { font-weight:700; }
  table.items { border:1px solid #CBD3DC; }
  table.items th { background:${accent}; color:#fff; text-align:left; padding:8px 10px; font-size:10.5px; text-transform:uppercase; letter-spacing:1px; }
  table.items td { padding:8px 10px; border-bottom:1px solid #DEE3E9; vertical-align:top; }
  table.items tbody tr:nth-child(even) td { background:#F7F9FB; }
  table.items td.n { color:#5A6472; width:34px; }
  table.items th.c, table.items td.c { text-align:center; width:56px; }
  table.items th.r, table.items td.r { text-align:right; white-space:nowrap; width:112px; }
  table.items td.nw { white-space:nowrap; }
  table.under { margin-top:14px; }
  table.under > tbody > tr > td { vertical-align:top; padding:0; width:50%; }
  table.under > tbody > tr > td:first-child { padding-right:8px; }
  table.under > tbody > tr > td:last-child { padding-left:8px; }
  table.sums td { padding:6px 10px; border-bottom:1px solid #EEF2F6; }
  table.sums td.r { text-align:right; white-space:nowrap; }
  table.sums tr.grand td { border-top:2px solid #1B2430; border-bottom:none; padding-top:10px; font-size:17px; font-weight:800; color:${accent}; }
  table.sign { margin-top:26px; }
  table.sign td { width:50%; padding:0 8px 0 0; vertical-align:bottom; font-size:11px; color:#5A6472; }
  table.sign td:last-child { padding:0 0 0 8px; }
  table.sign .line { border-bottom:1px solid #1B2430; height:30px; margin-bottom:4px; }
  .foot { margin-top:20px; color:#5A6472; font-size:11.5px; border-top:1px solid #DEE3E9; padding-top:10px; text-align:center; }
  .ok { color:#15926A; } .due { color:#DC3B2E; }
  @media print { body { padding:0; } .wrap { max-width:none; } }
`;

/* ---------------------------------------------------------
   GRID STOCK LIST — many columns on one sheet, numbered, planned page by page.

   The old list printed one row per part. This one prints ONE ENTRY PER CAR (a pair
   of headlights is one entry, "Left · Right"), and lays the entries out in 1 to 4
   columns, filled DOWN each column like a newspaper so the numbers read 1, 2, 3
   down the first column and carry on at the top of the next.

   THE SIZE IS WORKED OUT, NOT GUESSED. For every entry the planner measures how
   many lines its text takes at a given type size and column count, lays the
   entries onto pages exactly as the page will be drawn, and counts the sheets.
   "Fit it on 1 page" then means: the biggest type that still fits on 1 page.

   THE PAGES ARE EXPLICIT. Each sheet is its own block of a fixed height, so the
   PDF / image export and a real printer cut in the same place, and a column is
   never cut across two sheets (which would break the 1, 2, 3 order).

   The part number is optional (showCodes). Off by default: most people reading
   the list want the car and the side, not the shop's internal code.

   Pure, so it can be checked with node.
--------------------------------------------------------- */
import { compactBlock } from "./compactStock.js";

export const SHEET_H = 1089;   // one PDF sheet's height in CSS px (same as DocViewer's PAGE_H)
export const PAGE_W = 794;     // A4 at 96dpi
export const PAD_X = 22;
export const PAD_TOP = 20;
const HEAD_H = 56;             // first sheet only: shop name + title
const CAP = 1000;              // usable height of one sheet — under every printer's real limit
export const FONT_MAX = 14;
export const FONT_MIN = 6;
const AUTO_PAGES = 8;
const AUTO_FONT_MAX = 12;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- the entries ---------- */
export function entriesFor(blocks, { showCodes = false, fullCode = false } = {}) {
  return blocks.map((b) => {
    const { cols, rows } = compactBlock(b.rows, { fullCode });
    return rows.map((r) => {
      const bits = [];
      for (const c of cols) {
        const list = r.cells[c];
        if (!list || !list.length) continue;
        bits.push(showCodes ? `${c} ${list.join(", ")}` : list.length > 1 ? `${c} ×${list.length}` : c);
      }
      if (r.none.length) bits.push(showCodes ? r.none.join(", ") : r.none.length > 1 ? `×${r.none.length}` : "");
      const sub = [bits.filter(Boolean).join(" · "), r.detail, r.shelf ? `Shelf ${r.shelf}` : ""]
        .filter(Boolean)
        .join("  ·  ");
      return { title: r.name, years: r.years, sub };
    });
  });
}

/* ---------- measuring ---------- */
function geom(cols, f) {
  const px = Math.round(Math.max(3, f * 0.5));
  const py = Math.max(1.5, f * 0.25);
  const cellW = (PAGE_W - 2 * PAD_X) / cols - 2 * px;
  return {
    cols, f, px, py,
    capT: Math.max(6, Math.floor(cellW / (f * 0.56))),
    capS: Math.max(6, Math.floor(cellW / (f * 0.84 * 0.54))),
    hh: (f + 1) * 1.2 + 14, // section heading incl. its top margin
  };
}

function entryH(e, n, g) {
  const tl = Math.max(1, Math.ceil(`${n}. ${e.title} ${e.years}`.length / g.capT));
  const sl = e.sub ? Math.ceil(e.sub.length / g.capS) : 0;
  return tl * g.f * 1.18 + sl * g.f * 0.84 * 1.2 + 2 * g.py + 1;
}

function slabH(list, from, count, r, cols, g) {
  let h = 0;
  for (let j = 0; j < r; j++) {
    let m = 0;
    for (let c = 0; c < cols; c++) {
      const idx = c * r + j;
      if (idx < count) m = Math.max(m, entryH(list[from + idx], from + idx + 1, g));
    }
    h += m;
  }
  return h;
}

/* ---------- the plan: which slab of which section sits on which sheet ---------- */
export function planPages(entries, cols, f) {
  const g = geom(cols, f);
  const pages = [];
  let page = { y: HEAD_H, parts: [] };
  const next = () => { pages.push(page); page = { y: 0, parts: [] }; };

  entries.forEach((list, bi) => {
    let from = 0;
    while (from < list.length) {
      const avail = CAP - page.y - g.hh;
      const rem = list.length - from;
      let best = 0, bestH = 0;
      const maxR = Math.ceil(rem / cols);
      for (let r = 1; r <= maxR; r++) {
        const count = Math.min(rem, r * cols);
        const h = slabH(list, from, count, r, cols, g);
        if (h <= avail) { best = r; bestH = h; } else break;
      }
      if (!best) {
        if (page.parts.length) { next(); continue; }
        best = 1;
        bestH = slabH(list, from, Math.min(rem, cols), 1, cols, g);
      }
      const count = Math.min(rem, best * cols);
      page.parts.push({ bi, from, count, rows: best, cont: from > 0 });
      page.y += g.hh + bestH;
      from += count;
      if (from < list.length) next();
    }
  });
  pages.push(page);
  return pages;
}

/* ---------- choosing columns and type size ---------- */
/* colsChoice: "auto" | 1..4.   target: number of sheets, or "auto". */
export function fitGrid(blocks, { showCodes = false, colsChoice = "auto", target = "auto" } = {}) {
  const colsList = colsChoice === "auto" ? [1, 2, 3, 4] : [Math.min(4, Math.max(1, Number(colsChoice) || 1))];
  const auto = target === "auto";
  const T = auto ? AUTO_PAGES : Math.max(1, Math.floor(Number(target) || 1));
  const fTop = auto ? AUTO_FONT_MAX : FONT_MAX;
  let best = null;
  for (const cols of colsList) {
    const entries = entriesFor(blocks, { showCodes, fullCode: cols <= 2 });
    for (let f = fTop; f >= FONT_MIN - 1e-9; f -= 0.5) {
      const pages = planPages(entries, cols, f);
      if (pages.length <= T) {
        if (!best || f > best.f + 1e-9) best = { cols, f, entries, pages };
        break;
      }
    }
  }
  let overflow = false;
  if (!best) {
    const cols = colsList[colsList.length - 1];
    const entries = entriesFor(blocks, { showCodes, fullCode: cols <= 2 });
    best = { cols, f: FONT_MIN, entries, pages: planPages(entries, cols, FONT_MIN) };
    overflow = true;
  }
  return { ...best, overflow, wanted: T, count: best.entries.reduce((n, l) => n + l.length, 0) };
}

/* ---------- the paper ---------- */
export function gridStockHtml({
  blocks, title, today, shopName, eyebrow, accent = "#2563EB", totalItems = 0,
  showCodes = false, colsChoice = "auto", target = "auto",
  watermark = "", watermarkCss = "",
}) {
  const plan = fitGrid(blocks, { showCodes, colsChoice, target });
  const { cols, f, entries, pages } = plan;
  const g = geom(cols, f);

  const cell = (e, n) =>
    `<td><div class="t"><b>${n}.</b> ${esc(e.title)}${e.years ? ` <span class="y">${esc(e.years)}</span>` : ""}</div>${
      e.sub ? `<div class="s">${esc(e.sub)}</div>` : ""
    }</td>`;

  const slab = (p) => {
    const list = entries[p.bi];
    const b = blocks[p.bi];
    const rows = [];
    for (let j = 0; j < p.rows; j++) {
      const tds = [];
      for (let c = 0; c < cols; c++) {
        const idx = c * p.rows + j;
        tds.push(idx < p.count ? cell(list[p.from + idx], p.from + idx + 1) : "<td></td>");
      }
      rows.push(`<tr>${tds.join("")}</tr>`);
    }
    return `<div class="sech">${esc(b.head)}${p.cont ? " (cont.)" : ""} <span class="sechn">${list.length} item(s)${
      b.cat && b.cat.shelf ? ` · Shelf ${esc(b.cat.shelf)}` : ""
    }</span></div>
    <table class="g"><colgroup>${Array(cols).fill(`<col style="width:${(100 / cols).toFixed(3)}%">`).join("")}</colgroup><tbody>${rows.join("")}</tbody></table>`;
  };

  const head = `<div class="head">
      <div><div class="sub">${esc(eyebrow)}</div><div class="brand">${esc(shopName)}</div></div>
      <div class="doc"><div class="tt">${esc(title)}</div><div class="m">${esc(today)} · ${totalItems} item(s)</div></div>
    </div>`;

  const body = pages
    .map((pg, i) => {
      const last = i === pages.length - 1;
      return `<div class="pg box${last ? " last" : ""}">${i === 0 ? head : ""}${pg.parts.map(slab).join("")}</div>`;
    })
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=${PAGE_W}">
<title>${esc(title)}</title>
<style>
  * { box-sizing:border-box; }
  html, body { margin:0; padding:0; background:#fff; }
  body { font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; color:#1B2430; width:${PAGE_W}px; }
  .pg { position:relative; z-index:1; padding:${PAD_TOP}px ${PAD_X}px 0; }
  .pg:not(.last) { min-height:${SHEET_H}px; }
  .head { height:${HEAD_H - 2}px; display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid ${accent}; padding-bottom:6px; margin-bottom:2px; }
  .sub { color:#5A6472; font-size:9px; letter-spacing:2px; text-transform:uppercase; font-weight:700; }
  .brand { font-size:19px; font-weight:800; text-transform:uppercase; letter-spacing:1px; line-height:1.1; }
  .doc { text-align:right; }
  .tt { font-size:14px; font-weight:800; color:${accent}; text-transform:uppercase; letter-spacing:.8px; line-height:1.15; }
  .m { color:#5A6472; font-size:10.5px; margin-top:3px; }
  .sech { margin-top:8px; background:${accent}; color:#fff; border-radius:3px; padding:3px 8px; font-size:${f + 1}px; line-height:1.2; font-weight:800; text-transform:uppercase; letter-spacing:.6px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .sechn { font-weight:600; text-transform:none; letter-spacing:0; opacity:.9; margin-left:8px; font-size:${Math.max(6, f - 1)}px; }
  table.g { width:100%; border-collapse:collapse; table-layout:fixed; }
  table.g td { vertical-align:top; padding:${g.py}px ${g.px}px; border-bottom:1px solid #E6EBF0; overflow-wrap:anywhere; }
  table.g td + td { border-left:1px solid #EEF2F6; }
  table.g tr { break-inside:avoid; page-break-inside:avoid; }
  .t { font-size:${f}px; line-height:1.18; font-weight:600; }
  .t b { color:${accent}; font-weight:800; }
  .y { color:#5A6472; font-weight:500; }
  .s { font-size:${(f * 0.84).toFixed(2)}px; line-height:1.2; color:#5A6472; }
  ${watermarkCss}
  @page { size:A4; margin:9mm 8mm; }
  @media print {
    body { width:auto; }
    .pg { padding:0; min-height:0 !important; }
    .pg:not(.last) { break-after:page; page-break-after:always; }
  }
</style></head>
<body>
${watermark}
${body}
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;

  return { html, plan: { cols, f, pages: pages.length, overflow: plan.overflow, wanted: plan.wanted, count: plan.count } };
}

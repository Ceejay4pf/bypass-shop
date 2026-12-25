/* ---------------------------------------------------------
   BUSINESS CARDS — one design for every shop: white, blue, red and black, with the shop's
   own name and details and a Prado J150 headlight.

   Plain strings, no browser needed, so the same card is used in three places and can be
   checked with plain node:
     - the opening page, where anybody can pick a shop and print its card;
     - the receipt, in the middle between the two QR codes;
     - a printable sheet of ten.
   Everything is inline-styled so it prints the same from a receipt window as from the page.
   Only facts the system already holds go on a card; a shop with no phone number on file
   gets no phone line rather than a made-up one.
--------------------------------------------------------- */
export const CARD_BLUE = "#1D4ED8";
export const CARD_RED = "#DC2626";
export const CARD_BLACK = "#111111";
export const CARD_PICTURE = "/ads/prado-j150-headlight.jpg";
export const CARD_LINE = "Dealers in motor vehicle parts";
export const DELIVERY_LINE = "We deliver to wherever you are, garages too";
export const DEFAULT_PARTS = "Headlights, Taillights, Doors, Side mirrors, Boots";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* +254791285634 / 0791285634 -> "0791 285 634"; anything else is left as it was typed. */
export function prettyPhone(n) {
  const raw = String(n || "").trim();
  const d = raw.replace(/\D/g, "");
  let local = "";
  if (/^254\d{9}$/.test(d)) local = `0${d.slice(3)}`;
  else if (/^0\d{9}$/.test(d)) local = d;
  return local ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : raw;
}

/* What is already known about each shop, from shopInfo.js and shopRoute.js. Used when the
   database row has no letterhead yet. Quick Jet has no address or phone anywhere, so
   it gets none. */
export const CARD_FALLBACK = {
  "jaspare-auto": { location: "Near Total Northlands", phones: ["0724 450 852", "0795 697 135"], email: "jasparebypass@gmail.com",
    parts: "Headlights, Taillights, Bumpers, Boots, Shocks, Doors, Grilles, Bonnets, Side Mirrors" },
  "jaspare-main": { location: "Nairobi", phones: ["0729 695 400"], email: "jaspareauto@gmail.com" },
  "surefit-autoparts": { location: "Industrial Area, Dunga Road, next to Impala", phones: ["0791 285 634"] },
  "jeyden-autospares": { location: "Dar es Salaam Road, Industrial Area, South B", phones: ["0798 718 321"] },
  "quickjet-autospares": {},
};

const uniq = (list) => [...new Set(list.filter(Boolean))];

/* From a shop in the picker's list. */
export function cardInfoFromShop(s) {
  const fb = CARD_FALLBACK[String(s?.slug || "").toLowerCase()] || {};
  const fromRow = [s?.phone_display || s?.phone, s?.phone2].map(prettyPhone);
  return {
    name: s?.name || "",
    line: CARD_LINE,
    location: s?.location || fb.location || "",
    phones: uniq(fromRow.some(Boolean) ? fromRow : (fb.phones || []).map(prettyPhone)),
    email: s?.email || fb.email || "",
    parts: fb.parts || DEFAULT_PARTS,
  };
}

/* From the letterhead on a receipt (SHOP_INFO.branch). */
export function cardInfoFromBranch(b) {
  const phones = String(b?.phone || "").split(/[\/,]/).map((p) => prettyPhone(p.trim()));
  return {
    name: b?.name || "",
    line: CARD_LINE,
    location: b?.location || "",
    phones: uniq(phones),
    email: b?.email || "",
    parts: b?.parts || DEFAULT_PARTS,
  };
}

/* The Jaspare Auto card: the group, not one shop. */
export function cardInfoJaspareAuto(main) {
  const base = cardInfoFromShop({ slug: "jaspare-main", name: "Jaspare Auto", ...main });
  return { ...base, name: "Jaspare Auto", location: main?.location || "Main shop, Nairobi" };
}

/* One card, 90 x 55 mm. */
export function businessCardHtml(info, { origin = "" } = {}) {
  const name = String(info?.name || "");
  const size = name.length > 30 ? 3.5 : name.length > 22 ? 3.9 : 4.4;
  const phones = (info?.phones || []).slice(0, 2);
  const row = (t, extra = "") => (t ? `<div style="margin-top:.9mm;${extra}">${esc(t)}</div>` : "");
  const lock = "-webkit-print-color-adjust:exact;print-color-adjust:exact;";
  return `<div class="bizcard" style="${lock}position:relative;box-sizing:border-box;width:90mm;height:55mm;overflow:hidden;background:#fff;border:.3mm solid ${CARD_BLACK};border-radius:2mm;font-family:Arial,Helvetica,sans-serif;color:${CARD_BLACK};text-align:left;flex:none">
<div style="${lock}position:absolute;left:0;top:0;bottom:0;width:1.7mm;background:${CARD_RED}"></div>
<div style="${lock}position:absolute;left:1.7mm;top:0;bottom:0;width:1.7mm;background:${CARD_BLUE}"></div>
<div style="${lock}position:absolute;right:0;top:0;bottom:0;width:37mm;background:${CARD_RED};clip-path:polygon(27% 0,100% 0,100% 100%,2% 100%)"></div>
<div style="${lock}position:absolute;right:0;top:0;bottom:0;width:34mm;background:${CARD_BLUE};clip-path:polygon(24% 0,100% 0,100% 100%,0 100%)"></div>
<img alt="Toyota Land Cruiser Prado J150 headlight" src="${esc(origin)}${CARD_PICTURE}" style="position:absolute;right:2.5mm;top:11mm;width:25mm;height:19.5mm;object-fit:cover;border-radius:1.5mm;border:.5mm solid #fff">
<div style="position:absolute;right:2.5mm;top:31.5mm;width:25mm;text-align:center;font-size:1.9mm;color:#fff;letter-spacing:.15mm">PRADO J150</div>
<div style="position:absolute;left:6mm;top:3.4mm;width:46mm">
  <div style="font-size:${size}mm;font-weight:800;line-height:1.08;color:${CARD_BLUE}">${esc(name)}</div>
  <div style="height:.5mm;width:14mm;background:${CARD_RED};margin:1.2mm 0"></div>
  <div style="font-size:2.1mm;font-weight:700;letter-spacing:.2mm;text-transform:uppercase">${esc(info?.line || CARD_LINE)}</div>
  ${row(info?.location, "font-size:2.5mm")}
  ${phones.map((p) => row(p, `font-size:3.1mm;font-weight:800;color:${CARD_RED}`)).join("")}
  ${row(info?.email, "font-size:2.2mm")}
  ${row(info?.parts, "font-size:1.95mm;color:#333;line-height:1.25;max-height:5mm;overflow:hidden")}
</div>
<div style="${lock}position:absolute;left:3.4mm;right:0;bottom:0;height:6.6mm;background:${CARD_BLACK};color:#fff;font-size:2.5mm;font-weight:700;line-height:6.6mm;text-align:center">${esc(DELIVERY_LINE)}</div>
</div>`;
}

/* A page of cards to cut out: 2 across, 5 down. */
export function cardSheetHtml(info, { copies = 10, origin = "" } = {}) {
  const one = businessCardHtml(info, { origin });
  const n = Math.max(1, Math.min(10, copies));
  return `<!doctype html><html><head><meta charset="utf-8"><title>Business card — ${esc(info?.name)}</title>
<style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}.sheet{display:grid;grid-template-columns:repeat(2,90mm);grid-auto-rows:55mm;gap:0;justify-content:center}</style></head>
<body><div class="sheet">${Array.from({ length: n }, () => one).join("")}</div>
<script>window.onload=function(){setTimeout(function(){window.print();},350)};</script></body></html>`;
}

/* The row on a receipt: first QR code, the shop's card in the middle, second QR code.
   On narrow paper it stacks, still with the card in the middle. */
export function qrRowHtml(qrLeft, card, qrRight) {
  return `<style>.qrrow{display:flex;align-items:center;justify-content:space-between;gap:4mm;margin:10px 0;page-break-inside:avoid}@media (max-width:440px){.qrrow{flex-direction:column}}</style><div class="qrrow">${qrLeft}${card}${qrRight}</div>`;
}

/* ---------------------------------------------------------
   SELLING LIST — type or paste parts and prices, one per line, and they become
   lines on the receipt / quotation. The parts do NOT have to exist in the stock
   system: it is only a description, a quantity and a price.

   Understands the ways people actually write them:
     Premio headlight 3500
     Premio headlight - 3,500
     2 x Side mirror 1500          (2 mirrors at 1,500 each)
     Side mirror x2 1500
     Side mirror 2 @ 1500
     Bumper Fit  ksh 8k            (k = thousand)
     1. Grille = 2,200
   A line with no price is kept (price left blank) so it can be filled in.
   Pure, so it can be checked with node.
--------------------------------------------------------- */
const num = (s) => {
  const m = String(s).toLowerCase().replace(/,/g, "").match(/^(\d+(?:\.\d+)?)(k)?$/);
  if (!m) return null;
  return String(Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1) * 100) / 100);
};

export function parseSellingList(text) {
  const out = [];
  for (let raw of String(text || "").split(/\r?\n/)) {
    let s = raw.replace(/\t/g, " | ").trim();
    if (!s) continue;
    s = s.replace(/^\s*(?:\d+[.)]|[-*•–])\s+/, "").trim(); // list markers: "1." "-" "•"
    let qty = "1", price = "";

    /* "3 pcs Mirror ..." */
    let m = s.match(/^(\d+)\s*(?:pcs|pc|pieces|nos|no)\.?\s+(.*)$/i);
    if (m) { qty = m[1]; s = m[2]; }

    /* "2 x Mirror ..." */
    m = s.match(/^(\d+)\s*[x×*]\s+(.*)$/i);
    if (m) { qty = m[1]; s = m[2]; }

    /* "Mirror 2 @ 1500" */
    m = s.match(/^(.*?)\s+(\d+)\s*@\s*(?:ksh|kes|sh)?\.?\s*([\d,.]+k?)\s*(?:\/=|\/-)?$/i);
    if (m && num(m[3]) !== null) { s = m[1]; qty = m[2]; price = num(m[3]); }

    /* "Mirror x2 ..." */
    m = s.match(/^(.*?)\s*[x×]\s*(\d+)\b(.*)$/i);
    if (m && !price && m[1].trim()) { s = `${m[1]} ${m[3]}`.trim(); qty = m[2]; }

    /* the last number on the line is the price */
    if (!price) {
      m = s.match(/^(.*?)[\s|:=@\-–,]*(?:ksh|kes|sh)?\.?\s*([\d][\d,]*(?:\.\d+)?k?)\s*(?:\/=|\/-)?\s*$/i);
      if (m && num(m[2]) !== null && m[1].trim()) { s = m[1]; price = num(m[2]); }
    }

    const desc = s
      .replace(/\|/g, " ")
      .replace(/(?:ksh|kes)\.?\s*$/i, "")
      .replace(/[\s:=@,\-–]+$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!desc) continue;
    out.push({ desc, qty, price });
  }
  return out;
}

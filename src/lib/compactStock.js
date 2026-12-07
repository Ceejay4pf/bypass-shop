/* ---------------------------------------------------------
   COMPACT STOCK TABLE — one row per car, the sides across the page.

   The ordinary printed list is one row per part, so a pair of headlights is two
   rows, a set of four doors is four, and the same row of words (make, model,
   years, colour) is printed again for each. Here those rows are folded into ONE
   row per car, with a column for each side that exists in the section:

     Item               Years       Left    Right   Shelf
     Toyota Premio      2016        ✓ 0293  ✓ 0294  D-01
     Honda Fit          2010-2013   ✓ 0301  —       D-02

   Nothing is thrown away: every part is still listed, its code is in its cell
   (the last digits, which is the part that differs), and a side the shop has
   none of shows a dash so a gap is visible at a glance. Quantity and price are
   still not printed, same rule as the ordinary list.

   Pure, so it can be checked with node.
--------------------------------------------------------- */

const SIDE_ORDER = [
  "Front Left", "Front Right", "Rear Left", "Rear Right",
  "Left", "Right", "Front", "Rear", "Pair", "Center",
];

const norm = (v) => String(v ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/* The last digits of a code, which is the serial and the only part that differs
   between two parts of the same car: DOR-HON-CRV-XX-FL-0293 -> 0293. */
export const serialOf = (code) => {
  const m = /(\d+)\s*$/.exec(String(code || ""));
  return m ? m[1] : String(code || "");
};

const realSide = (s) => {
  const v = String(s || "").trim();
  return !v || /^not applicable$/i.test(v) ? "" : v;
};

export function compactBlock(list = [], { fullCode = false } = {}) {
  const label = (code) => (fullCode ? String(code || "").trim() : serialOf(code));
  const sidesSeen = new Set();
  for (const i of list) {
    const s = realSide(i.side);
    if (s) sidesSeen.add(s);
  }
  const cols = [
    ...SIDE_ORDER.filter((s) => sidesSeen.has(s)),
    ...[...sidesSeen].filter((s) => !SIDE_ORDER.includes(s)).sort(),
  ];

  const map = new Map();
  for (const i of list) {
    const key = [
      norm(i.brand), norm(i.model), norm(i.series),
      Number(i.yearFrom) || "", Number(i.yearTo) || Number(i.yearFrom) || "",
      norm(i.variant), norm(i.condition), norm(i.color),
    ].join("|");
    if (!map.has(key)) map.set(key, { first: i, parts: [] });
    map.get(key).parts.push(i);
  }

  const rows = [];
  for (const { first, parts } of map.values()) {
    const cells = {};
    const none = [];
    for (const p of parts) {
      const s = realSide(p.side);
      if (s) (cells[s] = cells[s] || []).push(label(p.code));
      else none.push(label(p.code));
    }
    const shelves = [...new Set(parts.map((p) => String(p.location || "").trim()).filter((x) => x && x !== "Unassigned"))];
    const name = [first.brand, first.model, first.series].map((x) => String(x || "").trim()).filter(Boolean).join(" ")
      || first.name || "";
    const from = Number(first.yearFrom) || 0;
    const to = Number(first.yearTo) || from;
    rows.push({
      name,
      years: from ? (to && to !== from ? `${from}-${to}` : String(from)) : "",
      detail: [first.variant, first.condition && first.condition !== "Genuine Used" ? first.condition : "", first.color]
        .map((x) => String(x || "").trim()).filter(Boolean).join(" · "),
      cells,
      none,
      shelf: shelves.join(", "),
      parts: parts.length,
    });
  }
  const abc = (x, y) => String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
  rows.sort((a, b) => abc(a.name, b.name) || abc(a.years, b.years) || abc(a.detail, b.detail));
  return { cols, rows };
}

/* How many printed rows a block comes to once folded — for the page estimate. */
export const compactCount = (list) => compactBlock(list).rows.length;

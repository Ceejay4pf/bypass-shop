/* WHAT DOES THE SHOP HOLD FOR THIS CAR?

   Asked for as: "if I search the item specific, first tell me how many doors,
   headlights, bonnets, whatever - but for the exact model of the same year".

   Each part on the shelf is its own row (own code, own count). That is right for
   selling, but it means "Honda CR-V 2015" is a dozen separate result cards and
   nobody can see at a glance that the shop has two front-right doors and no
   rear-left. This turns a list of rows into one card per car, with every section
   under it and every position (Front Left, Front Right...) counted.

   Nothing is saved or changed. It only reads the rows it is handed. */

import { POSITIONED_CATS, splitSide } from "../data.js";

/* The four door positions, in the order a person walks round the car. */
export const DOOR_POSITIONS = ["Front Left", "Front Right", "Rear Left", "Rear Right"];

/* Sections that come as a left one and a right one in the SAME section, so the
   Add Item screen can take both counts in one go (Left 2, Right 1). The two
   wing sections are not here on purpose: "Wing - Left" already says which side. */
export const HAND_POSITIONS = ["Left", "Right"];
export const HAND_GRID_CATS = ["HDL", "TLL", "SMI", "SMN", "BTL", "FGL", "IND"];

/* The positions to ask a count for, or null when the part has no positions
   (a bonnet, a radiator) and is just one count. */
export function gridPositionsFor(cat) {
  if (POSITIONED_CATS.includes(cat)) return DOOR_POSITIONS;
  if (HAND_GRID_CATS.includes(cat)) return HAND_POSITIONS;
  return null;
}

const clean = (s) => String(s || "").trim();
const num = (n) => Math.max(0, Number(n) || 0);

/* "2012" or "2012-2016", or "" when the year was never recorded. */
export function yearBounds(it) {
  const a = Number(it.yearFrom) || 0;
  const b = Number(it.yearTo) || 0;
  if (!a && !b) return null;
  const lo = Math.min(a || b, b || a);
  const hi = Math.max(a || b, b || a);
  return { lo, hi };
}

export function yearLabel(it) {
  const a = Number(it.yearFrom) || 0;
  const b = Number(it.yearTo) || 0;
  if (!a && !b) return "";
  if (!b || !a || a === b) return String(a || b);
  return `${Math.min(a, b)}\u2013${Math.max(a, b)}`;
}

/* One entry per exact car: same brand, same model, same years. Two different
   year ranges are two different cars on purpose - a 2012 door is not a 2015 door,
   which is the whole point of searching "for the exact model of the same year". */
export function carKey(it) {
  return [clean(it.brand).toLowerCase(), clean(it.model).toLowerCase(), yearLabel(it)].join("|");
}

/* Position order inside a section: the four door spots first, then plain Left /
   Right, then everything else (Pair, Center, Not Applicable, blank). */
function sideRank(cat, side) {
  const s = clean(side);
  if (POSITIONED_CATS.includes(cat)) {
    const i = DOOR_POSITIONS.indexOf(s);
    if (i >= 0) return i;
  }
  if (s === "Left") return 10;
  if (s === "Right") return 11;
  if (s === "Front") return 12;
  if (s === "Rear") return 13;
  return 20;
}

/* rows -> [{ key, brand, model, years, total, sections: [{ cat, label, total,
   positions: [{ side, qty, parts }] }] }]

   `parts` is how many separate rows (codes) make up the count, so a card can say
   "Front Right: 2" and a tap can still tell it is one door of two colours. */
export function summarizeByCar(rows, categories = []) {
  const labelOf = (cat) => categories.find((c) => c.key === cat)?.label || cat || "Other";
  const cars = new Map();

  for (const it of rows) {
    const key = carKey(it);
    let car = cars.get(key);
    if (!car) {
      car = {
        key,
        brand: clean(it.brand),
        model: clean(it.model),
        years: yearLabel(it),
        bounds: yearBounds(it),
        total: 0,
        sections: new Map(),
      };
      cars.set(key, car);
    }
    const q = num(it.qty);
    car.total += q;

    let sec = car.sections.get(it.cat);
    if (!sec) {
      sec = { cat: it.cat, label: labelOf(it.cat), total: 0, positions: new Map() };
      car.sections.set(it.cat, sec);
    }
    sec.total += q;

    // A section that has no side at all (a bonnet) is one line reading "-".
    const side = clean(it.side) === "Not Applicable" ? "" : clean(it.side);
    let pos = sec.positions.get(side);
    if (!pos) {
      pos = { side, qty: 0, parts: 0, items: [] };
      sec.positions.set(side, pos);
    }
    pos.qty += q;
    pos.parts += 1;
    pos.items.push(it);
  }

  return [...cars.values()]
    .map((car) => ({
      ...car,
      sections: [...car.sections.values()]
        .map((sec) => ({
          ...sec,
          positions: [...sec.positions.values()].sort(
            (a, b) => sideRank(sec.cat, a.side) - sideRank(sec.cat, b.side)
          ),
        }))
        // Doors first - they are the section people ask about most - then the rest A-Z.
        .sort((a, b) => (a.cat === "DOR" ? -1 : b.cat === "DOR" ? 1 : a.label.localeCompare(b.label))),
    }))
    // Cars with the most on the shelf first.
    .sort((a, b) => b.total - a.total);
}

/* For a positioned section (doors), the four spots always show - including the
   ones the shop has none of, as 0. "No rear-left" is an answer the counter needs,
   and a missing line reads like nobody checked. Other sections show only what
   exists. */
export function positionsToShow(sec) {
  const spots = gridPositionsFor(sec.cat);
  if (!spots) return sec.positions;
  /* Left/Right sections only fill in the empty side when the shop has filed at
     least one part by hand: older rows saved as "Pair" or "Not Applicable"
     would otherwise show a misleading "Left 0, Right 0" beside them. */
  if (spots === HAND_POSITIONS && !sec.positions.some((p) => HAND_POSITIONS.includes(p.side))) return sec.positions;
  const have = new Map(sec.positions.map((p) => [p.side, p]));
  const filled = spots.map((side) => have.get(side) || { side, qty: 0, parts: 0, items: [] });
  const rest = sec.positions.filter((p) => !spots.includes(p.side));
  return [...filled, ...rest];
}

/* THE SAME CAR UNDER ANOTHER YEAR RANGE.

   A door listed as 2012-2016 fits a 2015 car, but it is a different card from the
   one for "2015" because the years differ. Searching 2015 must not hide it, so this
   finds the other year ranges of the same make and model that cover the car
   ("fits") or only overlap it ("may fit"). `allRows` is the whole shelf, not the
   search results: the 2012-2016 row does not contain the word 2015, so a text
   search never returns it. */
export function fitsFor(car, allRows, categories = []) {
  if (!car.bounds) return { covers: [], overlaps: [] };
  const b = car.bounds;
  const same = allRows.filter(
    (it) =>
      clean(it.brand).toLowerCase() === car.brand.toLowerCase() &&
      clean(it.model).toLowerCase() === car.model.toLowerCase() &&
      num(it.qty) > 0
  );
  const others = summarizeByCar(same, categories).filter((c) => c.key !== car.key && c.bounds);
  return {
    covers: others.filter((c) => c.bounds.lo <= b.lo && c.bounds.hi >= b.hi),
    overlaps: others.filter(
      (c) => c.bounds.lo <= b.hi && c.bounds.hi >= b.lo && !(c.bounds.lo <= b.lo && c.bounds.hi >= b.hi)
    ),
  };
}

/* What to send a customer: only what is actually in stock, one line per section.
   Plain text so it pastes into WhatsApp or an SMS as it is. */
export function shareText(car, fits = { covers: [], overlaps: [] }, shopName = "") {
  const line = (sec) => {
    const have = positionsToShow(sec).filter((p) => p.qty > 0);
    if (!have.length) return null;
    return `${sec.label}: ` + have.map((p) => (p.side ? `${p.side} ${p.qty}` : String(p.qty))).join(", ");
  };
  const name = [car.brand, car.model].filter(Boolean).join(" ") + (car.years ? ` ${car.years}` : "");
  const out = [`${name} - in stock${shopName ? ` at ${shopName}` : ""}:`];
  for (const sec of car.sections) { const l = line(sec); if (l) out.push(l); }
  for (const c of fits.covers) {
    const lines = c.sections.map(line).filter(Boolean);
    if (lines.length) out.push("", `Also fits (${c.years}):`, ...lines);
  }
  return out.join("\n");
}

export { splitSide };

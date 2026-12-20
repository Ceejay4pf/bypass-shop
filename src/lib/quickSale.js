/* ---------------------------------------------------------
   QUICK SALE — turning counter wording into stock candidates.

   "sell Toyota Fielder front left headlight" is how a person says it. The shelf
   says it differently: the section is Headlights, the side is just "Left" (a
   headlight is already at the front), and the make and model sit in their own
   fields. So every word has to be looked for across ALL of those fields, and the
   words that describe WHICH END OF THE CAR must not veto a part whose side never
   mentions an end.

   Pure, so it is checked with node (tests/quick-sale.test.js). It only proposes
   parts — nothing here records a sale.
--------------------------------------------------------- */
import { POSITIONED_CATS } from "../data.js";

const FILLER = new Set([
  "sell", "sale", "sold", "record", "make", "please", "pls", "customer", "wants", "want", "needs", "need",
  "order", "ordered", "add", "find", "get", "me", "i", "we", "have", "for", "a", "an", "the", "part", "parts",
  "item", "items", "one", "of",
]);
const END_WORDS = new Set(["front", "rear", "back"]);
/* Sections where the side genuinely carries the end of the car (a front door is
   not a rear door), or where the section IS an end (Front Bumpers). For these the
   word must really be on the part. Everywhere else it is only a description. */
const END_MATTERS = new Set([...POSITIONED_CATS, "FBM", "RBM"]);

export function sellWords(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9.\-\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w));
}

const hayOf = (item, categoryLabel = "") =>
  [item.code, item.name, item.brand, item.model, item.series, item.side, item.variant, item.color,
    item.condition, item.yearFrom, item.yearTo, categoryLabel]
    .filter((v) => v != null && v !== "")
    .join(" ")
    .toLowerCase();

export function partFits(item, categoryLabel, words) {
  if (!words.length) return false;
  const hay = hayOf(item, categoryLabel);
  return words.every((w) => hay.includes(w) || (END_WORDS.has(w) && !END_MATTERS.has(item.cat)));
}

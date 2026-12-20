/* ---------------------------------------------------------
   CUSTOMER REQUESTS — the tap-instead-of-type choices.

   Typing "bumper" offers Front / Rear / Both; "headlight" offers Left / Right /
   Both; "filter" offers Air / Oil / Fuel / Cabin; and any of them can be Other,
   with a label typed in. Several can be ticked at once, and each tick becomes its
   OWN request line — "a front and a rear bumper" is two things asked for, and
   the Most-asked board has to count them as two.

   The words saved are the words the shelf uses (a headlight's side is Left or
   Right, a door's is Front Left…), so the same line can be checked against stock
   before it is recorded. Pure, checked with node (tests/request-picks.test.js).
--------------------------------------------------------- */

const LR = ["Left", "Right"];
export const REQUEST_PICKS = [
  { key: "filter", title: "Filter type", test: /\bfilters?\b/i, strip: /\b(?:air|oil|fuel|cabin)?\s*filters?\b/gi,
    options: ["Air filter", "Oil filter", "Fuel filter", "Cabin filter"], both: null },
  { key: "bumper", title: "Bumper", test: /\bbumpers?\b/i, options: ["Front", "Rear"], both: ["Front", "Rear"] },
  { key: "headlight", title: "Headlight side", test: /\b(?:headlights?|head ?lamps?)\b/i, options: LR, both: LR },
  { key: "taillight", title: "Tail-light side", test: /\b(?:tail ?lights?|tail ?lamps?|rear lights?)\b/i, options: LR, both: LR },
  { key: "mirror", title: "Mirror side", test: /\b(?:side )?mirrors?\b/i, options: LR, both: LR },
  { key: "door", title: "Door position", test: /\bdoors?\b/i,
    options: ["Front Left", "Front Right", "Rear Left", "Rear Right"],
    both: ["Front Left", "Front Right", "Rear Left", "Rear Right"], bothLabel: "All four" },
];

/* The first choice-set whose word appears in what was typed. */
export function pickFor(text) {
  return REQUEST_PICKS.find((p) => p.test.test(String(text || ""))) || null;
}

/* Tapping "Both" ticks everything, tapping it again clears it. */
export function toggleChoice(pick, chosen, label) {
  if (label === "__both__") {
    const all = pick.both || [];
    return all.length && all.every((l) => chosen.includes(l)) ? [] : [...all, ...chosen.filter((c) => !all.includes(c))];
  }
  return chosen.includes(label) ? chosen.filter((c) => c !== label) : [...chosen, label];
}

/* The request lines to record. Nothing chosen = the text exactly as typed, so the
   old way of using this screen is unchanged. */
export function buildRequestLines(text, pick, chosen = [], otherOn = false, otherText = "") {
  const typed = String(text || "").trim();
  if (!typed) return [];
  if (!pick || (!chosen.length && !(otherOn && otherText.trim()))) return [typed];
  const base = pick.strip ? typed.replace(pick.strip, " ").replace(/\s+/g, " ").trim() : typed;
  const labels = [...chosen];
  if (otherOn && otherText.trim()) labels.push(otherText.trim());
  const seen = new Set();
  return labels
    .map((l) => [base, l].filter(Boolean).join(" — "))
    .filter((l) => (seen.has(l.toLowerCase()) ? false : (seen.add(l.toLowerCase()), true)));
}

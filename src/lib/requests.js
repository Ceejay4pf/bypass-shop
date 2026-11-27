/* ---------------------------------------------------------
   CUSTOMER REQUESTS — what people ask for at the counter.

   Every time somebody walks in and asks for something, one line is recorded:
   what they asked for, whether the shop had it, and who asked. This file is the
   thinking behind the screen, kept pure so it can be checked with node:

     keyOf("Toyota Premio headlights")  ==  keyOf("premio headlight toyota")
       so the same ask typed two different ways is counted as ONE thing.
     rankRequests(rows)   -> the most-asked things, with how many times each was
                             asked and how many times the shop DIDN'T have it.
     matchStock(text, items) -> the parts in stock that fit what was typed, so the
                             counter can say "we have 2" before the line is saved.

   Nothing here touches stock counts. It is a notebook, not a ledger.
--------------------------------------------------------- */

const STOP = new Set(["for", "the", "a", "an", "and", "of", "to", "please", "pls", "my", "your"]);

/* Lower-case words, no punctuation, no filler, and a light plural trim so
   "headlights" and "headlight" are the same word. */
export const tokensOf = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));

/* Order doesn't matter: "premio headlight toyota" is "toyota premio headlights". */
export const keyOf = (text) => [...new Set(tokensOf(text))].sort().join(" ");

export const OUTCOMES = [
  { key: "sold", label: "Sold", hint: "We had it and they bought" },
  { key: "had", label: "Had it, no sale", hint: "We had it, they left without" },
  { key: "none", label: "Didn't have it", hint: "Not in stock" },
];

const DAY = 86400000;

/* The most-asked things, biggest first.
   `sinceDays` = 0 means all time. `onlyMissed` keeps just the things the shop
   failed to supply at least once — the list worth stocking up for. */
export function rankRequests(rows = [], { sinceDays = 0, onlyMissed = false, now = Date.now() } = {}) {
  const from = sinceDays > 0 ? now - sinceDays * DAY : 0;
  const groups = new Map();
  for (const r of rows) {
    const ts = new Date(r.ts).getTime() || 0;
    if (ts < from) continue;
    const key = r.key || keyOf(r.text);
    if (!key) continue;
    let g = groups.get(key);
    if (!g) {
      g = { key, count: 0, missed: 0, sold: 0, lastTs: 0, labels: new Map(), cars: new Map(), ids: [] };
      groups.set(key, g);
    }
    g.count += 1;
    if (r.outcome === "none") g.missed += 1;
    if (r.outcome === "sold") g.sold += 1;
    if (ts > g.lastTs) g.lastTs = ts;
    const label = String(r.text || "").trim();
    if (label) g.labels.set(label, (g.labels.get(label) || 0) + 1);
    const car = String(r.car || "").trim();
    if (car) g.cars.set(car, (g.cars.get(car) || 0) + 1);
    g.ids.push(r.id);
  }
  const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const out = [...groups.values()].map((g) => ({
    key: g.key,
    label: top(g.labels),
    car: top(g.cars),
    count: g.count,
    missed: g.missed,
    sold: g.sold,
    lastTs: g.lastTs,
    ids: g.ids,
  }));
  return out
    .filter((g) => !onlyMissed || g.missed > 0)
    .sort((a, b) => (onlyMissed ? b.missed - a.missed : b.count - a.count) || b.lastTs - a.lastTs);
}

/* Parts in stock that fit what was typed: every word typed has to appear
   somewhere on the part. Most units on the shelf first. */
export function matchStock(text, items = [], limit = 3) {
  const want = [...new Set(tokensOf(text))];
  if (!want.length) return [];
  const hits = [];
  for (const it of items) {
    const hay = new Set(
      tokensOf(
        [it.name, it.brand, it.model, it.series, it.side, it.variant, it.color, it.code, it.yearFrom, it.yearTo]
          .filter((v) => v != null && v !== "")
          .join(" ")
      )
    );
    if (want.every((w) => hay.has(w))) hits.push(it);
  }
  return hits.sort((a, b) => Number(b.qty || 0) - Number(a.qty || 0)).slice(0, limit);
}

/* A short line the counter can read at a glance. */
export function stockLine(matches = []) {
  if (!matches.length) return "";
  const units = matches.reduce((s, m) => s + Math.max(0, Number(m.qty || 0)), 0);
  if (units <= 0) return "In the system but out of stock right now";
  return `${units} in stock now`;
}

/* Pure helpers for the digital staff profile: what a person did, when, and the
   Gantt-style rows that show their working day. No React, no database, so it can be
   tested with `node`. All clock times are Nairobi time, the shop's own day. */

const TZ = "Africa/Nairobi";

export const dayKey = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });

/* Hour of day as a decimal: 14:30 -> 14.5 */
export function hourOf(d) {
  const [h, m] = new Date(d)
    .toLocaleTimeString("en-GB", { timeZone: TZ, hour12: false, hour: "2-digit", minute: "2-digit" })
    .split(":");
  return Number(h) + Number(m) / 60;
}

export const KINDS = {
  sale: { label: "Sales", color: "#2563EB" },
  stock: { label: "Stock added", color: "#16A34A" },
  new_item: { label: "New items", color: "#9333EA" },
  edit: { label: "Edits", color: "#F59E0B" },
  delete: { label: "Deletions", color: "#DC3B2E" },
  other: { label: "Other", color: "#64748B" },
};

export function kindOf(type) {
  const t = String(type || "").toLowerCase();
  if (t === "sale") return "sale";
  if (t === "stock" || t === "restock" || t === "return") return "stock";
  if (t === "new_item" || t === "add") return "new_item";
  if (t === "adjust" || t === "edit" || t === "price") return "edit";
  if (t === "delete" || t === "deleted") return "delete";
  return "other";
}

/* Sales come from the sales register, everything else from the activity feed. The feed
   also holds a row for every sale, so those are dropped here to avoid counting twice. */
export function toEvents({ sales = [], activity = [] } = {}) {
  const out = [];
  for (const s of sales) {
    if (s.returned_at) continue;
    out.push({ ts: s.ts, kind: "sale", text: `Sold ${s.qty ?? 1} × ${s.name || s.code || "item"}`, amount: Number(s.total) || 0 });
  }
  for (const a of activity) {
    const kind = kindOf(a.type);
    if (kind === "sale") continue;
    const what = a.name || a.code || "item";
    const text = kind === "stock" ? `Added ${a.qty ?? ""} stock: ${what}`
      : kind === "new_item" ? `Added new item: ${what}`
      : kind === "edit" ? `Changed ${what}`
      : kind === "delete" ? `Deleted ${what}`
      : `${a.type || "Activity"}: ${what}`;
    out.push({ ts: a.ts, kind, text: text.replace(/\s+/g, " ").trim(), amount: 0 });
  }
  return out.filter((e) => e.ts).sort((a, b) => new Date(b.ts) - new Date(a.ts));
}

export function tally(events = []) {
  const t = { sale: 0, stock: 0, new_item: 0, edit: 0, delete: 0, other: 0, revenue: 0, total: events.length };
  for (const e of events) { t[e.kind] += 1; t.revenue += e.amount || 0; }
  return t;
}

/* One row per day for the last `days` days, newest first. A row's bar runs from the
   person's first action of the day to their last; the dots are the actions themselves. */
export function buildGantt(events = [], { days = 14, now = new Date() } = {}) {
  const byDay = new Map();
  for (const e of events) {
    const k = dayKey(e.ts);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(e);
  }
  const rows = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getTime() - i * 864e5);
    const key = dayKey(d);
    const list = byDay.get(key) || [];
    const hours = list.map((e) => hourOf(e.ts)).sort((a, b) => a - b);
    rows.push({
      day: key,
      label: d.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }),
      count: list.length,
      start: hours.length ? hours[0] : null,
      end: hours.length ? hours[hours.length - 1] : null,
      dots: list.map((e) => ({ h: hourOf(e.ts), kind: e.kind })),
    });
  }
  return rows;
}

/* The hour range the chart's axis should cover: working hours, widened if somebody
   really did work outside them. */
export function axisRange(rows, lo = 7, hi = 20) {
  let a = lo, b = hi;
  for (const r of rows) {
    if (r.start != null) { a = Math.min(a, Math.floor(r.start)); b = Math.max(b, Math.ceil(r.end) + 0); }
  }
  return [a, Math.max(b, a + 1)];
}

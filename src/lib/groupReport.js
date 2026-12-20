/* Pure helpers for the Jaspare Auto "Compare Stores" screen: the date ranges it
   offers and the arithmetic on what public.group_overview returns. No React, no
   database, so it can be tested by reading it. */

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/* [from, to) in the device's own calendar — the shop's day, not London's. */
export function periodRange(kind, now = new Date()) {
  const today = startOfDay(now);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  if (kind === "today") return { from: today, to: tomorrow };
  if (kind === "week") {
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    return { from: monday, to: tomorrow };
  }
  if (kind === "month") return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: tomorrow };
  if (kind === "lastmonth") {
    return { from: new Date(today.getFullYear(), today.getMonth() - 1, 1), to: new Date(today.getFullYear(), today.getMonth(), 1) };
  }
  if (kind === "year") return { from: new Date(today.getFullYear(), 0, 1), to: tomorrow };
  return { from: today, to: tomorrow };
}

export const PERIODS = [
  ["today", "Today"], ["week", "This week"], ["month", "This month"], ["lastmonth", "Last month"], ["year", "This year"],
];

/* Locations with their share of the group's revenue and a rank (1 = best). Ties
   share a rank. A group with no sales has no share to give, so shares are 0 rather
   than NaN. */
export function rankLocations(locations) {
  const list = (locations || []).map((l) => ({ ...l, revenue: Number(l.revenue) || 0 }));
  const total = list.reduce((n, l) => n + l.revenue, 0);
  const sorted = [...list].sort((a, b) => b.revenue - a.revenue);
  return list.map((l) => ({
    ...l,
    share: total > 0 ? l.revenue / total : 0,
    rank: sorted.findIndex((x) => x.revenue === l.revenue) + 1,
  }));
}

/* People ranked on revenue across the whole group, optionally narrowed to one
   location. The same name at two locations stays two rows: it is two jobs. */
export function rankPeople(people, slug = "") {
  return (people || [])
    .filter((p) => !slug || p.slug === slug)
    .map((p) => ({ ...p, revenue: Number(p.revenue) || 0 }))
    .sort((a, b) => b.revenue - a.revenue)
    .map((p, i) => ({ ...p, rank: i + 1 }));
}

export const groupTotals = (locations) =>
  (locations || []).reduce(
    (t, l) => ({
      revenue: t.revenue + (Number(l.revenue) || 0),
      sales: t.sales + (Number(l.sales) || 0),
      parts: t.parts + (Number(l.parts) || 0),
      stockValue: t.stockValue + (Number(l.stockValue) || 0),
    }),
    { revenue: 0, sales: 0, parts: 0, stockValue: 0 }
  );

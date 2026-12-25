/* Sales as forex-style candles. One candle per day, week (Mon-Sun) or month, from daily takings.
   Week/month: open = first selling day, close = last, high = best day, low = weakest.
   Day: open = the selling day before, close = this day. Days with no sales are not counted. */
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dailyTotals(sales) {
  const m = new Map();
  for (const s of sales) {
    const k = dayKey(new Date(Number(s.ts)));
    m.set(k, (m.get(k) || 0) + (Number(s.total) || 0));
  }
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ day, value }));
}

export function candles(sales, grain = "week") {
  const days = dailyTotals(sales);
  if (grain === "day") {
    return days.map((d, i) => {
      const open = i ? days[i - 1].value : d.value;
      return { key: d.day, open, close: d.value, high: Math.max(open, d.value), low: Math.min(open, d.value), total: d.value };
    });
  }
  const groups = new Map();
  for (const d of days) {
    let k = d.day.slice(0, 7);
    if (grain === "week") {
      const x = new Date(`${d.day}T12:00:00`);
      x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
      k = dayKey(x);
    }
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d.value);
  }
  return [...groups].map(([key, v]) => ({
    key, open: v[0], close: v[v.length - 1], high: Math.max(...v), low: Math.min(...v),
    total: v.reduce((a, b) => a + b, 0),
  }));
}

/* Running total by day of the month, for laying one month over another. */
export function monthRun(sales, year, month, lastDay = new Date(year, month + 1, 0).getDate()) {
  const out = Array(lastDay).fill(0);
  for (const s of sales) {
    const d = new Date(Number(s.ts));
    if (d.getFullYear() === year && d.getMonth() === month && d.getDate() <= lastDay) out[d.getDate() - 1] += Number(s.total) || 0;
  }
  return out.map(((sum) => (v) => (sum += v))(0));
}

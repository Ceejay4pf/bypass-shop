/* Pure helpers for the staff profile pages: the attendance calendar, the week's bars,
   the attendance ring and the little things every avatar needs. No React and no
   database, so `node --test` can run them. Days are Nairobi days ("2026-12-20"),
   the same keys src/lib/staffActivity.js uses. The shop is closed on Sunday, so a
   Sunday is never counted as a day somebody should have been in. */
import { dayKey } from "./staffActivity.js";

const DAY = 864e5;
const keyToUtc = (k) => new Date(`${k}T12:00:00Z`); // noon, so no DST or offset can move the date
const utcToKey = (d) => d.toISOString().slice(0, 10);
export const isSunday = (k) => keyToUtc(k).getUTCDay() === 0;

export function initialsOf(name) {
  const w = String(name || "").split(/\s+/).filter(Boolean).slice(0, 2);
  return w.map((x) => x[0].toUpperCase()).join("") || "?";
}

/* The same name always gets the same colour, on every screen and every device. */
export function hueOf(name) {
  let h = 0;
  for (const c of String(name || "")) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/* A month as rows of seven, Monday first. `present` is a Set of day keys. */
export function monthGrid(year, month, present = new Set(), today = dayKey(new Date())) {
  const first = new Date(Date.UTC(year, month, 1, 12));
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const total = new Date(Date.UTC(year, month + 1, 0, 12)).getUTCDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= total; d++) {
    const key = utcToKey(new Date(Date.UTC(year, month, d, 12)));
    cells.push({ key, day: d, present: present.has(key), today: key === today, sunday: isSunday(key), future: key > today });
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/* Days the shop was open from `fromKey` to `toKey`, both included. */
export function workingDays(fromKey, toKey) {
  let n = 0;
  for (let t = keyToUtc(fromKey).getTime(); t <= keyToUtc(toKey).getTime(); t += DAY) {
    if (!isSunday(utcToKey(new Date(t)))) n += 1;
  }
  return n;
}

/* Share of the shop's open days in the range that the person signed in. A sign-in
   on a Sunday is not counted against anyone and is not counted for them either. */
export function attendanceRate(presentKeys, fromKey, toKey) {
  const open = workingDays(fromKey, toKey);
  if (!open) return 0;
  const days = new Set(presentKeys.filter((k) => k >= fromKey && k <= toKey && !isSunday(k)));
  return Math.min(100, Math.round((days.size / open) * 100));
}

export function rateLabel(pct) {
  return pct >= 90 ? "Excellent" : pct >= 70 ? "Good" : pct >= 50 ? "Fair" : "Low";
}

/* The last 7 days, oldest first, with what was sold each day. Returned sales are
   skipped, matching the profile's own sales count. */
export function weekBars(sales = [], now = new Date()) {
  const bars = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    bars.push({ key: dayKey(d), label: d.toLocaleDateString("en-GB", { timeZone: "Africa/Nairobi", weekday: "narrow" }), count: 0, revenue: 0 });
  }
  const at = new Map(bars.map((b) => [b.key, b]));
  for (const s of sales) {
    if (s.returned_at) continue;
    const b = at.get(dayKey(s.ts));
    if (b) { b.count += 1; b.revenue += Number(s.total) || 0; }
  }
  return bars;
}

/* First and last recorded action on a day, as ISO strings, or null when there were none. */
export function dayWindow(events = [], key) {
  const ts = events.filter((e) => dayKey(e.ts) === key).map((e) => new Date(e.ts).getTime()).sort((a, b) => a - b);
  return ts.length ? { first: new Date(ts[0]).toISOString(), last: new Date(ts[ts.length - 1]).toISOString(), count: ts.length } : null;
}

export function clockTime(ts) {
  return new Date(ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" });
}

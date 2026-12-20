import test from "node:test";
import assert from "node:assert/strict";
import { kindOf, toEvents, tally, buildGantt, axisRange, dayKey } from "../src/lib/staffActivity.js";

test("activity types map to the kinds shown on the profile", () => {
  assert.equal(kindOf("sale"), "sale");
  assert.equal(kindOf("stock"), "stock");
  assert.equal(kindOf("new_item"), "new_item");
  assert.equal(kindOf("adjust"), "edit");
  assert.equal(kindOf("delete"), "delete");
  assert.equal(kindOf("zzz"), "other");
});

test("a sale is counted once: register rows count, the feed's copy of it does not, returned sales are dropped", () => {
  const ev = toEvents({
    sales: [{ ts: "2026-12-18T07:00:00Z", name: "Grille", qty: 1, total: 5000 }, { ts: "2026-12-18T08:00:00Z", name: "Lamp", qty: 1, total: 900, returned_at: "2026-12-18T09:00:00Z" }],
    activity: [{ ts: "2026-12-18T07:00:01Z", type: "sale", name: "Grille" }, { ts: "2026-12-18T06:00:00Z", type: "stock", name: "Door", qty: 4 }],
  });
  const t = tally(ev);
  assert.equal(t.sale, 1);
  assert.equal(t.stock, 1);
  assert.equal(t.revenue, 5000);
  assert.equal(ev[0].kind, "sale"); // newest first
});

test("the Gantt has one row per day with the bar from first to last action, in Nairobi time", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const ev = toEvents({ sales: [
    { ts: "2026-12-18T06:00:00Z", name: "A", qty: 1, total: 1 }, // 09:00 Nairobi
    { ts: "2026-12-18T11:30:00Z", name: "B", qty: 1, total: 1 }, // 14:30 Nairobi
  ] });
  const rows = buildGantt(ev, { days: 3, now });
  assert.equal(rows.length, 3);
  assert.equal(rows[0].day, dayKey(now));
  assert.equal(rows[0].count, 2);
  assert.equal(rows[0].start, 9);
  assert.equal(rows[0].end, 14.5);
  assert.equal(rows[1].count, 0);
  assert.equal(rows[1].start, null);
});

test("the axis stays on working hours and widens for late work", () => {
  assert.deepEqual(axisRange([{ start: null, end: null }]), [7, 20]);
  assert.deepEqual(axisRange([{ start: 5.5, end: 22.2 }]), [5, 23]);
});

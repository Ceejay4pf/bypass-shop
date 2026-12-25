import test from "node:test";
import assert from "node:assert/strict";
import { candles, monthRun } from "../src/lib/candles.js";
const s = (d, total) => ({ ts: new Date(`${d}T10:00:00`).getTime(), total });
const sales = [s("2026-12-07", 100), s("2026-12-08", 300), s("2026-12-09", 200), s("2026-12-14", 50)];

test("week candle has open, high, low, close", () => {
  const [w, next] = candles(sales, "week");
  assert.deepEqual([w.open, w.high, w.low, w.close, w.total], [100, 300, 100, 200, 600]);
  assert.equal(next.total, 50);
});
test("month run adds up", () => {
  assert.equal(monthRun(sales, 2026, 11).at(-1), 650);
});

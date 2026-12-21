import test from "node:test";
import assert from "node:assert/strict";
import { weekPay, mondayOf } from "../src/lib/payroll.js";

const w = { weekly: 6000, transport: 300 };
test("full week", () => assert.equal(weekPay(w, [1, 1, 1, 1, 1, 1]).total, 7500));
test("one weekday missed", () => assert.equal(weekPay(w, [0, 1, 1, 1, 1, 1]).total, 6200));
test("weekly transport", () => assert.equal(weekPay({ ...w, transport: 1000, transport_weekly: true }, [1, 0, 0, 0, 0, 0]).total, 2000));
test("week starts Monday", () => assert.equal(mondayOf("2026-12-27"), "2026-12-21"));

test("2025 and 2026 estimate", async () => {
  const { estimate } = await import("../src/lib/payroll.js");
  const staff = [{ weekly: 121500, transport: 2700 }];
  const rows = estimate(staff, "2025-01-01", "2026-12-31", { car: 2000, pickup: 1000, boda: 750 }, "year");
  assert.equal(rows.reduce((s, r) => s + r.total, 0), 16433400);
});

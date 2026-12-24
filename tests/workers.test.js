import test from "node:test";
import assert from "node:assert/strict";
import { initials, splitSkills, groupByShop, canSeePay } from "../src/lib/workers.js";

test("initials, skills and a missing name", () => {
  assert.equal(initials("Kennedy Kioko"), "KK");
  assert.equal(initials("Chef"), "C");
  assert.equal(initials(""), "?");
  assert.deepEqual(splitSkills("Welding, Brakes;  Customer care\nStock"), ["Welding", "Brakes", "Customer care", "Stock"]);
});

test("workers are grouped by shop in the usual order, then by name", () => {
  const g = groupByShop([
    { id: 1, name: "Paul", shop: "Sure Fit" }, { id: 2, name: "Dawa", shop: "Jaspare Main" },
    { id: 3, name: "Chef", shop: "Jaspare Main" }, { id: 4, name: "Mugo", shop: "Motomate" }, { id: 5, name: "X", shop: "Other Co" },
  ]);
  assert.deepEqual(g.map((x) => x.shop), ["Jaspare Main", "Motomate", "Sure Fit", "Other Co"]);
  assert.deepEqual(g[0].workers.map((w) => w.name), ["Chef", "Dawa"]);
  assert.deepEqual(groupByShop(null), []);
});

test("only the pay admin's list carries salaries", () => {
  assert.equal(canSeePay([{ id: 1, weekly: 5000 }]), true);
  assert.equal(canSeePay([{ id: 1, weekly: null }]), false);
  assert.equal(canSeePay([]), false);
});

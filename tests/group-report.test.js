import test from "node:test";
import assert from "node:assert/strict";
import { periodRange, rankLocations, rankPeople, groupTotals } from "../src/lib/groupReport.js";

test("this week starts on Monday and ends tomorrow", () => {
  const { from, to } = periodRange("week", new Date(2026, 11, 20, 15, 0)); // Sunday 20 Dec 2026
  assert.equal(from.getDay(), 1);
  assert.equal(from.getDate(), 14);
  assert.equal(to.getDate(), 21);
});

test("last month is a whole calendar month", () => {
  const { from, to } = periodRange("lastmonth", new Date(2026, 11, 20));
  assert.deepEqual([from.getMonth(), from.getDate(), to.getMonth(), to.getDate()], [10, 1, 11, 1]);
});

test("locations get a share and a rank, and no sales gives zero shares not NaN", () => {
  const r = rankLocations([{ slug: "a", revenue: 300 }, { slug: "b", revenue: 100 }, { slug: "c", revenue: 100 }]);
  assert.equal(r[0].rank, 1);
  assert.equal(r[0].share, 0.6);
  assert.equal(r[1].rank, 2);
  assert.equal(r[2].rank, 2);
  assert.equal(rankLocations([{ slug: "a", revenue: 0 }])[0].share, 0);
});

test("people are ranked on revenue and can be narrowed to one store", () => {
  const people = [
    { slug: "a", who: "Amina", revenue: 500 }, { slug: "b", who: "Amina", revenue: 900 }, { slug: "a", who: "Joe", revenue: 700 },
  ];
  assert.deepEqual(rankPeople(people).map((p) => [p.who, p.slug, p.rank]), [["Amina", "b", 1], ["Joe", "a", 2], ["Amina", "a", 3]]);
  assert.deepEqual(rankPeople(people, "a").map((p) => p.who), ["Joe", "Amina"]);
});

test("group totals add every location", () => {
  assert.deepEqual(groupTotals([{ revenue: 1, sales: 2, parts: 3, stockValue: 4 }, { revenue: 10, sales: 20, parts: 30, stockValue: 40 }]),
    { revenue: 11, sales: 22, parts: 33, stockValue: 44 });
});

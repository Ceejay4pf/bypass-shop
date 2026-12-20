import test from 'node:test';
import assert from 'node:assert/strict';
import { weeklyBuckets, topVehicles } from '../src/lib/reports.js';

test('weeklyBuckets groups sales into Monday-Sunday weeks and preserves month totals', () => {
  const range = {
    from: new Date(2026, 11, 1).getTime(),
    to: new Date(2027, 0, 1).getTime(),
  };
  const sales = [
    { ts: new Date(2026, 11, 1, 10).getTime(), qty: 2, total: 1000 },
    { ts: new Date(2026, 11, 7, 10).getTime(), qty: 1, total: 600 },
    { ts: new Date(2026, 11, 31, 10).getTime(), qty: 3, total: 900 },
  ];
  const weeks = weeklyBuckets(sales, range);
  assert.equal(weeks.length, 5);
  assert.deepEqual(weeks.map((w) => w.units), [2, 1, 0, 0, 3]);
  assert.equal(weeks.reduce((sum, w) => sum + w.revenue, 0), 2500);
  assert.equal(weeks[0].label, 'Week 1');
  assert.match(weeks[4].dateLabel, /31 Dec 2026/);
});

test('topVehicles aggregates units and revenue by structured make and model', () => {
  const sales = [
    { code: 'A', qty: 2, total: 4000 },
    { code: 'B', qty: 1, total: 1500 },
    { code: 'C', qty: 3, total: 3000 },
  ];
  const items = [
    { code: 'A', brand: 'Toyota', model: 'Fielder' },
    { code: 'B', brand: 'Toyota', model: 'Fielder' },
    { code: 'C', brand: 'Nissan', model: 'X-Trail' },
  ];
  assert.deepEqual(topVehicles(sales, items), [
    { label: 'Toyota Fielder', units: 3, revenue: 5500, sales: 2 },
    { label: 'Nissan X-Trail', units: 3, revenue: 3000, sales: 1 },
  ]);
});

test('topVehicles can recover a make/model from the saved sale description', () => {
  const result = topVehicles([{ code: 'OLD', name: 'Toyota Fielder Headlight', qty: 1, total: 800 }], []);
  assert.equal(result[0].label, 'Toyota Fielder');
});

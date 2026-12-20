import test from 'node:test';
import assert from 'node:assert/strict';
import { readInstruction } from '../src/lib/ask.js';

const categories = [{ key: 'HL', label: 'Headlights' }];
const items = [
  { code: 'HL-TOY-FIE-L', name: 'Headlight', brand: 'Toyota', model: 'Fielder', side: 'Front Left', qty: 2, price: 4500, cat: 'HL' },
  { code: 'HL-TOY-FIE-R', name: 'Headlight', brand: 'Toyota', model: 'Fielder', side: 'Front Right', qty: 1, price: 4500, cat: 'HL' },
];

test('explicit AI sell request identifies one exact part and opens the existing sale form', () => {
  const result = readInstruction('sell Toyota Fielder front left headlight', { items, categories });
  assert.equal(result.kind, 'answer');
  assert.equal(result.go.tab, 'sell');
  assert.equal(result.go.options.code, 'HL-TOY-FIE-L');
  assert.match(result.lines.join(' '), /Nothing is recorded until you confirm/);
});

test('ambiguous AI sell request asks staff to review matching stock instead of guessing', () => {
  const result = readInstruction('sell Toyota Fielder headlight', { items, categories });
  assert.equal(result.kind, 'answer');
  assert.equal(result.go.tab, 'search');
  assert.equal(result.rows.length, 2);
});

/* The shapes the shop really has: section HDL, a headlight's side is only Left or
   Right (it is already at the front), a door's side carries the end of the car.
   The tests above use an invented section and side, which is why they passed while
   "sell Toyota Fielder front left headlight" failed on the real shelf. */
const realCats = [{ key: 'HDL', label: 'Headlights' }, { key: 'DOR', label: 'Doors' }, { key: 'FBM', label: 'Front Bumpers' }, { key: 'RBM', label: 'Rear Bumpers' }];
const realItems = [
  { code: 'HDL-TOY-FIE-1', cat: 'HDL', name: 'Headlights - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Left', qty: 2, price: 8000 },
  { code: 'HDL-TOY-FIE-2', cat: 'HDL', name: 'Headlights - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Right', qty: 1, price: 8000 },
  { code: 'DOR-TOY-FIE-1', cat: 'DOR', name: 'Doors - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Front Left', qty: 1, price: 9000 },
  { code: 'DOR-TOY-FIE-2', cat: 'DOR', name: 'Doors - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Rear Left', qty: 1, price: 9000 },
  { code: 'FBM-TOY-FIE-1', cat: 'FBM', name: 'Front Bumper - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Front', qty: 1, price: 11000 },
  { code: 'RBM-TOY-FIE-1', cat: 'RBM', name: 'Rear Bumper - Toyota Fielder', brand: 'Toyota', model: 'Fielder', side: 'Rear', qty: 1, price: 9000 },
];
const pick = (q) => readInstruction(q, { items: realItems, categories: realCats });

test('"front left headlight" finds the Left headlight on real stock', () => {
  const r = pick('sell Toyota Fielder front left headlight');
  assert.equal(r.go.options.code, 'HDL-TOY-FIE-1');
});
test('a right headlight is not offered for a left request', () => {
  assert.equal(pick('sell Toyota Fielder left headlight').go.options.code, 'HDL-TOY-FIE-1');
  assert.equal(pick('sell Toyota Fielder right headlight').go.options.code, 'HDL-TOY-FIE-2');
});
test('front and rear still tell doors apart', () => {
  assert.equal(pick('sell Toyota Fielder front left door').go.options.code, 'DOR-TOY-FIE-1');
  assert.equal(pick('sell Toyota Fielder rear left door').go.options.code, 'DOR-TOY-FIE-2');
});
test('front and rear still tell bumpers apart', () => {
  assert.equal(pick('sell Toyota Fielder front bumper').go.options.code, 'FBM-TOY-FIE-1');
  assert.equal(pick('sell Toyota Fielder rear bumper').go.options.code, 'RBM-TOY-FIE-1');
});
test('an unknown part says so instead of guessing', () => {
  assert.match(pick('sell Toyota Fielder gearbox').title, /couldn't identify/);
});
